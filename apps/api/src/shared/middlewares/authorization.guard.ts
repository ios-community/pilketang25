import { AuthorizationError } from '../utils/error_util';

export const authorize =
  (allowedRoles: string[]) =>
  ({ user }: { user: { role: string } }) => {
    if (!allowedRoles.includes(user.role)) {
      throw new AuthorizationError(`Role '${user.role}' does not have access to this resource`);
    }
  };
