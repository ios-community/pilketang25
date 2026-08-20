import { Elysia } from 'elysia';
import { AuthorizationError } from '../utils/error_util';
import { errorMiddleware } from './error.middleware';

export const scannerGuard = new Elysia({ name: 'scanner.guard' })
  .use(errorMiddleware)
  .derive(({ headers }) => {
    const scannerSecret = headers['x-scanner-secret'];
    if (!scannerSecret || scannerSecret !== process.env.SCANNER_SECRET) {
      throw new AuthorizationError('Forbidden: Unauthorized scanner hardware');
    }
    return { isScannerAuthorized: true };
  });
