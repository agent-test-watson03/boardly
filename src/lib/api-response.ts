import type { ApiResponse } from '@/types/api';

export function apiSuccess<T>(data: T, status = 200): Response {
  const body: ApiResponse<T> = {
    success: true,
    data,
  };

  return Response.json(body, { status });
}

export function apiFailure(code: string, message: string, status = 400): Response {
  const body: ApiResponse<never> = {
    success: false,
    error: { code, message },
  };

  return Response.json(body, { status });
}
