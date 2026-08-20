import { db, qrCodes } from '@pilketang/db';
import { and, eq, gt } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/utils/error_util';

/**
 * Result of generating a simple QR token for auto-detected active session.
 * @public
 */
export interface SimpleQRResult {
  /** Unique QR token */
  token: string;
  /** User's full name */
  userName: string;
  /** User's NIM (student ID) */
  userNim: string;
  /** User's profile picture URL (optional) */
  profilePicture?: string;
  /** QR code expiration timestamp */
  expiresAt: Date;
}

/**
 * Result of generating a QR code for a specific session.
 * @public
 */
export interface GenerateQRResult {
  /** Unique QR token */
  token: string;
  /** Voting session ID */
  sessionId: string;
  /** QR code creation timestamp */
  createdAt: Date;
  /** QR code expiration as Unix timestamp seconds */
  expiresAt: number;
}

/**
 * QR status event for SSE streaming.
 * @public
 */
export interface QRStatusEvent {
  /** QR token */
  token: string;
  /** Whether QR has been scanned/used */
  isUsed: boolean;
  /** Whether QR has expired */
  isExpired: boolean;
  /** Event timestamp */
  timestamp: Date;
}

/**
 * Simple event emitter for QR status changes.
 * Used for SSE streaming.
 */
class QREventEmitter {
  private listeners: Map<string, Set<(event: QRStatusEvent) => void>> = new Map();

  subscribe(token: string, callback: (event: QRStatusEvent) => void): () => void {
    if (!this.listeners.has(token)) {
      this.listeners.set(token, new Set());
    }
    this.listeners.get(token)?.add(callback);
    return () => this.unsubscribe(token, callback);
  }

  unsubscribe(token: string, callback: (event: QRStatusEvent) => void): void {
    this.listeners.get(token)?.delete(callback);
  }

  emit(token: string, event: QRStatusEvent): void {
    this.listeners.get(token)?.forEach((cb) => cb(event));
  }
}

export const qrEventEmitter = new QREventEmitter();

/**
 * Service for QR code generation and validation.
 * Handles both simple (auto-detected session) and explicit session QR codes.
 * @public
 */
export class QRService {
  /**
   * Creates a QRService instance.
   * @param database - Drizzle database instance
   */
  constructor(private readonly database = db) {}

  /**
   * Generates a simple QR token for a user by auto-detecting the active session.
   * This is a simplified version for the kiosk voting flow.
   *
   * @param userId - Unique user identifier
   * @returns QR token with user info and expiration
   * @throws {NotFoundError} When user or active session not found
   * @throws {ValidationError} When no active voting session available
   * @throws {ConflictError} When user has already voted in this session
   */
  async generateSimpleQR(userId: string): Promise<SimpleQRResult> {
    const user = await this.database.query.users.findFirst({
      where: (u, { eq }) => eq(u.id, userId),
    });
    if (!user) throw new NotFoundError('User not found');

    const activeSession = await this.database.query.votingSessions.findFirst({
      where: (s, { eq }) => eq(s.isActive, true),
    });
    if (!activeSession) throw new ValidationError('No active voting session available');

    const existingQR = await this.database.query.qrCodes.findFirst({
      where: (qr, { eq, and }) =>
        and(
          eq(qr.userId, userId),
          eq(qr.sessionId, activeSession.id),
          eq(qr.isUsed, false),
          gt(qr.expiresAt, new Date())
        ),
    });

    if (existingQR) {
      return {
        token: existingQR.token,
        userName: user.name,
        userNim: user.nim,
        profilePicture: user.profilePicture ?? undefined,
        expiresAt: existingQR.expiresAt,
      };
    }

    const attendanceRecord = await this.database.query.attendanceRecords.findFirst({
      where: (att, { eq, and }) => and(eq(att.userId, userId), eq(att.sessionId, activeSession.id)),
    });

    if (attendanceRecord?.hasVoted) {
      throw new ConflictError('You have already voted in this session');
    }

    await this.database
      .delete(qrCodes)
      .where(
        and(
          eq(qrCodes.userId, userId),
          eq(qrCodes.sessionId, activeSession.id),
          eq(qrCodes.isUsed, false),
          gt(qrCodes.expiresAt, new Date())
        )
      );

    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + 30);

    const token = uuidv4();
    const votingToken = uuidv4();

    await this.database
      .insert(qrCodes)
      .values({
        token,
        votingToken,
        userId,
        sessionId: activeSession.id,
        expiresAt,
      })
      .$returningId();

    return {
      token,
      userName: user.name,
      userNim: user.nim,
      profilePicture: user.profilePicture ?? undefined,
      expiresAt,
    };
  }

  /**
   * Generates a unique QR code for a user to participate in a specific voting session.
   *
   * @param userId - Unique user identifier
   * @param sessionId - Voting session identifier
   * @returns QR code details with expiration
   * @throws {NotFoundError} When session or attendance record not found
   * @throws {ValidationError} When session is inactive
   * @throws {ConflictError} When user has already voted
   */
  async generateQR(userId: string, sessionId: string): Promise<GenerateQRResult> {
    const votingSession = await this.database.query.votingSessions.findFirst({
      where: (s, { eq }) => eq(s.id, sessionId),
    });
    if (!votingSession || !votingSession.isActive) {
      throw new ValidationError('The voting session is inactive or not found');
    }

    const attendanceRecord = await this.database.query.attendanceRecords.findFirst({
      where: (att, { eq, and }) => and(eq(att.userId, userId), eq(att.sessionId, sessionId)),
    });
    if (!attendanceRecord) {
      throw new NotFoundError("You are not registered for this session's attendance");
    }
    if (attendanceRecord.hasVoted) {
      throw new ConflictError('You have already exercised your right to vote');
    }

    const existingQR = await this.database.query.qrCodes.findFirst({
      where: (qr, { eq, and }) =>
        and(
          eq(qr.userId, userId),
          eq(qr.sessionId, sessionId),
          eq(qr.isUsed, false),
          gt(qr.expiresAt, new Date())
        ),
    });

    if (existingQR) {
      return {
        token: existingQR.token,
        sessionId,
        createdAt: existingQR.createdAt,
        expiresAt: existingQR.expiresAt.getTime(),
      };
    }

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 5);

    const token = uuidv4();

    await this.database
      .insert(qrCodes)
      .values({
        token,
        votingToken: uuidv4(),
        userId,
        sessionId,
        expiresAt,
      })
      .$returningId();

    return {
      token,
      sessionId,
      createdAt: new Date(),
      expiresAt: expiresAt.getTime(),
    };
  }

  /**
   * Checks the status of a QR code.
   *
   * @param token - QR token to check
   * @returns Object indicating if QR is used or expired
   * @throws {NotFoundError} When QR code not found
   */
  async getQRStatus(token: string): Promise<{ isUsed: boolean; isExpired: boolean }> {
    const qrCode = await this.database.query.qrCodes.findFirst({
      where: (qr, { eq }) => eq(qr.token, token),
    });
    if (!qrCode) throw new NotFoundError('QR code not found');

    return {
      isUsed: qrCode.isUsed,
      isExpired: !qrCode.isUsed && new Date() > qrCode.expiresAt,
    };
  }

  /**
   * Emits a QR status change event for SSE streaming.
   *
   * @param token - QR token
   * @param isUsed - Whether QR has been used
   */
  emitQRStatusChange(token: string, isUsed: boolean): void {
    const event: QRStatusEvent = {
      token,
      isUsed,
      isExpired: false, // Will be checked by consumer via heartbeat
      timestamp: new Date(),
    };
    qrEventEmitter.emit(token, event);
  }
}
