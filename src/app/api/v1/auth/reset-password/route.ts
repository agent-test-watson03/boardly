import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { authAttemptLimitResponse, consumeAuthAttempt } from '@/lib/auth-attempts';
import { apiSuccess } from '@/lib/api-response';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { hashSessionToken } from '@/lib/session-token';
import { isPasswordResetTokenValid } from '@/lib/password-reset-token';
import { consumePasswordResetToken } from '@/lib/password-reset-transaction';
import { resetPasswordSchema, validatePasswordResetTokenSchema } from '@/lib/auth-validation';

const invalidTokenError = () =>
  new ApiError('This password reset link is invalid or expired.', 'INVALID_RESET_TOKEN', 400);

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const { token } = validatePasswordResetTokenSchema.parse({
      token: url.searchParams.get('token'),
    });
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      select: { expiresAt: true },
    });

    if (!isPasswordResetTokenValid(resetToken?.expiresAt ?? null)) {
      throw invalidTokenError();
    }

    return apiSuccess({ valid: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const { token, password } = resetPasswordSchema.parse(body);
    const tokenHash = hashSessionToken(token);
    const attempt = await consumeAuthAttempt('password-reset', tokenHash);

    if (!attempt.allowed) {
      return authAttemptLimitResponse('password-reset', attempt.retryAfterSeconds);
    }

    const tokenRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { expiresAt: true },
    });

    if (!isPasswordResetTokenValid(tokenRecord?.expiresAt ?? null)) {
      throw invalidTokenError();
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    const wasReset = await prisma.$transaction((transaction) =>
      consumePasswordResetToken(transaction, tokenHash, passwordHash, now)
    );

    if (!wasReset) {
      throw invalidTokenError();
    }

    return apiSuccess({ passwordReset: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
