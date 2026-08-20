import { Elysia, t } from 'elysia';
import { authGuard } from '../../shared/middlewares/auth.guard';
import { authorize } from '../../shared/middlewares/authorization.guard';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import type { SuccessResponse } from '../../shared/types/custom_types';
import type { CandidateResponse, CandidateService } from './candidate.service';

const CreateCandidateBody = t.Object({
  name: t.String(),
  nim: t.String(),
  vision: t.String(),
  mission: t.String(),
  photoUrl: t.Optional(t.String()),
});

const UpdateCandidateBody = t.Partial(CreateCandidateBody);

export const candidateModule = (service: CandidateService) =>
  new Elysia({ prefix: '/candidates' })
    .use(errorMiddleware)
    .use(authGuard)
    .get(
      '/',
      async ({ set }): Promise<SuccessResponse<CandidateResponse[]>> => {
        const result = await service.getAllCandidates();
        set.status = 200;
        return { code: 200, message: 'List all candidates', result };
      },
      { detail: { tags: ['Candidates'], description: 'List all candidates for voting' } }
    )
    .post(
      '/',
      async ({ body, set }): Promise<SuccessResponse<CandidateResponse>> => {
        const result = await service.createCandidate({ ...body, photoUrl: body.photoUrl ?? null });
        set.status = 201;
        return { code: 201, message: 'Candidate created successful', result };
      },
      {
        body: CreateCandidateBody,
        beforeHandle: authorize(['COMMITTEE']),
        detail: {
          tags: ['Candidates'],
          description: 'Register a new candidate (Committee Only)',
        },
      }
    )
    .patch(
      '/:id',
      async ({ params, body, set }): Promise<SuccessResponse<CandidateResponse>> => {
        const result = await service.updateCandidate(params.id, body);
        set.status = 200;
        return { code: 200, message: 'Candidate updated successful', result };
      },
      {
        params: t.Object({ id: t.String() }),
        body: UpdateCandidateBody,
        beforeHandle: authorize(['COMMITTEE']),
        detail: { tags: ['Candidates'], description: 'Update candidate profile (Committee Only)' },
      }
    )
    .delete(
      '/:id',
      async ({ params, set }): Promise<SuccessResponse<null>> => {
        await service.deleteCandidate(params.id);
        set.status = 200;
        return { code: 200, message: 'Candidate deleted successful', result: null };
      },
      {
        params: t.Object({ id: t.String() }),
        beforeHandle: authorize(['COMMITTEE']),
        detail: { tags: ['Candidates'], description: 'Remove candidate (Committee Only)' },
      }
    );
