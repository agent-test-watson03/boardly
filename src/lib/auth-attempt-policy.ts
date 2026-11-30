import { createHash } from 'node:crypto';

export const AUTH_ATTEMPT_LIMIT = 5;
export const AUTH_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export type AuthAction = 'login' | 'register' | 'password-reset';

export function authAttemptIdentityHash(action: AuthAction, email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  return createHash('sha256').update(`${action}:${normalizedEmail}`).digest('hex');
}

export function isAuthAttemptAllowed(attemptCount: number): boolean {
  return attemptCount < AUTH_ATTEMPT_LIMIT;
}

export function getAuthAttemptRetryAfterSeconds(windowStartedAt: Date, now: Date): number {
  const windowEndsAt = windowStartedAt.getTime() + AUTH_ATTEMPT_WINDOW_MS;
  return Math.max(1, Math.ceil((windowEndsAt - now.getTime()) / 1000));
}
