import { db, users } from '@pilketang/db';
import { eq } from 'drizzle-orm';
import type { UserRole } from '../../shared/types/custom_types';
import { NotFoundError } from '../../shared/utils/error_util';

/**
 * User data returned by the service.
 * @public
 */
export interface UserResponse {
  /** Unique user identifier */
  id: string;
  /** Google OAuth subject identifier */
  googleId: string;
  /** User's full name */
  name: string;
  /** User's email address */
  email: string;
  /** User's NIM (student ID) */
  nim: string;
  /** User's role in the system */
  role: UserRole;
  /** User's profile picture URL or null */
  profilePicture: string | null;
  /** Account creation timestamp */
  createdAt: Date;
  /** Last account update timestamp */
  updatedAt: Date;
}

/**
 * Service for user management (admin/committee only).
 * @public
 */
export class UserService {
  /**
   * Creates a UserService instance.
   * @param database - Drizzle database instance
   */
  constructor(private readonly database = db) {}

  /**
   * Retrieves all users.
   *
   * @returns Array of all users
   */
  async getAllUsers(): Promise<UserResponse[]> {
    return this.database.query.users.findMany();
  }

  /**
   * Retrieves a single user by ID.
   *
   * @param id - User unique identifier
   * @returns User data or null if not found
   */
  async getUserById(id: string): Promise<UserResponse | null> {
    const user = await this.database.query.users.findFirst({
      where: (u, { eq }) => eq(u.id, id),
    });
    return user ?? null;
  }

  /**
   * Updates a user's role.
   *
   * @param id - User unique identifier
   * @param role - New role to assign
   * @returns Updated user
   * @throws {NotFoundError} When user not found
   */
  async updateRole(id: string, role: UserRole): Promise<UserResponse> {
    const user = await this.database.query.users.findFirst({ where: (u, { eq }) => eq(u.id, id) });
    if (!user) throw new NotFoundError('User not found');
    await this.database.update(users).set({ role }).where(eq(users.id, id));
    const updated = await this.database.query.users.findFirst({
      where: (u, { eq }) => eq(u.id, id),
    });
    if (!updated) throw new NotFoundError('User not found');
    return updated;
  }

  /**
   * Deletes a user.
   *
   * @param id - User unique identifier
   * @throws {NotFoundError} When user not found
   */
  async deleteUser(id: string): Promise<void> {
    const user = await this.database.query.users.findFirst({ where: (u, { eq }) => eq(u.id, id) });
    if (!user) throw new NotFoundError('User not found');
    await this.database.delete(users).where(eq(users.id, id));
  }
}
