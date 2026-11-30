import { ZodError } from 'zod';
import { apiFailure } from '@/lib/api-response';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function apiErrorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    return apiFailure('VALIDATION_ERROR', 'The request could not be validated.', 400);
  }

  if (error instanceof ApiError) {
    return apiFailure(error.code, error.message, error.status);
  }

  console.error('Unhandled API error', error);
  return apiFailure('INTERNAL_SERVER_ERROR', 'An unexpected error occurred.', 500);
}
