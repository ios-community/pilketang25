import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { jwt } from '@elysiajs/jwt';
import { Elysia } from 'elysia';
import { NotFoundError } from '../../shared/utils/error_util';
import { candidateModule } from './candidate.controller';
import { CandidateService } from './candidate.service';

vi.mock('@pilketang/db', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnValue([]),
  },
  tokenBlacklists: {},
  users: {},
  candidates: {},
  votingSessions: {},
  auditLogs: {},
  qrCodes: {},
  attendanceRecords: {},
}));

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
            }
          );
        }
        return Promise.resolve(value);
      }
    );

const mockDb = {
  query: {
    candidates: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  returningId: vi.fn(),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
};

describe('CandidateService', () => {
  let service: CandidateService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CandidateService(mockDb);
  });

  describe('getAllCandidates', () => {
    it('should return all candidates', async () => {
      const mockCandidates = [
        {
          id: '1',
          name: 'Candidate 1',
          nim: '125140001',
          vision: 'Vision 1',
          mission: 'Mission 1',
          photoUrl: 'url1',
        },
        {
          id: '2',
          name: 'Candidate 2',
          nim: '125140002',
          vision: 'Vision 2',
          mission: 'Mission 2',
          photoUrl: 'url2',
        },
      ];
      mockDb.query.candidates.findMany.mockResolvedValue(mockCandidates);

      const result = await service.getAllCandidates();

      expect(result).toEqual(mockCandidates);
      expect(mockDb.query.candidates.findMany).toHaveBeenCalledWith({
        columns: { id: true, name: true, nim: true, vision: true, mission: true, photoUrl: true },
      });
    });

    it('should return empty array when no candidates', async () => {
      mockDb.query.candidates.findMany.mockResolvedValue([]);

      const result = await service.getAllCandidates();

      expect(result).toEqual([]);
    });
  });

  describe('getCandidateById', () => {
    it('should return candidate when found', async () => {
      const mockCandidate = {
        id: '1',
        name: 'Candidate 1',
        nim: '125140001',
        vision: 'Vision 1',
        mission: 'Mission 1',
        photoUrl: 'url1',
      };
      mockDb.query.candidates.findFirst.mockImplementation(invokeWhere(mockCandidate));

      const result = await service.getCandidateById('1');

      expect(result).toEqual(mockCandidate);
      expect(mockDb.query.candidates.findFirst).toHaveBeenCalledWith({
        where: expect.any(Function),
        columns: { id: true, name: true, nim: true, vision: true, mission: true, photoUrl: true },
      });
    });

    it('should throw NotFoundError when candidate not found', async () => {
      mockDb.query.candidates.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.getCandidateById('999')).rejects.toThrow(NotFoundError);
    });
  });

  describe('createCandidate', () => {
    it('should create and return new candidate', async () => {
      const inputData = {
        name: 'New Candidate',
        nim: '125140999',
        vision: 'Vision',
        mission: 'Mission',
        photoUrl: 'url',
      };
      const createdCandidate = { id: 'new-id', ...inputData };
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      });
      mockDb.query.candidates.findFirst.mockResolvedValue(createdCandidate);

      const result = await service.createCandidate(inputData);

      expect(result).toEqual(createdCandidate);
      expect(mockDb.insert).toHaveBeenCalledWith(expect.anything());
    });
  });

  describe('updateCandidate', () => {
    it('should update and return candidate', async () => {
      const existingCandidate = {
        id: '1',
        name: 'Old Name',
        nim: '125140001',
        vision: 'Old Vision',
        mission: 'Old Mission',
        photoUrl: 'old-url',
      };
      const updatedCandidate = {
        id: '1',
        name: 'New Name',
        nim: '125140001',
        vision: 'New Vision',
        mission: 'New Mission',
        photoUrl: 'new-url',
      };

      mockDb.query.candidates.findFirst
        .mockImplementationOnce(invokeWhere(existingCandidate)) // find existing
        .mockImplementationOnce(invokeWhere(updatedCandidate)); // find after update
      mockDb.update.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      });

      const result = await service.updateCandidate('1', { name: 'New Name', vision: 'New Vision' });

      expect(result).toEqual(updatedCandidate);
    });

    it('should throw NotFoundError when candidate not found', async () => {
      mockDb.query.candidates.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.updateCandidate('999', { name: 'New Name' })).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('deleteCandidate', () => {
    it('should delete candidate', async () => {
      const existingCandidate = {
        id: '1',
        name: 'Candidate 1',
        nim: '125140001',
        vision: 'Vision',
        mission: 'Mission',
        photoUrl: 'url',
      };
      mockDb.query.candidates.findFirst.mockImplementation(invokeWhere(existingCandidate));
      mockDb.delete.mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      });

      await service.deleteCandidate('1');

      expect(mockDb.delete).toHaveBeenCalledWith(expect.anything());
    });

    it('should throw NotFoundError when candidate not found', async () => {
      mockDb.query.candidates.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.deleteCandidate('999')).rejects.toThrow(NotFoundError);
    });
  });
});

describe('CandidateController', () => {
  let app: Elysia;
  let mockService: CandidateService;

  const signToken = async (role: string) => {
    const signer = new Elysia()
      .use(jwt({ name: 'signer', secret: process.env.JWT_SECRET ?? 'test-jwt-secret' }))
      .get('/sign', ({ signer }) => signer.sign({ sub: 'user-1', role, jti: `jti-${role}` }));
    const signed = await signer.handle(new Request('http://localhost/sign'));
    return await signed.text();
  };

  beforeEach(() => {
    mockService = {
      getAllCandidates: vi.fn(),
      getCandidateById: vi.fn(),
      createCandidate: vi.fn(),
      updateCandidate: vi.fn(),
      deleteCandidate: vi.fn(),
    } as unknown as CandidateService;

    app = new Elysia().use(candidateModule(mockService));
  });

  const call = (path: string, init?: RequestInit) =>
    app.handle(new Request(`http://localhost${path}`, init));

  describe('GET /candidates', () => {
    it('should return list of candidates', async () => {
      const mockCandidates = [
        {
          id: '1',
          name: 'Candidate 1',
          nim: '125140001',
          vision: 'Vision 1',
          mission: 'Mission 1',
          photoUrl: 'url1',
        },
      ];
      mockService.getAllCandidates.mockResolvedValue(mockCandidates);

      const token = await signToken('COMMITTEE');
      const response = await call('/candidates', {
        headers: { Cookie: `access_token=${token}` },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.code).toBe(200);
      expect(data.result).toEqual(mockCandidates);
    });
  });

  describe('POST /candidates', () => {
    it('should create candidate with COMMITTEE role', async () => {
      const newCandidate = {
        id: '1',
        name: 'New Candidate',
        nim: '125140999',
        vision: 'Vision',
        mission: 'Mission',
        photoUrl: 'url',
      };
      mockService.createCandidate.mockResolvedValue(newCandidate);
      const token = await signToken('COMMITTEE');

      const response = await call('/candidates', {
        method: 'POST',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'New Candidate',
          nim: '125140999',
          vision: 'Vision',
          mission: 'Mission',
          photoUrl: 'url',
        }),
      });
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.code).toBe(201);
      expect(data.result).toEqual(newCandidate);
      expect(mockService.createCandidate).toHaveBeenCalledWith({
        name: 'New Candidate',
        nim: '125140999',
        vision: 'Vision',
        mission: 'Mission',
        photoUrl: 'url',
      });
    });

    it('should reject PARTICIPANT role with 403', async () => {
      const token = await signToken('PARTICIPANT');

      const response = await call('/candidates', {
        method: 'POST',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'New Candidate',
          nim: '125140999',
          vision: 'Vision',
          mission: 'Mission',
        }),
      });

      expect(response.status).toBe(403);
      expect(mockService.createCandidate).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /candidates/:id', () => {
    it('should update candidate with COMMITTEE role', async () => {
      const updatedCandidate = {
        id: '1',
        name: 'Updated',
        nim: '125140001',
        vision: 'New Vision',
        mission: 'New Mission',
        photoUrl: 'new-url',
      };
      mockService.updateCandidate.mockResolvedValue(updatedCandidate);
      const token = await signToken('COMMITTEE');

      const response = await call('/candidates/1', {
        method: 'PATCH',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'Updated' }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.result).toEqual(updatedCandidate);
      expect(mockService.updateCandidate).toHaveBeenCalledWith('1', { name: 'Updated' });
    });

    it('should reject PARTICIPANT role with 403', async () => {
      const token = await signToken('PARTICIPANT');

      const response = await call('/candidates/1', {
        method: 'PATCH',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'Updated' }),
      });

      expect(response.status).toBe(403);
      expect(mockService.updateCandidate).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /candidates/:id', () => {
    it('should delete candidate with COMMITTEE role', async () => {
      mockService.deleteCandidate.mockResolvedValue(undefined);
      const token = await signToken('COMMITTEE');

      const response = await call('/candidates/1', {
        method: 'DELETE',
        headers: { Cookie: `access_token=${token}` },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.code).toBe(200);
      expect(mockService.deleteCandidate).toHaveBeenCalledWith('1');
    });

    it('should reject PARTICIPANT role with 403', async () => {
      const token = await signToken('PARTICIPANT');

      const response = await call('/candidates/1', {
        method: 'DELETE',
        headers: { Cookie: `access_token=${token}` },
      });

      expect(response.status).toBe(403);
      expect(mockService.deleteCandidate).not.toHaveBeenCalled();
    });
  });
});
