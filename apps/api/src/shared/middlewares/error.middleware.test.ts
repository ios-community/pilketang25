import { describe, expect, it } from 'bun:test';
import { Elysia } from 'elysia';
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../utils/error_util';
import { errorMiddleware } from './error.middleware';

const buildApp = (handler: () => unknown) => new Elysia().use(errorMiddleware).get('/', handler);

describe('Error Middleware', () => {
  it('should return 401 for AuthenticationError', async () => {
    const app = buildApp(() => {
      throw new AuthenticationError('bad token');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: 401, message: 'bad token', errors: [] });
  });

  it('should return 403 for AuthorizationError', async () => {
    const app = buildApp(() => {
      throw new AuthorizationError('forbidden');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: 403, message: 'forbidden', errors: [] });
  });

  it('should return 400 for ValidationError', async () => {
    const app = buildApp(() => {
      throw new ValidationError('invalid input');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      code: 400,
      message: 'Validation failed',
      errors: ['invalid input'],
    });
  });

  it('should return 404 for NotFoundError', async () => {
    const app = buildApp(() => {
      throw new NotFoundError('resource missing');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      code: 404,
      message: 'resource missing',
      errors: [],
    });
  });

  it('should return 409 for ConflictError', async () => {
    const app = buildApp(() => {
      throw new ConflictError('already exists');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      code: 409,
      message: 'already exists',
      errors: ['already exists'],
    });
  });

  it('should return 500 for unknown errors', async () => {
    const app = buildApp(() => {
      throw new Error('boom');
    });
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      code: 500,
      message: 'An unexpected error occurred',
      errors: [],
    });
  });
});
