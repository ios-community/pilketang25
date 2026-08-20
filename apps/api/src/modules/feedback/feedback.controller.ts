import { Elysia, t } from 'elysia';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import type { SuccessResponse } from '../../shared/types/custom_types';
import type { FeedbackResponse, FeedbackService } from './feedback.service';

export const feedbackModule = (service: FeedbackService) =>
  new Elysia({ prefix: '/feedback' }).use(errorMiddleware).post(
    '/',
    async ({ body, set }): Promise<SuccessResponse<FeedbackResponse>> => {
      const result = await service.createFeedback(body);
      set.status = 201;
      return { code: 201, message: 'Feedback submitted', result };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 255 }),
        email: t.String({ minLength: 1, maxLength: 255 }),
        message: t.String({ minLength: 5, maxLength: 2000 }),
      }),
      detail: { tags: ['Feedback'], description: 'Submit public feedback' },
    }
  );
