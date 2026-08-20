import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { jwt } from '@elysiajs/jwt';
import { Elysia } from 'elysia';
import type { UserRole } from '../../shared/types/custom_types';
import { NotFoundError } from '../../shared/utils/error_util';
import { userModule } from './user.controller';
import { UserService } from './user.service';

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
    users: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
};

describe('UserService', () => {
  let service: UserService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UserService(mockDb);
  });

  describe('getAllUsers', () => {
    it('should return all users', async () => {
      const mockUsers = [
        { id: '1', name: 'User 1', email: 'user1@test.com', nim: '125140001', role: 'PARTICIPANT' },
        { id: '2', name: 'User 2', email: 'user2@test.com', nim: '125140002', role: 'COMMITTEE' },
      ];
      mockDb.query.users.findMany.mockResolvedValue(mockUsers);

      const result = await service.getAllUsers();

      expect(result).toEqual(mockUsers);
      expect(mockDb.query.users.findMany).toHaveBeenCalled();
    });

    it('should return empty array when no users', async () => {
      mockDb.query.users.findMany.mockResolvedValue([]);

      const result = await service.getAllUsers();

      expect(result).toEqual([]);
    });
  });

  describe('getUserById', () => {
    it('should return user when found', async () => {
      const mockUser = {
        id: '1',
        name: 'User 1',
        email: 'user1@test.com',
        nim: '125140001',
        role: 'PARTICIPANT',
      };
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(mockUser));

      const result = await service.getUserById('1');

      expect(result).toEqual(mockUser);
    });

    it('should return null when user not found', async () => {
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(null));

      const result = await service.getUserById('999');

      expect(result).toBeNull();
    });
  });

  describe('updateRole', () => {
    it('should update user role', async () => {
      const mockUser = {
        id: '1',
        name: 'User',
        email: 'user@test.com',
        nim: '125140001',
        role: 'PARTICIPANT',
      };
      const updatedUser = { ...mockUser, role: 'COMMITTEE' as UserRole };

      mockDb.query.users.findFirst
        .mockImplementationOnce(invokeWhere(mockUser))
        .mockImplementationOnce(invokeWhere(updatedUser));
      mockDb.update.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      });

      const result = await service.updateRole('1', 'COMMITTEE');

      expect(result).toEqual(updatedUser);
      expect(mockDb.update).toHaveBeenCalled();
    });

    it('should throw NotFoundError when user not found', async () => {
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.updateRole('999', 'COMMITTEE')).rejects.toThrow(NotFoundError);
    });
  });

  describe('deleteUser', () => {
    it('should delete user', async () => {
      const mockUser = {
        id: '1',
        name: 'User',
        email: 'user@test.com',
        nim: '125140001',
        role: 'PARTICIPANT',
      };
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(mockUser));
      mockDb.delete.mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      });

      await service.deleteUser('1');

      expect(mockDb.delete).toHaveBeenCalled();
    });

    it('should throw NotFoundError when user not found', async () => {
      mockDb.query.users.findFirst.mockImplementation(invokeWhere(null));

      await expect(service.deleteUser('999')).rejects.toThrow(NotFoundError);
    });
  });
});

describe('UserController', () => {
  let app: Elysia;
  let mockService: UserService;

  beforeEach(() => {
    mockService = {
      getAllUsers: vi.fn(),
      getUserById: vi.fn(),
      updateRole: vi.fn(),
      deleteUser: vi.fn(),
    } as unknown as UserService;

    app = new Elysia().use(userModule(mockService));
  });

  const signToken = async (role: string) => {
    const signer = new Elysia()
      .use(jwt({ name: 'signer', secret: process.env.JWT_SECRET ?? 'test-jwt-secret' }))
      .get('/sign', ({ signer }) => signer.sign({ sub: 'user-1', role, jti: `jti-${role}` }));
    const signed = await signer.handle(new Request('http://localhost/sign'));
    return await signed.text();
  };

  const call = (path: string, init?: RequestInit) =>
    app.handle(new Request(`http://localhost${path}`, init));

  describe('GET /users', () => {
    it('should return list of users for COMMITTEE', async () => {
      const mockUsers = [
        { id: '1', name: 'User 1', email: 'user1@test.com', nim: '125140001', role: 'PARTICIPANT' },
      ];
      mockService.getAllUsers.mockResolvedValue(mockUsers);
      const token = await signToken('COMMITTEE');

      const response = await call('/users', {
        headers: { Cookie: `access_token=${token}` },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.code).toBe(200);
      expect(data.result).toEqual(mockUsers);
    });

    it('should reject PARTICIPANT role with 403', async () => {
      const token = await signToken('PARTICIPANT');

      const response = await call('/users', {
        headers: { Cookie: `access_token=${token}` },
      });

      expect(response.status).toBe(403);
      expect(mockService.getAllUsers).not.toHaveBeenCalled();
    });
  });

  describe('GET /users/:id', () => {
    it('should return user by ID', async () => {
      const mockUser = {
        id: '1',
        name: 'User 1',
        email: 'user1@test.com',
        nim: '125140001',
        role: 'PARTICIPANT',
      };
      mockService.getUserById.mockResolvedValue(mockUser);
      const token = await signToken('PARTICIPANT');

      const response = await call('/users/1', {
        headers: { Cookie: `access_token=${token}` },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.result).toEqual(mockUser);
    });
  });

  describe('PATCH /users/:id/role', () => {
    it('should update user role with ADMIN', async () => {
      const updatedUser = {
        id: '1',
        name: 'User',
        email: 'user@test.com',
        nim: '125140001',
        role: 'COMMITTEE',
      };
      mockService.updateRole.mockResolvedValue(updatedUser);
      const token = await signToken('ADMIN');

      const response = await call('/users/1/role', {
        method: 'PATCH',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'COMMITTEE' }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.result).toEqual(updatedUser);
      expect(mockService.updateRole).toHaveBeenCalledWith('1', 'COMMITTEE');
    });

    it('should reject COMMITTEE role with 403', async () => {
      const token = await signToken('COMMITTEE');

      const response = await call('/users/1/role', {
        method: 'PATCH',
        headers: {
          Cookie: `access_token=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'ADMIN' }),
      });

      expect(response.status).toBe(403);
      expect(mockService.updateRole).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /users/:id', () => {
    it('should delete user with ADMIN', async () => {
      mockService.deleteUser.mockResolvedValue(undefined);
      const token = await signToken('ADMIN');

      const response = await call('/users/1', {
        method: 'DELETE',
        headers: { Cookie: `access_token=${token}` },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.code).toBe(200);
      expect(mockService.deleteUser).toHaveBeenCalledWith('1');
    });

    it('should reject COMMITTEE role with 403', async () => {
      const token = await signToken('COMMITTEE');

      const response = await call('/users/1', {
        method: 'DELETE',
        headers: { Cookie: `access_token=${token}` },
      });

      expect(response.status).toBe(403);
      expect(mockService.deleteUser).not.toHaveBeenCalled();
    });
  });
});
