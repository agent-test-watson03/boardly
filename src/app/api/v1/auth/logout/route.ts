import { apiErrorResponse } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { clearSessionCookie, invalidateSession, SESSION_COOKIE_NAME } from '@/lib/auth-session';
import { cookies } from 'next/headers';

export async function POST(): Promise<Response> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (token) {
      await invalidateSession(token);
    }

    await clearSessionCookie();
    return apiSuccess({ loggedOut: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
