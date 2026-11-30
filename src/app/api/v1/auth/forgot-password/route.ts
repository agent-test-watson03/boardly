import { ApiError, apiErrorResponse } from '@/lib/api-error';
import { consumeAuthAttempt } from '@/lib/auth-attempts';
import { apiSuccess } from '@/lib/api-response';
import { prisma } from '@/lib/prisma';
import { createPasswordResetMailer } from '@/lib/password-reset-email';
import { PASSWORD_RESET_TOKEN_TTL_MS } from '@/lib/password-reset-token';
import { requestPasswordResetSchema } from '@/lib/auth-validation';
import { generateSessionToken, hashSessionToken } from '@/lib/session-token';

const confirmationMessage =
  'If an account exists for this email address, we will send a password reset link.';

function confirmationResponse(): Response {
  return apiSuccess({ message: confirmationMessage }, 202);
}

export async function POST(request: Request): Promise<Response> {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const { email } = requestPasswordResetSchema.parse(body);
    const sendPasswordResetEmail = createPasswordResetMailer();
    const attempt = await consumeAuthAttempt('password-reset', email);

    if (!attempt.allowed) {
      return confirmationResponse();
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (user) {
      const token = generateSessionToken();
      const tokenHash = hashSessionToken(token);

      await prisma.$transaction(async (transaction) => {
        await transaction.passwordResetToken.deleteMany({ where: { userId: user.id } });
        await transaction.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
          },
        });
      });

      try {
        await sendPasswordResetEmail(email, token);
      } catch (error) {
        console.error('Password reset email delivery failed', {
          errorName: error instanceof Error ? error.name : 'UnknownError',
        });

        try {
          await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
        } catch (cleanupError) {
          console.error('Password reset token cleanup failed', {
            errorName: cleanupError instanceof Error ? cleanupError.name : 'UnknownError',
          });
        }
      }
    }

    return confirmationResponse();
  } catch (error) {
    return apiErrorResponse(error);
  }
}
