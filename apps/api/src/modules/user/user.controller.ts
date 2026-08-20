import { Elysia, t } from 'elysia';
import { authGuard } from '../../shared/middlewares/auth.guard';
import { authorize } from '../../shared/middlewares/authorization.guard';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import { type SuccessResponse, userRoleSchema } from '../../shared/types/custom_types';
import type { UserResponse, UserService } from './user.service';

export const userModule = (service: UserService) =>
  new Elysia({ prefix: '/users' })
    .use(errorMiddleware)
    .use(authGuard)
    .get(
      '/',
      async ({ set }): Promise<SuccessResponse<UserResponse[]>> => {
        const result = await service.getAllUsers();
        set.status = 200;
        return { code: 200, message: 'List all users', result };
      },
      {
        beforeHandle: authorize(['ADMIN', 'COMMITTEE']),
        detail: { tags: ['Users'], description: 'List all users' },
      }
    )
    .get(
      '/:id',
      async ({ params, set }): Promise<SuccessResponse<UserResponse | null>> => {
        const result = await service.getUserById(params.id);
        set.status = 200;
        return { code: 200, message: 'Get user by ID', result };
      },
      {
        params: t.Object({ id: t.String() }),
        detail: { tags: ['Users'], description: 'Get user by ID' },
      }
    )
    .patch(
      '/:id/role',
      async ({ params, body, set }): Promise<SuccessResponse<UserResponse>> => {
        const result = await service.updateRole(params.id, body.role);
        set.status = 200;
        return { code: 200, message: 'User role updated', result };
      },
      {
        params: t.Object({ id: t.String() }),
        body: t.Object({ role: userRoleSchema }),
        beforeHandle: authorize(['ADMIN']),
        detail: { tags: ['Users'], description: 'Update user role' },
      }
    )
    .delete(
      '/:id',
      async ({ params, set }): Promise<SuccessResponse<null>> => {
        await service.deleteUser(params.id);
        set.status = 200;
        return { code: 200, message: 'User deleted', result: null };
      },
      {
        params: t.Object({ id: t.String() }),
        beforeHandle: authorize(['ADMIN']),
        detail: { tags: ['Users'], description: 'Delete user' },
      }
    );
