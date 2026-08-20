import { Elysia, t } from 'elysia';
import { authGuard } from '../../shared/middlewares/auth.guard';
import { authorize } from '../../shared/middlewares/authorization.guard';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import type { SuccessResponse } from '../../shared/types/custom_types';
import type { PublishResultsResult, SessionResults, SessionService } from './session.service';

export const sessionModule = (service: SessionService) =>
  new Elysia({ prefix: '/sessions' })
    .use(errorMiddleware)
    .use(authGuard)
    .post(
      '/:id/publish',
      async ({ params, user, set }): Promise<SuccessResponse<PublishResultsResult>> => {
        const result = await service.publishResults(params.id, user.id);
        set.status = 200;
        return { code: 200, message: 'Results published successfully', result };
      },
      {
        params: t.Object({ id: t.String() }),
        beforeHandle: authorize(['COMMITTEE']),
        detail: { tags: ['Sessions'], description: 'Publish voting results' },
      }
    )
    .get(
      '/:id/results',
      async ({ params, user, set }): Promise<SuccessResponse<SessionResults>> => {
        const isCommittee = user.role === 'COMMITTEE';
        const result = await service.getSessionResults(params.id, isCommittee);
        set.status = 200;
        return { code: 200, message: 'Voting results retrieved successfully', result };
      },
      {
        params: t.Object({ id: t.String() }),
        detail: { tags: ['Sessions'], description: 'Get voting results for a session' },
      }
    );
