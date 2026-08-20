import {
  attendanceRecords,
  db,
  qrCodes,
  temporaryVotingSessions,
  voteRecords,
} from '@pilketang/db';
import { and, eq, gt } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/utils/error_util';
import { qrEventEmitter } from '../qr/qr.service';

export interface QRValidationResult {
  votingToken: string;
  sessionId: string;
  candidates: Array<{
    id: string;
    name: string;
    nim: string;
    vision: string;
    mission: string;
    photoUrl: string | null;
  }>;
  expiresIn: number;
}

export interface SubmitVoteResult {
  receiptId: string;
  sessionId: string;
  candidateId: string;
}

export class KioskService {
  constructor(private readonly database = db) {}

  async validateQr(qrToken: string): Promise<QRValidationResult> {
    const qr = await this.database.query.qrCodes.findFirst({
      where: (qr, { eq }) => eq(qr.token, qrToken),
      with: { session: true },
    });
    if (!qr) throw new NotFoundError('QR Code not found');
    if (qr.isUsed) throw new ConflictError('QR Code already used');
    if (new Date() > qr.expiresAt) throw new ValidationError('QR Code expired');
    if (!qr.session.isActive) throw new ValidationError('Voting session closed');

    const tempExpiresAt = new Date(Date.now() + 2 * 60 * 1000);
    const votingToken = uuidv4();

    await this.database.transaction(async (tx) => {
      await tx.update(qrCodes).set({ isUsed: true }).where(eq(qrCodes.token, qrToken));
      await tx
        .insert(attendanceRecords)
        .values({
          id: uuidv4(),
          userId: qr.userId,
          sessionId: qr.sessionId,
          hasVoted: false,
        })
        .onDuplicateKeyUpdate({
          set: { userId: qr.userId },
        });
      await tx.insert(temporaryVotingSessions).values({
        votingToken,
        qrToken,
        sessionId: qr.sessionId,
        userId: qr.userId,
        expiresAt: tempExpiresAt,
        isUsed: false,
      });
    });

    // Emit QR status change for SSE
    qrEventEmitter.emit(qrToken, {
      token: qrToken,
      isUsed: true,
      isExpired: false,
      timestamp: new Date(),
    });

    const candidateList = await this.database.query.candidates.findMany({
      columns: { id: true, name: true, nim: true, vision: true, mission: true, photoUrl: true },
    });

    return {
      votingToken,
      sessionId: qr.sessionId,
      candidates: candidateList,
      expiresIn: 120,
    };
  }

  async submitVote(votingToken: string, candidateId: string): Promise<SubmitVoteResult> {
    return await this.database.transaction(async (tx) => {
      const tempSession = await tx.query.temporaryVotingSessions.findFirst({
        where: (t, { eq, and }) =>
          and(eq(t.votingToken, votingToken), eq(t.isUsed, false), gt(t.expiresAt, new Date())),
        with: { qrCode: true },
      });
      if (!tempSession) throw new NotFoundError('Invalid or expired voting session');

      const voteId = uuidv4();
      await tx.insert(voteRecords).values({
        id: voteId,
        sessionId: tempSession.sessionId,
        candidateId,
        qrToken: tempSession.qrToken,
        votingToken,
      });

      await tx
        .update(temporaryVotingSessions)
        .set({ isUsed: true })
        .where(eq(temporaryVotingSessions.votingToken, votingToken));
      await tx.update(qrCodes).set({ isUsed: true }).where(eq(qrCodes.token, tempSession.qrToken));
      await tx
        .update(attendanceRecords)
        .set({ hasVoted: true })
        .where(
          and(
            eq(attendanceRecords.userId, tempSession.qrCode.userId),
            eq(attendanceRecords.sessionId, tempSession.sessionId)
          )
        );

      return { receiptId: voteId, sessionId: tempSession.sessionId, candidateId };
    });
  }
}
