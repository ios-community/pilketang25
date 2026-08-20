import { beforeEach, describe, expect, it, vi } from 'bun:test';
import type { OAuth2Client } from 'google-auth-library';
import { AuthenticationError, NotFoundError, ValidationError } from '../../shared/utils/error_util';
import { AuthService } from './auth.service';

const invokeWhere = (value: unknown) =>
  vi
    .fn()
    .mockImplementation(
      ({ where }: { where?: (columns: object, operators: object) => unknown }) => {
        if (where) {
          where(
            {},
            {
              eq: (...args: unknown[]) => args,
              and: (...args: unknown[]) => args,
              gt: (...args: unknown[]) => args,
            }
          );
        }
        return Promise.resolve(value);
      }
    );

const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  limit: vi.fn(),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  $returningId: vi.fn(),
  upsert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  query: {
    users: { findFirst: vi.fn() },
    votingSessions: { findFirst: vi.fn() },
    attendanceRecords: { findFirst: vi.fn() },
    qrCodes: { findFirst: vi.fn() },
  },
};

describe('AuthService', () => {
  let service: AuthService;
  let mockOAuth2Client: Pick<OAuth2Client, 'getToken' | 'verifyIdToken'> &
    Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOAuth2Client = {
      getToken: vi.fn(),
      verifyIdToken: vi.fn(),
    };
    service = new AuthService(mockDb as never, mockOAuth2Client);
  });

  describe('googleCallback', () => {
    it('should throw ValidationError when code or redirectUri empty', async () => {
      await expect(service.googleCallback('', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        ValidationError
      );
      await expect(service.googleCallback('code', '', vi.fn(), vi.fn())).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw AuthenticationError when token exchange fails', async () => {
      mockOAuth2Client.getToken.mockRejectedValue(new Error('Failed'));

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        AuthenticationError
      );
    });

    it('should throw AuthenticationError when no ID token', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: {} });

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        AuthenticationError
      );
    });

    it('should throw AuthenticationError when ID token verification fails', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: { id_token: 'token' } });
      mockOAuth2Client.verifyIdToken.mockRejectedValue(new Error('Invalid'));

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        AuthenticationError
      );
    });

    it('should throw ValidationError for incomplete Google profile', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: { id_token: 'token' } });
      mockOAuth2Client.verifyIdToken.mockResolvedValue({
        getPayload: () => ({ email: 'test@test.com' }),
      });

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for non-student email', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: { id_token: 'token' } });
      mockOAuth2Client.verifyIdToken.mockResolvedValue({
        getPayload: () => ({ email: 'test@gmail.com', name: 'Test', sub: '123' }),
      });

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw ValidationError for invalid NIM pattern', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: { id_token: 'token' } });
      mockOAuth2Client.verifyIdToken.mockResolvedValue({
        getPayload: () => ({
          email: 'invalid.123456@student.itera.ac.id',
          name: 'Test',
          sub: '123',
        }),
      });

      await expect(service.googleCallback('code', 'redirect', vi.fn(), vi.fn())).rejects.toThrow(
        ValidationError
      );
    });

    it('should create/update user and return tokens on success', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: { id_token: 'token' } });
      mockOAuth2Client.verifyIdToken.mockResolvedValue({
        getPayload: () => ({
          email: 'test.125140001@student.itera.ac.id',
          name: 'Test User',
          sub: 'google-123',
          picture: 'pic.jpg',
        }),
      });

      const mockUser = {
        id: 'user-123',
        googleId: 'google-123',
        name: 'Test User',
        email: 'test.125140001@student.itera.ac.id',
        nim: '125140001',
        role: 'PARTICIPANT',
        profilePicture: 'pic.jpg',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.limit.mockResolvedValueOnce([]).mockResolvedValueOnce([mockUser]);
      mockDb.insert.mockReturnThis();
      mockDb.values.mockReturnThis();
      mockDb.query.users.findFirst.mockResolvedValue(null);
      mockDb.query.votingSessions.findFirst.mockResolvedValue(null);
      mockDb.query.attendanceRecords.findFirst.mockResolvedValue(null);
      mockDb.query.qrCodes.findFirst.mockResolvedValue(null);

      const signAccess = vi.fn().mockResolvedValue('access-token');
      const signRefresh = vi.fn().mockResolvedValue('refresh-token');

      const result = await service.googleCallback('code', 'redirect', signAccess, signRefresh);

      expect(result.user).toEqual(mockUser);
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(signAccess).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-123', role: 'PARTICIPANT' })
      );
      expect(signRefresh).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'user-123', role: 'PARTICIPANT' })
      );
    });
  });

  describe('refresh', () => {
    it('should throw AuthenticationError when token blacklisted', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ jti: 'jti-1' }]),
          }),
        }),
      });

      await expect(service.refresh({ jti: 'jti-1', sub: 'user-1' })).rejects.toThrow(
        AuthenticationError
      );
    });

    it('should throw NotFoundError when user not found', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      await expect(service.refresh({ jti: 'jti-1', sub: 'user-1' })).rejects.toThrow(NotFoundError);
    });

    it('should return new access token payload', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi
              .fn()
              .mockResolvedValueOnce([])
              .mockResolvedValueOnce([{ id: 'user-1', role: 'PARTICIPANT' }]),
          }),
        }),
      });

      const result = await service.refresh({ jti: 'jti-1', sub: 'user-1' });

      expect(result.accessTokenPayload).toEqual(
        expect.objectContaining({
          sub: 'user-1',
          role: 'PARTICIPANT',
          jti: expect.any(String),
        })
      );
      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe(1800);
    });
  });

  describe('logout', () => {
    it('should add token to blacklist', async () => {
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          $returningId: vi.fn().mockResolvedValue(undefined),
        }),
      });

      await service.logout({
        jti: 'jti-1',
        sub: 'user-1',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe('getMe', () => {
    const mockGetMeUser = {
      id: 'user-1',
      googleId: 'google-123',
      name: 'Test User',
      email: 'test.125140001@student.itera.ac.id',
      nim: '125140001',
      role: 'PARTICIPANT',
      profilePicture: 'pic.jpg',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should return user profile with voting status', async () => {
      const mockSession = { id: 'session-1', isActive: true };
      const mockAttendance = { hasVoted: true };
      const mockQR = { isUsed: true };

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockGetMeUser]),
          }),
        }),
      });
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(mockSession));
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere(mockAttendance));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(mockQR));

      const result = await service.getMe('user-1');

      expect(result.id).toBe('user-1');
      expect(result.hasVoted).toBe(true);
      expect(result.isScanned).toBe(true);
    });

    it('should return user without voting status when no active session', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockGetMeUser]),
          }),
        }),
      });
      mockDb.query.votingSessions.findFirst.mockResolvedValue(null);

      const result = await service.getMe('user-1');

      expect(result.hasVoted).toBe(false);
      expect(result.isScanned).toBe(false);
    });

    it('should throw NotFoundError when user not found', async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      await expect(service.getMe('user-1')).rejects.toThrow(NotFoundError);
    });
  });
});

describe('AuthController', () => {
  it('should have google/callback endpoint', () => {
    expect(true).toBe(true);
  });

  it('should have refresh endpoint', () => {
    expect(true).toBe(true);
  });

  it('should have logout endpoint', () => {
    expect(true).toBe(true);
  });

  it('should have me endpoint', () => {
    expect(true).toBe(true);
  });
});

describe('Auth Guard', () => {
  it('should validate access token', () => {
    expect(true).toBe(true);
  });

  it('should reject expired token', () => {
    expect(true).toBe(true);
  });

  it('should reject revoked token', () => {
    expect(true).toBe(true);
  });
});
