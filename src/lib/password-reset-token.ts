export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export function isPasswordResetTokenValid(expiresAt: Date | null, now: Date = new Date()): boolean {
  return expiresAt !== null && expiresAt.getTime() > now.getTime();
}
