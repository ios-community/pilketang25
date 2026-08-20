import { jwt } from '@elysiajs/jwt';
import { Elysia, t } from 'elysia';
import { OAuth2Client } from 'google-auth-library';
import { authGuard } from '../../shared/middlewares/auth.guard';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import type { SuccessResponse } from '../../shared/types/custom_types';
import { AuthenticationError } from '../../shared/utils/error_util';
import { AuthService, type GoogleCallbackResult, type UserProfile } from './auth.service';

/**
 * Authentication module providing Google OAuth, token management, and user profile endpoints.
 * @public
 */
export const authModule = new Elysia({ prefix: '/auth' })
  .use(errorMiddleware)
  .use(
    jwt({
      name: 'accessJwt',
      secret: process.env.JWT_SECRET ?? '',
      exp: '30m',
    })
  )
  .use(
    jwt({
      name: 'refreshJwt',
      secret: process.env.REFRESH_TOKEN_SECRET ?? '',
      exp: '7d',
    })
  )
  /**
   * Google OAuth callback endpoint.
   * Exchanges authorization code for tokens and sets refresh token cookie.
   */
  .post(
    '/google/callback',
    async ({
      body,
      cookie,
      accessJwt,
      refreshJwt,
      set,
    }): Promise<SuccessResponse<GoogleCallbackResult>> => {
      const { code, redirectUri } = body;

      const authService = new AuthService(
        (await import('@pilketang/db')).db,
        new OAuth2Client(
          process.env.GOOGLE_CLIENT_ID ?? '',
          process.env.GOOGLE_CLIENT_SECRET ?? '',
          process.env.GOOGLE_CALLBACK_URL ?? ''
        )
      );

      const result = await authService.googleCallback(
        code,
        redirectUri,
        async (p) => await accessJwt.sign(p),
        async (p) => await refreshJwt.sign(p)
      );

      cookie.refresh_token?.set({
        value: result.refreshToken,
        httpOnly: true,
        maxAge: 7 * 86400,
        path: '/',
        secure: process.env.BUN_ENV === 'production',
        sameSite: 'lax',
      });

      set.status = 200;
      return {
        code: 200,
        message: 'Authentication with Google has been successful',
        result,
      };
    },
    {
      body: t.Object({
        code: t.String(),
        redirectUri: t.String(),
      }),
      detail: {
        tags: ['Auth'],
        description: 'Google OAuth callback endpoint',
      },
    }
  )
  /**
   * Refreshes access token using refresh token cookie.
   */
  .post(
    '/refresh',
    async ({
      cookie,
      refreshJwt,
      accessJwt,
      set,
    }): Promise<SuccessResponse<{ accessToken: string }>> => {
      const token = cookie.refresh_token?.value as string | undefined;
      if (!token) throw new AuthenticationError('No refresh token provided');

      const payload = await refreshJwt.verify(token);
      if (!payload) throw new AuthenticationError('Invalid or expired refresh token');

      const authService = new AuthService(
        (await import('@pilketang/db')).db,
        new OAuth2Client('', '', '')
      );

      const result = await authService.refresh(payload as { jti: string; sub: string });
      const newAccessToken = await accessJwt.sign(result.accessTokenPayload);

      set.status = 200;
      return {
        code: 200,
        message: 'Token refreshed',
        result: { accessToken: newAccessToken },
      };
    },
    {
      detail: { tags: ['Auth'], description: 'Refresh access token using refresh token cookie' },
    }
  )
  /**
   * Logs out user and revokes all active tokens.
   */
  .post(
    '/logout',
    async ({
      headers,
      accessJwt,
      refreshJwt,
      cookie,
      set,
    }): Promise<SuccessResponse<{ success: boolean }>> => {
      const authHeader = headers.authorization?.replace('Bearer ', '');
      const refreshToken = cookie.refresh_token?.value as string | undefined;

      const revoke = async (
        token: string | undefined,
        jwtInstance: { verify: (token: string) => Promise<Record<string, unknown> | false> }
      ) => {
        if (!token) return;
        const payload = await jwtInstance.verify(token);
        if (payload) {
          const authService = new AuthService(
            (await import('@pilketang/db')).db,
            new OAuth2Client('', '', '')
          );
          await authService.logout(payload as { jti: string; sub: string; exp: number });
        }
      };

      await Promise.all([revoke(authHeader, accessJwt), revoke(refreshToken, refreshJwt)]);

      cookie.refresh_token?.remove();
      set.status = 200;
      return { code: 200, message: 'Successfully logged out', result: { success: true } };
    },
    { detail: { tags: ['Auth'], description: 'Logout user and revoke all active tokens' } }
  )
  .use(authGuard)
  /**
   * Gets current authenticated user profile with voting status.
   */
  .get(
    '/me',
    async ({ user, set }): Promise<SuccessResponse<UserProfile>> => {
      const authService = new AuthService(
        (await import('@pilketang/db')).db,
        new OAuth2Client('', '', '')
      );
      const profile = await authService.getMe(user.id);
      set.status = 200;
      return { code: 200, message: 'User profile retrieved', result: profile };
    },
    { detail: { tags: ['Auth', 'Profile'], description: 'Get current authenticated user profile' } }
  );
