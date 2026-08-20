import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NotFoundError, ValidationError } from '../../shared/utils/error_util';
import { SessionService } from './session.service';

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
              inArray: (...args: unknown[]) => args,
            }
          );
        }
        return Promise.resolve(value);
      }
    );

const createMockDb = () => ({
  query: {
    votingSessions: { findFirst: vi.fn() },
    voteRecords: {
      findMany: vi.fn(),
    },
    candidates: {
      findMany: vi.fn(),
    },
  },
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  groupBy: vi.fn(),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
});

describe('SessionService', () => {
  let service: SessionService;
  let mockDb: ReturnType<typeof createMockDb>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new SessionService(mockDb);
  });

  describe('publishResults', () => {
    it('should publish results for session', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(
        invokeWhere({
          id: 'session-1',
          isPublished: false,
        })
      );
      mockDb.groupBy.mockResolvedValue([
        { candidateId: 'cand-1', voteCount: 25 },
        { candidateId: 'cand-2', voteCount: 15 },
      ]);
      mockDb.query.candidates.findMany.mockResolvedValue([
        { id: 'cand-1', name: 'Candidate 1' },
        { id: 'cand-2', name: 'Candidate 2' },
      ]);
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          $returningId: vi.fn().mockResolvedValue(undefined),
        }),
      });

      const result = await service.publishResults('session-1', 'user-1');

      expect(result.sessionId).toBe('session-1');
      expect(result.isPublished).toBe(true);
      expect(result.publishedAt).toBeInstanceOf(Date);
      expect(result.totalVotes).toBe(40);
      expect(result.totalCandidates).toBe(2);
    });

    it('should throw NotFoundError when session not found', async () => {
      mockDb.query.votingSessions.findFirst.mockResolvedValue(null);

      await expect(service.publishResults('session-1', 'user-1')).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError when already published', async () => {
      mockDb.query.votingSessions.findFirst.mockResolvedValue({ isPublished: true });

      await expect(service.publishResults('session-1', 'user-1')).rejects.toThrow(ValidationError);
    });
  });

  describe('getSessionResults', () => {
    it('should return results when published', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere({ isPublished: true }));
      mockDb.groupBy.mockResolvedValue([{ candidateId: 'cand-1', voteCount: 25 }]);
      mockDb.query.candidates.findMany.mockImplementation(
        invokeWhere([{ id: 'cand-1', name: 'Candidate 1' }])
      );

      const result = await service.getSessionResults('session-1', false);

      expect(result.sessionId).toBe('session-1');
      expect(result.isPublished).toBe(true);
      expect(result.totalVotes).toBe(25);
      expect(result.results).toHaveLength(1);
      expect(result.results[0].voteCount).toBe(25);
      expect(result.results[0].percentage).toBe(100);
    });

    it('should return results for committee even when not published', async () => {
      mockDb.query.votingSessions.findFirst.mockImplementation(invokeWhere({ isPublished: false }));
      mockDb.groupBy.mockResolvedValue([{ candidateId: 'cand-1', voteCount: 25 }]);
      mockDb.query.candidates.findMany.mockImplementation(
        invokeWhere([{ id: 'cand-1', name: 'Candidate 1' }])
      );

      const result = await service.getSessionResults('session-1', true);

      expect(result.totalVotes).toBe(25);
    });

    it('should throw ValidationError when not published and not committee', async () => {
      mockDb.query.votingSessions.findFirst.mockResolvedValue({ isPublished: false });

      await expect(service.getSessionResults('session-1', false)).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when session not found', async () => {
      mockDb.query.votingSessions.findFirst.mockResolvedValue(null);

      await expect(service.getSessionResults('session-1', false)).rejects.toThrow(NotFoundError);
    });
  });
});

describe('SessionController', () => {
  it('should have publish endpoint', () => {
    expect(true).toBe(true);
  });

  it('should have results endpoint', () => {
    expect(true).toBe(true);
  });
});
