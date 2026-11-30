import 'server-only';

import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { prisma } from '@/lib/prisma';
import {
  authAttemptIdentityHash,
  getAuthAttemptRetryAfterSeconds,
  isAuthAttemptAllowed,
  type AuthAction,
} from '@/lib/auth-attempt-policy';

export async function consumeAuthAttempt(
  action: AuthAction,
  email: string,
  now = new Date()
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const identityHash = authAttemptIdentityHash(action, email);
  const expiredWindow = new Date(now.getTime() - 15 * 60 * 1000);

  await prisma.authAttempt.deleteMany({
    where: { windowStartedAt: { lte: expiredWindow } },
  });

  const attempt = await prisma.authAttempt.upsert({
    where: { identityHash },
    create: {
      identityHash,
      attemptCount: 1,
      windowStartedAt: now,
    },
    update: {
      attemptCount: { increment: 1 },
    },
    select: {
      attemptCount: true,
      windowStartedAt: true,
    },
  });

  return {
    allowed: isAuthAttemptAllowed(attempt.attemptCount),
    retryAfterSeconds: getAuthAttemptRetryAfterSeconds(attempt.windowStartedAt, now),
  };
}

export async function clearAuthAttempts(action: AuthAction, email: string): Promise<void> {
  await prisma.authAttempt.deleteMany({
    where: { identityHash: authAttemptIdentityHash(action, email) },
  });
}

export function authAttemptLimitResponse(action: AuthAction, retryAfterSeconds: number): Response {
  const actionName =
    action === 'register' ? 'registration' : action === 'login' ? 'login' : 'password recovery';
  const response = apiErrorResponse(
    new ApiError(`Too many ${actionName} attempts. Try again later.`, 'RATE_LIMITED', 429)
  );

  response.headers.set('Retry-After', String(retryAfterSeconds));
  return response;
}
