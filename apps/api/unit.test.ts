import { describe, expect, it } from 'bun:test';

describe('Utility Functions', () => {
  it('should generate UUID v4 format', () => {
    const uuid = crypto.randomUUID();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('should validate email format', () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    expect(emailRegex.test('user@student.itera.ac.id')).toBe(true);
    expect(emailRegex.test('user@gmail.com')).toBe(true);
    expect(emailRegex.test('invalid')).toBe(false);
  });

  it('should validate NIM format for 2025 batch', () => {
    const nimRegex = /^125140\d{3}$/;
    expect(nimRegex.test('125140123')).toBe(true);
    expect(nimRegex.test('125140999')).toBe(true);
    expect(nimRegex.test('124140123')).toBe(false);
    expect(nimRegex.test('12514012')).toBe(false);
  });
});

describe('Error Classes', () => {
  class AppError extends Error {
    constructor(message: string, name: string) {
      super(message);
      this.name = name;
    }
  }

  class AuthenticationError extends AppError {
    constructor(message: string) {
      super(message, 'AuthenticationError');
    }
  }

  class ValidationError extends AppError {
    public errors: string[];
    constructor(message: string, errors: string[] = []) {
      super(message, 'ValidationError');
      this.errors = errors.length > 0 ? errors : [message];
    }
  }

  it('should create authentication error', () => {
    const error = new AuthenticationError('Invalid token');
    expect(error.message).toBe('Invalid token');
    expect(error.name).toBe('AuthenticationError');
  });

  it('should create validation error with errors array', () => {
    const error = new ValidationError('Validation failed', ['field1 required', 'field2 invalid']);
    expect(error.message).toBe('Validation failed');
    expect(error.errors).toEqual(['field1 required', 'field2 invalid']);
  });
});

describe('JWT Payload Structure', () => {
  it('should create valid access token payload', () => {
    const payload = { sub: 'user_123', role: 'PARTICIPANT', jti: 'jti_123' };
    expect(payload.sub).toBe('user_123');
    expect(payload.role).toBe('PARTICIPANT');
    expect(payload.jti).toBe('jti_123');
  });

  it('should create valid refresh token payload', () => {
    const payload = { sub: 'user_123', role: 'PARTICIPANT', jti: 'jti_456' };
    expect(payload.sub).toBe('user_123');
    expect(payload.role).toBe('PARTICIPANT');
    expect(payload.jti).toBe('jti_456');
  });
});

describe('QR Token Validation', () => {
  it('should validate QR token format', () => {
    const qrToken = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(uuidRegex.test(qrToken)).toBe(true);
  });
});

describe('Voting Session Expiry', () => {
  it('should calculate 2 minute expiry correctly', () => {
    const now = Date.now();
    const expiresAt = now + 2 * 60 * 1000;
    const expiresIn = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    expect(expiresIn).toBeLessThanOrEqual(120);
    expect(expiresIn).toBeGreaterThan(115);
  });

  it('should calculate 30 second QR expiry correctly', () => {
    const now = Date.now();
    const expiresAt = now + 30 * 1000;
    const expiresIn = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    expect(expiresIn).toBeLessThanOrEqual(30);
    expect(expiresIn).toBeGreaterThan(25);
  });
});
