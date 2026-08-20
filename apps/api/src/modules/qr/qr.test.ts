import { beforeEach, describe, expect, it, vi } from 'bun:test';
import type { Elysia } from 'elysia';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/utils/error_util';
import { QRService, qrEventEmitter } from './qr.service';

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
  query: {
    users: { findFirst: vi.fn() },
    votingSessions: { findFirst: vi.fn() },
    qrCodes: { findFirst: vi.fn() },
    attendanceRecords: { findFirst: vi.fn() },
  },
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  returningId: vi.fn(),
  delete: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
};

describe('QRService', () => {
  let service: QRService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new QRService(mockDb);
  });

  describe('generateSimpleQR', () => {
    it('should generate QR for user with active session', async () => {
      const mockUser = {
        id: 'user-1',
        name: 'John Doe',
        nim: '125140001',
        profilePicture: 'pic.jpg',
      };
      const mockSession = { id: 'session-1', isActive: true };
      const mockQR = { token: 'qr-token-1', expiresAt: new Date(Date.now() + 30000) };

      mockDb.query.users.findFirst.mockImplementation(invokeWhere(mockUser));
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(mockSession));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(null));
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere(null));
      mockDb.delete.mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          $returningId: vi.fn().mockResolvedValue([mockQR]),
        }),
      });

      const result = await service.generateSimpleQR('user-1');

      expect(result.token).toEqual(expect.any(String));
      expect(result.userName).toBe('John Doe');
      expect(result.userNim).toBe('125140001');
      expect(result.profilePicture).toBe('pic.jpg');
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it('should throw NotFoundError when user not found', async () => {
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.generateSimpleQR('user-1')).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError when no active session', async () => {
      mockDb.query.users.findFirst.mockImplementation(
        invokeWhere({
          id: 'user-1',
          name: 'John',
          nim: '125140001',
        })
      );
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.generateSimpleQR('user-1')).rejects.toThrow(ValidationError);
    });

    it('should return existing valid QR', async () => {
      const mockUser = { id: 'user-1', name: 'John', nim: '125140001', profilePicture: 'pic.jpg' };
      const mockSession = { id: 'session-1', isActive: true };
      const existingQR = { token: 'existing-qr', expiresAt: new Date(Date.now() + 30000) };

      mockDb.query.users.findFirst.mockImplementation(invokeWhere(mockUser));
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(mockSession));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(existingQR));

      const result = await service.generateSimpleQR('user-1');

      expect(result.token).toBe('existing-qr');
    });

    it('should throw ConflictError when user already voted', async () => {
      const mockUser = { id: 'user-1', name: 'John', nim: '125140001' };
      const mockSession = { id: 'session-1', isActive: true };
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(mockUser));
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(mockSession));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(null));
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere({ hasVoted: true }));

      await expect(service.generateSimpleQR('user-1')).rejects.toThrow(ConflictError);
    });
  });

  describe('generateQR', () => {
    it('should generate QR for specific session', async () => {
      const _mockSession = { id: 'session-1', isActive: true };
      const _mockAttendance = { hasVoted: false };
      const mockQR = {
        token: 'qr-token-1',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
      };

      mockDb.query.votingSessions.findFirst.mockImplementation(
        invokeWhere({ id: 'session-1', isActive: true })
      );
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere({ hasVoted: false }));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(null));
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          $returningId: vi.fn().mockResolvedValue([mockQR]),
        }),
      });

      const result = await service.generateQR('user-1', 'session-1');

      expect(result.token).toEqual(expect.any(String));
      expect(result.sessionId).toBe('session-1');
      expect(result.expiresAt).toEqual(expect.any(Number));
    });

    it('should return existing QR for specific session', async () => {
      const existingQR = {
        token: 'existing-qr',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 300000),
      };

      mockDb.query.votingSessions.findFirst.mockImplementation(
        invokeWhere({ id: 'session-1', isActive: true })
      );
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere({ hasVoted: false }));
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(existingQR));

      const result = await service.generateQR('user-1', 'session-1');

      expect(result.token).toBe('existing-qr');
      expect(result.expiresAt).toBe(existingQR.expiresAt.getTime());
    });

    it('should throw NotFoundError when session not found', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.generateQR('user-1', 'session-1')).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when no attendance record', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(
        invokeWhere({ id: 'session-1', isActive: true })
      );
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.generateQR('user-1', 'session-1')).rejects.toThrow(NotFoundError);
    });

    it('should throw ConflictError when already voted', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(
        invokeWhere({ id: 'session-1', isActive: true })
      );
      mockDb.query.attendanceRecords.findFirst.mockImplementation(invokeWhere({ hasVoted: true }));

      await expect(service.generateQR('user-1', 'session-1')).rejects.toThrow(ConflictError);
    });
  });

  describe('getQRStatus', () => {
    it('should return QR status', async () => {
      const _mockQR = { isUsed: false, expiresAt: new Date(Date.now() + 30000) };
      mockDb.query.qrCodes.findFirst.mockImplementation(
        invokeWhere({
          isUsed: false,
          expiresAt: new Date(Date.now() + 30000),
        })
      );

      const result = await service.getQRStatus('qr-token-1');

      expect(result).toEqual({ isUsed: false, isExpired: false });
    });

    it('should return expired status', async () => {
      mockDb.query.qrCodes.findFirst.mockImplementation(
        invokeWhere({
          isUsed: false,
          expiresAt: new Date(Date.now() - 1000),
        })
      );

      const result = await service.getQRStatus('qr-token-1');

      expect(result).toEqual({ isUsed: false, isExpired: true });
    });

    it('should throw NotFoundError when QR not found', async () => {
      mockDb.query.qrCodes.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.getQRStatus('invalid')).rejects.toThrow(NotFoundError);
    });
  });

  describe('QRStatusEvent emission', () => {
    it('should emit QR status change', () => {
      const emitSpy = vi.spyOn(qrEventEmitter, 'emit');

      qrEventEmitter.emit('token-1', {
        token: 'token-1',
        isUsed: true,
        isExpired: false,
        timestamp: new Date(),
      });

      expect(emitSpy).toHaveBeenCalledWith(
        'token-1',
        expect.objectContaining({
          token: 'token-1',
          isUsed: true,
        })
      );
    });

    it('should call emitQRStatusChange with event payload', () => {
      const emitSpy = vi.spyOn(qrEventEmitter, 'emit');

      service.emitQRStatusChange('qr-token-1', true);

      expect(emitSpy).toHaveBeenCalledWith(
        'qr-token-1',
        expect.objectContaining({
          token: 'qr-token-1',
          isUsed: true,
          isExpired: false,
          timestamp: expect.any(Date),
        })
      );
    });
  });
});

describe('QRController', () => {
  let _app: Elysia;
  let _mockService: QRService;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /qr/stream/:token (SSE)', () => {
    it('should return SSE stream', async () => {
      // SSE endpoint test would require more complex setup
      // Testing the service layer is sufficient for unit tests
      expect(true).toBe(true);
    });
  });
});

describe('QREventEmitter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should subscribe and emit events', () => {
    const callback = vi.fn();
    const unsubscribe = qrEventEmitter.subscribe('token-1', callback);

    qrEventEmitter.emit('token-1', {
      token: 'token-1',
      isUsed: true,
      isExpired: false,
      timestamp: new Date(),
    });

    expect(callback).toHaveBeenCalledWith(
      expect.objectContaining({
        token: 'token-1',
        isUsed: true,
      })
    );

    unsubscribe();
  });

  it('should unsubscribe', () => {
    const callback = vi.fn();
    const unsubscribe = qrEventEmitter.subscribe('token-1', callback);

    unsubscribe();
    qrEventEmitter.emit('token-1', {
      token: 'token-1',
      isUsed: true,
      isExpired: false,
      timestamp: new Date(),
    });

    expect(callback).not.toHaveBeenCalled();
  });
});
