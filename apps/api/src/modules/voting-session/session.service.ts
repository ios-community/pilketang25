import { auditLogs, db, voteRecords, votingSessions } from '@pilketang/db';
import { count, eq } from 'drizzle-orm';
import { NotFoundError, ValidationError } from '../../shared/utils/error_util';

export interface PublishResultsResult {
  sessionId: string;
  isPublished: boolean;
  publishedAt: Date | null;
  totalVotes: number;
  totalCandidates: number;
}

export interface SessionResults {
  sessionId: string;
  isPublished: boolean;
  totalVotes: number;
  results: Array<{
    candidateId: string;
    candidateName: string;
    voteCount: number;
    percentage: number;
  }>;
  publishedAt: Date | null;
}

export class SessionService {
  constructor(private readonly database = db) {}

  async publishResults(sessionId: string, userId: string): Promise<PublishResultsResult> {
    const session = await this.database.query.votingSessions.findFirst({
      where: (s, { eq }) => eq(s.id, sessionId),
    });
    if (!session) throw new NotFoundError('Voting session not found');
    if (session.isPublished) throw new ValidationError('Results already published');

    const voteCounts = await this.database
      .select({ candidateId: voteRecords.candidateId, voteCount: count(voteRecords.candidateId) })
      .from(voteRecords)
      .where(eq(voteRecords.sessionId, sessionId))
      .groupBy(voteRecords.candidateId);

    const totalVotes = voteCounts.reduce((sum, item) => sum + item.voteCount, 0);

    const publishedAt = new Date();

    await this.database
      .update(votingSessions)
      .set({ isPublished: true, publishedAt })
      .where(eq(votingSessions.id, sessionId));

    const totalCandidates = await this.database.query.candidates.findMany().then((r) => r.length);

    await this.database.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId,
      action: 'PUBLISH_RESULTS',
      targetId: sessionId,
      oldValue: JSON.stringify({ isPublished: false, publishedAt: null }),
      newValue: JSON.stringify({ isPublished: true, publishedAt }),
      ipAddress: '127.0.0.1',
      userAgent: 'Server',
    });

    return {
      sessionId,
      isPublished: true,
      publishedAt,
      totalVotes,
      totalCandidates,
    };
  }

  async getSessionResults(sessionId: string, isCommittee: boolean): Promise<SessionResults> {
    const session = await this.database.query.votingSessions.findFirst({
      where: (s, { eq }) => eq(s.id, sessionId),
    });
    if (!session) throw new NotFoundError('Voting session not found');
    if (!session.isPublished && !isCommittee) {
      throw new ValidationError('Results not published yet');
    }

    const voteCounts = await this.database
      .select({ candidateId: voteRecords.candidateId, voteCount: count(voteRecords.candidateId) })
      .from(voteRecords)
      .where(eq(voteRecords.sessionId, sessionId))
      .groupBy(voteRecords.candidateId);

    const candidateIds = voteCounts.map((vc) => vc.candidateId);
    const candidateList = await this.database.query.candidates.findMany({
      where: (c, { inArray }) => inArray(c.id, candidateIds),
      columns: { id: true, name: true },
    });

    const totalVotes = voteCounts.reduce((sum, item) => sum + item.voteCount, 0);

    const results = voteCounts.map((vc) => {
      const candidate = candidateList.find((c) => c.id === vc.candidateId);
      const voteCount = vc.voteCount;
      const percentage = totalVotes > 0 ? (voteCount / totalVotes) * 100 : 0;
      return {
        candidateId: vc.candidateId,
        candidateName: candidate?.name ?? 'Unknown',
        voteCount,
        percentage: parseFloat(percentage.toFixed(2)),
      };
    });

    return {
      sessionId,
      isPublished: session.isPublished,
      totalVotes,
      results,
      publishedAt: session.publishedAt,
    };
  }
}
