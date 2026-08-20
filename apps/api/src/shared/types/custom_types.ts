import { t } from 'elysia';

export type BaseResponse = {
  code: number;
  message: string;
};

export type SuccessResponse<T> = BaseResponse & {
  result: T;
};

export type ErrorResponse = BaseResponse & {
  errors: string[];
};

export const userRoleSchema = t.Union([
  t.Literal('ADMIN'),
  t.Literal('COMMITTEE'),
  t.Literal('PARTICIPANT'),
]);

export type UserRole = typeof userRoleSchema.static;

export type UserContext = {
  id: string;
  role: UserRole;
  jti: string;
};
