import { describe, expect, it } from 'bun:test';
import { Elysia } from 'elysia';

const app = new Elysia()
  .get('/health', () => ({ status: 'ok' }))
  .get('/api/test', () => ({ message: 'test' }))
  .post('/api/echo', ({ body }) => body);

describe('Elysia App', () => {
  it('should have health endpoint', async () => {
    const response = await app.handle(new Request('http://localhost/health'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('ok');
  });

  it('should have test endpoint', async () => {
    const response = await app.handle(new Request('http://localhost/api/test'));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.message).toBe('test');
  });

  it('should echo post body', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/echo', {
        method: 'POST',
        body: JSON.stringify({ hello: 'world' }),
        headers: { 'Content-Type': 'application/json' },
      })
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.hello).toBe('world');
  });

  it('should return 404 for unknown routes', async () => {
    const response = await app.handle(new Request('http://localhost/api/unknown'));
    expect(response.status).toBe(404);
  });
});

describe('Error Handling', () => {
  it('should handle malformed JSON', async () => {
    const response = await app.handle(
      new Request('http://localhost/api/echo', {
        method: 'POST',
        body: 'invalid json',
        headers: { 'Content-Type': 'application/json' },
      })
    );
    expect([400, 500].includes(response.status)).toBe(true);
  });
});
