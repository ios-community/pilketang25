import { jwt } from '@elysiajs/jwt';
import { db, tokenBlacklists } from '@pilketang/db';
import { eq } from 'drizzle-orm';
import { Elysia } from 'elysia';
import { AuthenticationError } from '../utils/error_util';
import { errorMiddleware } from './error.middleware';

export const authGuard = new Elysia({ name: 'auth.guard' })
  .use(errorMiddleware)
  .use(
    jwt({
      name: 'accessJwt',
      secret: process.env.JWT_SECRET ?? '',
    })
  )
  .derive({ as: 'scoped' }, async ({ cookie: { access_token }, accessJwt }) => {
    const token = access_token.value as string | undefined;
    if (!token) throw new AuthenticationError('Authentication required: No token provided');

    const payload = await accessJwt.verify(token);
    if (!payload || !payload.sub || !payload.role || !payload.jti) {
      throw new AuthenticationError('Invalid or expired access token');
    }

    const [revoked] = await db
      .select()
      .from(tokenBlacklists)
      .where(eq(tokenBlacklists.jti, payload.jti as string));

    if (revoked) throw new AuthenticationError('Token has been revoked');

    return {
      user: {
        id: payload.sub as string,
        role: payload.role as 'ADMIN' | 'COMMITTEE' | 'PARTICIPANT',
        jti: payload.jti as string,
      },
    };
  });
