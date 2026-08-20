import { Elysia, t } from 'elysia';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import { scannerGuard } from '../../shared/middlewares/scanner.guard';
import type { SuccessResponse } from '../../shared/types/custom_types';
import type { KioskService, QRValidationResult, SubmitVoteResult } from './kiosk.service';

export const kioskModule = (service: KioskService) =>
  new Elysia({ prefix: '/kiosk' })
    .use(errorMiddleware)
    .use(scannerGuard)
    .post(
      '/validate-qr',
      async ({ body, set }): Promise<SuccessResponse<QRValidationResult>> => {
        const result = await service.validateQr(body.qrToken);
        set.status = 200;
        return { code: 200, message: 'QR validated successfully', result };
      },
      {
        body: t.Object({ qrToken: t.String({ minLength: 1 }) }),
        detail: { tags: ['Kiosk'], description: 'Validate QR code for scanner' },
      }
    )
    .post(
      '/submit-vote',
      async ({ body, set }): Promise<SuccessResponse<SubmitVoteResult>> => {
        const result = await service.submitVote(body.votingToken, body.candidateId);
        set.status = 200;
        return { code: 200, message: 'Vote cast anonymously', result };
      },
      {
        body: t.Object({
          votingToken: t.String({ minLength: 1 }),
          candidateId: t.String({ minLength: 1 }),
        }),
        detail: { tags: ['Kiosk'], description: 'Submit vote after QR validation' },
      }
    );
