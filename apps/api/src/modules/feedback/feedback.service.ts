import { db, feedbacks } from '@pilketang/db';
import { eq } from 'drizzle-orm';

/**
 * Feedback data returned by the service.
 * @public
 */
export interface FeedbackResponse {
  /** Unique feedback identifier */
  id: string;
  /** Submitter's name (or "Anonim") */
  name: string;
  /** Submitter's email (or "Rahasia") */
  email: string;
  /** Feedback message body */
  message: string;
  /** Submission timestamp */
  createdAt: Date;
}

/**
 * Service for public feedback submissions.
 * @public
 */
export class FeedbackService {
  /**
   * Creates a FeedbackService instance.
   * @param database - Drizzle database instance
   */
  constructor(private readonly database = db) {}

  /**
   * Persists a new feedback submission.
   *
   * @param input - Feedback payload (name, email, message)
   * @returns The created feedback record
   */
  async createFeedback(input: {
    name: string;
    email: string;
    message: string;
  }): Promise<FeedbackResponse> {
    const id = crypto.randomUUID();
    await this.database.insert(feedbacks).values({ id, ...input });
    const [record] = await this.database
      .select()
      .from(feedbacks)
      .where(eq(feedbacks.id, id))
      .limit(1);
    if (!record) throw new Error('Failed to persist feedback');
    return record;
  }
}
