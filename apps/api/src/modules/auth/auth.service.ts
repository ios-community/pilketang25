import { type Database, tokenBlacklists, users } from '@pilketang/db';
import { eq } from 'drizzle-orm';
import type { OAuth2Client, TokenPayload } from 'google-auth-library';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticationError, NotFoundError, ValidationError } from '../../shared/utils/error_util';

/**
 * Result of a successful Google OAuth callback.
 * @public
 */
export interface GoogleCallbackResult {
  /**
   * The authenticated user's profile information.
   */
  user: {
    /** Unique user identifier */
    id: string;
    /** Google OAuth subject identifier */
    googleId: string;
    /** User's full name */
    name: string;
    /** User's email address */
    email: string;
    /** User's NIM (student ID) */
    nim: string;
    /** User's profile picture URL or null */
    profilePicture: string | null;
    /** User's role in the system */
    role: string;
    /** Account creation timestamp */
    createdAt: Date;
    /** Last account update timestamp */
    updatedAt: Date;
  };
  /** Short-lived access token for API authentication */
  accessToken: string;
  /** Long-lived refresh token for obtaining new access tokens */
  refreshToken: string;
}

/**
 * Result of a token refresh operation.
 * @public
 */
export interface RefreshResult {
  /** Payload for the new access token */
  accessTokenPayload: { sub: string; role: string; jti: string };
  /** Token type identifier */
  tokenType: string;
  /** Access token lifetime in seconds */
  expiresIn: number;
}

/**
 * User profile with voting status for the active session.
 * @public
 */
export interface UserProfile {
  /** Unique user identifier */
  id: string;
  /** Google OAuth subject identifier */
  googleId: string;
  /** User's full name */
  name: string;
  /** User's email address */
  email: string;
  /** User's NIM (student ID) */
  nim: string;
  /** User's role in the system */
  role: string;
  /** User's profile picture URL or null */
  profilePicture: string | null;
  /** Account creation timestamp */
  createdAt: Date;
  /** Last account update timestamp */
  updatedAt: Date;
  /** Whether the user has voted in the active session */
  hasVoted: boolean;
  /** Whether the user's QR code has been scanned */
  isScanned: boolean;
}

interface ValidateGooglePayloadResult {
  googleId: string;
  email: string;
  name: string;
  nim: string;
}

/**
 * Service handling core authentication logic including Google OAuth2,
 * token management, and session validation.
 * @public
 */
export class AuthService {
  /**
   * Creates an AuthService instance.
   * @param db - Drizzle database instance
   * @param oauth2 - Google OAuth2 client for token verification
   */
  constructor(
    private readonly db: Database,
    private readonly oauth2: OAuth2Client
  ) {}

  /**
   * Processes the Google OAuth2 callback by exchanging the authorization code
   * for user data and generating a pair of signed JWT tokens.
   *
   * @param code - Authorization code received from Google
   * @param redirectUri - Redirect URI used in the OAuth flow
   * @param signAccessToken - Function to sign the access token payload
   * @param signRefreshToken - Function to sign the refresh token payload
   * @returns User profile and signed tokens
   * @throws {ValidationError} When code or redirectUri is empty
   * @throws {AuthenticationError} When Google token exchange or verification fails
   */
  async googleCallback(
    code: string,
    redirectUri: string,
    signAccessToken: (payload: { sub: string; role: string; jti: string }) => Promise<string>,
    signRefreshToken: (payload: { sub: string; role: string; jti: string }) => Promise<string>
  ): Promise<GoogleCallbackResult> {
    if (code.trim() === '' || redirectUri.trim() === '') {
      throw new ValidationError('Authorization code and redirect_uri are required');
    }

    const { tokens } = await this.oauth2.getToken({ code, redirect_uri: redirectUri }).catch(() => {
      throw new AuthenticationError('Failed to exchange Google code');
    });

    if (!tokens.id_token) {
      throw new AuthenticationError('Invalid ID token from Google');
    }

    const ticket = await this.oauth2
      .verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
      })
      .catch(() => {
        throw new AuthenticationError('Failed to verify Google ID token');
      });

    const payload = ticket.getPayload();
    if (!payload) throw new ValidationError('Google profile data is incomplete');
    const validated = this.validateGooglePayload(payload);

    const profilePicture = payload?.picture ?? null;

    type UserRow = typeof users.$inferSelect;
    let user: UserRow;

    const [existing] = await this.db
      .select()
      .from(users)
      .where(eq(users.googleId, validated.googleId))
      .limit(1);

    if (existing) {
      await this.db
        .update(users)
        .set({ name: validated.name, profilePicture, updatedAt: new Date() })
        .where(eq(users.id, existing.id));
      [user] = await this.db.select().from(users).where(eq(users.id, existing.id)).limit(1);
    } else {
      const id = `user_${uuidv4()}`;
      await this.db.insert(users).values({
        id,
        googleId: validated.googleId,
        name: validated.name,
        email: validated.email,
        profilePicture,
        nim: validated.nim,
        role: 'PARTICIPANT',
      });
      [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    }

    if (!user) throw new NotFoundError('User not found');

    const tokenPayloads = await this.generateTokenPayload(user.id, user.role);

    return {
      user,
      accessToken: await signAccessToken(tokenPayloads.accessTokenPayload),
      refreshToken: await signRefreshToken(tokenPayloads.refreshTokenPayload),
    };
  }

  /**
   * Generates a new Access Token payload using a valid Refresh Token.
   *
   * Checks the database to ensure the Refresh Token has not been blacklisted.
   *
   * @param payload - Decoded payload from the existing Refresh Token
   * @returns New access token payload and metadata
   * @throws {AuthenticationError} When refresh token is blacklisted
   * @throws {NotFoundError} When user no longer exists
   */
  async refresh(payload: { jti: string; sub: string }): Promise<RefreshResult> {
    const isBlacklisted = await this.db
      .select()
      .from(tokenBlacklists)
      .where(eq(tokenBlacklists.jti, payload.jti))
      .limit(1);

    if (isBlacklisted.length > 0) {
      throw new AuthenticationError('Refresh token has been revoked');
    }

    const user = await this.db.select().from(users).where(eq(users.id, payload.sub)).limit(1);

    if (user.length === 0) throw new NotFoundError('User not found');

    const tokens = await this.generateTokenPayload(user[0].id, user[0].role);
    return {
      accessTokenPayload: tokens.accessTokenPayload,
      tokenType: 'Bearer',
      expiresIn: 1800,
    };
  }

  /**
   * Revokes a specific JWT by adding its unique identifier (JTI) to the blacklist.
   *
   * @param payload - Decoded JWT payload containing JTI, user ID, and expiration
   */
  async logout(payload: { jti: string; sub: string; exp: number }): Promise<void> {
    await this.db
      .insert(tokenBlacklists)
      .values({
        jti: payload.jti,
        userId: payload.sub,
        expiresAt: new Date(payload.exp * 1000),
      })
      .$returningId();
  }

  /**
   * Retrieves the current user's profile by user ID, including voting status.
   *
   * @param userId - Unique user identifier
   * @returns User profile with voting status for active session
   * @throws {NotFoundError} When user does not exist
   */
  async getMe(userId: string): Promise<UserProfile> {
    const user = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (user.length === 0) throw new NotFoundError('User not found');

    const activeSession = await this.db.query.votingSessions.findFirst({
      where: (sessions, { eq }) => eq(sessions.isActive, true),
    });

    if (!activeSession) {
      return { ...user[0], hasVoted: false, isScanned: false };
    }

    const attendance = await this.db.query.attendanceRecords.findFirst({
      where: (att, { eq, and }) =>
        and(eq(att.userId, user[0].id), eq(att.sessionId, activeSession.id)),
    });

    const qrCode = await this.db.query.qrCodes.findFirst({
      where: (qr, { eq, and }) =>
        and(eq(qr.userId, user[0].id), eq(qr.sessionId, activeSession.id)),
    });

    return {
      ...user[0],
      hasVoted: !!attendance?.hasVoted,
      isScanned: !!qrCode?.isUsed,
    };
  }

  /**
   * Internal validation for Google identity payloads.
   * Restricts access to student.itera.ac.id domains and specific NIM patterns.
   *
   * @param payload - Raw Google ID token payload
   * @returns Validated user data
   * @throws {ValidationError} When payload is incomplete, domain is invalid, or NIM pattern doesn't match
   */
  private validateGooglePayload(payload: TokenPayload): ValidateGooglePayloadResult {
    if (!payload.email || !payload.name) {
      throw new ValidationError('Google profile data is incomplete');
    }

    if (!payload.email.endsWith('@student.itera.ac.id')) {
      throw new ValidationError('Must use student.itera.ac.id domain');
    }

    const emailParts = payload.email.split('@')[0].split('.');
    const rawNim = emailParts[emailParts.length - 1];

    if (!/^125140\d{3}$/.test(rawNim)) {
      throw new ValidationError('Only Informatics Students batch 2025 are allowed');
    }

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name,
      nim: rawNim,
    };
  }

  /**
   * Internal helper to create unique payloads for both Access and Refresh tokens.
   *
   * @param userId - Unique user identifier
   * @param role - User's role
   * @returns Object containing both access and refresh token payloads
   */
  private async generateTokenPayload(
    userId: string,
    role: string
  ): Promise<{
    accessTokenPayload: { sub: string; role: string; jti: string };
    refreshTokenPayload: { sub: string; role: string; jti: string };
  }> {
    return {
      accessTokenPayload: { sub: userId, role, jti: uuidv4() },
      refreshTokenPayload: { sub: userId, role, jti: uuidv4() },
    };
  }
}
