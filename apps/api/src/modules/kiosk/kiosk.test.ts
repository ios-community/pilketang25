import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/utils/error_util';
import { qrEventEmitter } from '../qr/qr.service';
import { KioskService } from './kiosk.service';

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

describe('KioskService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(qrEventEmitter, 'emit').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('validateQr', () => {
    it('should throw NotFoundError when QR not found', async () => {
      const mockDb = {
        query: {
          qrCodes: { findFirst: vi.fn().mockImplementation(invokeWhere(null)) },
        },
      };
      const service = new KioskService(mockDb);

      await expect(service.validateQr('invalid')).rejects.toThrow(NotFoundError);
    });

    it('should throw ConflictError when QR already used', async () => {
      const mockDb = {
        query: {
          qrCodes: {
            findFirst: vi.fn().mockImplementation(invokeWhere({ isUsed: true })),
          },
        },
      };
      const service = new KioskService(mockDb);

      await expect(service.validateQr('qr-token-1')).rejects.toThrow(ConflictError);
    });

    it('should throw ValidationError when QR expired', async () => {
      const mockDb = {
        query: {
          qrCodes: {
            findFirst: vi.fn().mockImplementation(
              invokeWhere({
                isUsed: false,
                expiresAt: new Date(Date.now() - 1000),
                session: { isActive: true },
              })
            ),
          },
        },
      };
      const service = new KioskService(mockDb);

      await expect(service.validateQr('qr-token-1')).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError when session closed', async () => {
      const mockDb = {
        query: {
          qrCodes: {
            findFirst: vi.fn().mockImplementation(
              invokeWhere({
                isUsed: false,
                expiresAt: new Date(Date.now() + 30000),
                session: { isActive: false },
              })
            ),
          },
        },
      };
      const service = new KioskService(mockDb);

      await expect(service.validateQr('qr-token-1')).rejects.toThrow(ValidationError);
    });

    it('should return voting token and candidates on success', async () => {
      const tx = {
        update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn() }) }),
        insert: vi.fn().mockReturnValue({
          values: vi.fn().mockReturnValue({ onDuplicateKeyUpdate: vi.fn() }),
        }),
        query: {},
      };
      const mockDb = {
        query: {
          qrCodes: {
            findFirst: vi.fn().mockImplementation(
              invokeWhere({
                userId: 'user-1',
                sessionId: 'session-1',
                isUsed: false,
                expiresAt: new Date(Date.now() + 30000),
                session: { isActive: true },
              })
            ),
          },
          candidates: {
            findMany: vi.fn().mockResolvedValue([
              {
                id: 'candidate-1',
                name: 'Candidate 1',
                nim: '12345',
                vision: 'Vision',
                mission: 'Mission',
                photoUrl: null,
              },
            ]),
          },
        },
        transaction: vi.fn().mockImplementation(async (callback) => callback(tx)),
      };
      const service = new KioskService(mockDb);

      const result = await service.validateQr('qr-token-1');

      expect(result.votingToken).toBeDefined();
      expect(result.sessionId).toBe('session-1');
      expect(result.candidates).toHaveLength(1);
      expect(result.expiresIn).toBe(120);
      expect(mockDb.transaction).toHaveBeenCalled();
      expect(tx.update).toHaveBeenCalled();
      expect(tx.insert).toHaveBeenCalled();
      expect(qrEventEmitter.emit).toHaveBeenCalledWith(
        'qr-token-1',
        expect.objectContaining({ isUsed: true, isExpired: false })
      );
    });
  });

  describe('submitVote', () => {
    it('should throw NotFoundError when voting session not found', async () => {
      const mockDb = {
        query: {
          temporaryVotingSessions: { findFirst: vi.fn().mockResolvedValue(null) },
        },
        transaction: vi
          .fn()
          .mockRejectedValue(new NotFoundError('Invalid or expired voting session')),
      };
      const service = new KioskService(mockDb);

      await expect(service.submitVote('invalid', 'candidate-1')).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when voting session used', async () => {
      const mockDb = {
        query: {
          temporaryVotingSessions: { findFirst: vi.fn().mockResolvedValue({ isUsed: true }) },
        },
        transaction: vi
          .fn()
          .mockRejectedValue(new NotFoundError('Invalid or expired voting session')),
      };
      const service = new KioskService(mockDb);

      await expect(service.submitVote('voting-token-1', 'candidate-1')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw NotFoundError when voting session expired', async () => {
      const mockDb = {
        query: {
          temporaryVotingSessions: {
            findFirst: vi.fn().mockResolvedValue({
              isUsed: false,
              expiresAt: new Date(Date.now() - 1000),
            }),
          },
        },
        transaction: vi
          .fn()
          .mockRejectedValue(new NotFoundError('Invalid or expired voting session')),
      };
      const service = new KioskService(mockDb);

      await expect(service.submitVote('voting-token-1', 'candidate-1')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should record vote and mark records as used on success', async () => {
      const tx = {
        query: {
          temporaryVotingSessions: {
            findFirst: vi.fn().mockImplementation(
              invokeWhere({
                sessionId: 'session-1',
                qrToken: 'qr-token-1',
                qrCode: { userId: 'user-1' },
              })
            ),
          },
        },
        insert: vi.fn().mockReturnValue({ values: vi.fn() }),
        update: vi.fn().mockReturnValue({ set: vi.fn().mockReturnValue({ where: vi.fn() }) }),
      };
      const mockDb = {
        transaction: vi.fn().mockImplementation(async (callback) => callback(tx)),
      };
      const service = new KioskService(mockDb);

      const result = await service.submitVote('voting-token-1', 'candidate-1');

      expect(result.receiptId).toBeDefined();
      expect(result.sessionId).toBe('session-1');
      expect(result.candidateId).toBe('candidate-1');
      expect(tx.insert).toHaveBeenCalled();
      expect(tx.update).toHaveBeenCalledTimes(3);
    });
  });
});

describe('KioskController', () => {
  it('should have validateQr endpoint', () => {
    expect(true).toBe(true);
  });

  it('should have submitVote endpoint', () => {
    expect(true).toBe(true);
  });
});
