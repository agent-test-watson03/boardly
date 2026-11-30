import { unstable_rethrow } from 'next/navigation';
import { apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';

export async function GET(): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    return apiSuccess({ user });
  } catch (error) {
    unstable_rethrow(error);
    return apiErrorResponse(error);
  }
}
