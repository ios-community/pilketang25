import type { ErrorResponse, SuccessResponse } from '../types/custom_types';

/**
 * Creates a success response object.
 * @param result - Response data
 * @param code - HTTP status code (default: 200)
 * @param message - Success message (default: 'Operation successful')
 * @returns Formatted success response
 * @public
 */
export const createSuccessResponse = <T>({
  result,
  code = 200,
  message = 'Operation successful',
}: {
  result: T;
  code?: number;
  message?: string;
}): SuccessResponse<T> => ({
  code,
  message,
  result,
});

/**
 * Creates an error response object.
 * @param errors - Array of error messages (default: [])
 * @param code - HTTP status code (default: 500)
 * @param message - Error message (default: 'Internal server error')
 * @returns Formatted error response
 * @public
 */
export const createErrorResponse = ({
  errors = [],
  code = 500,
  message = 'Internal server error',
}: {
  errors?: string[];
  code?: number;
  message?: string;
} = {}): ErrorResponse => ({
  code,
  message,
  errors,
});
