import { candidates, db } from '@pilketang/db';
import { eq } from 'drizzle-orm';
import { NotFoundError } from '../../shared/utils/error_util';

/**
 * Candidate data without internal timestamps.
 * @public
 */
export interface CandidateResponse {
  /** Candidate unique identifier */
  id: string;
  /** Candidate full name */
  name: string;
  /** Candidate NIM (student ID) */
  nim: string;
  /** Candidate vision statement */
  vision: string;
  /** Candidate mission statement */
  mission: string;
  /** Candidate photo URL or null */
  photoUrl: string | null;
}

/**
 * Service for candidate management.
 * @public
 */
export class CandidateService {
  /**
   * Creates a CandidateService instance.
   * @param database - Drizzle database instance
   */
  constructor(private readonly database = db) {}

  /**
   * Retrieves all candidates for voting.
   *
   * @returns Array of candidates with vision and mission
   */
  async getAllCandidates(): Promise<CandidateResponse[]> {
    return this.database.query.candidates.findMany({
      columns: { id: true, name: true, nim: true, vision: true, mission: true, photoUrl: true },
    });
  }

  /**
   * Retrieves a single candidate by ID.
   *
   * @param id - Candidate unique identifier
   * @returns Candidate details
   * @throws {NotFoundError} When candidate not found
   */
  async getCandidateById(id: string): Promise<CandidateResponse> {
    const candidate = await this.database.query.candidates.findFirst({
      where: (c, { eq }) => eq(c.id, id),
      columns: { id: true, name: true, nim: true, vision: true, mission: true, photoUrl: true },
    });
    if (!candidate) throw new NotFoundError('Candidate not found');
    return candidate;
  }

  /**
   * Creates a new candidate.
   *
   * @param data - Candidate data (without ID)
   * @returns Created candidate with generated ID
   */
  async createCandidate(data: Omit<CandidateResponse, 'id'>): Promise<CandidateResponse> {
    const id = crypto.randomUUID();
    await this.database.insert(candidates).values({
      id,
      ...data,
    });
    const created = await this.database.query.candidates.findFirst({
      where: (c, { eq }) => eq(c.id, id),
    });
    if (!created) throw new NotFoundError('Candidate not found');
    return created;
  }

  /**
   * Updates an existing candidate.
   *
   * @param id - Candidate unique identifier
   * @param data - Partial candidate data to update
   * @returns Updated candidate
   * @throws {NotFoundError} When candidate not found
   */
  async updateCandidate(
    id: string,
    data: Partial<Omit<CandidateResponse, 'id'>>
  ): Promise<CandidateResponse> {
    const existing = await this.database.query.candidates.findFirst({
      where: (c, { eq }) => eq(c.id, id),
    });
    if (!existing) throw new NotFoundError('Candidate not found');

    await this.database.update(candidates).set(data).where(eq(candidates.id, id));

    const updated = await this.database.query.candidates.findFirst({
      where: (c, { eq }) => eq(c.id, id),
    });
    if (!updated) throw new NotFoundError('Candidate not found');
    return updated;
  }

  /**
   * Deletes a candidate.
   *
   * @param id - Candidate unique identifier
   * @throws {NotFoundError} When candidate not found
   */
  async deleteCandidate(id: string): Promise<void> {
    const existing = await this.database.query.candidates.findFirst({
      where: (c, { eq }) => eq(c.id, id),
    });
    if (!existing) throw new NotFoundError('Candidate not found');
    await this.database.delete(candidates).where(eq(candidates.id, id));
  }
}
