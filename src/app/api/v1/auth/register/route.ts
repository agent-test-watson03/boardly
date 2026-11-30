import { prisma } from '@/lib/prisma';
import { apiErrorResponse, ApiError } from '@/lib/api-error';
import { authAttemptLimitResponse, consumeAuthAttempt } from '@/lib/auth-attempts';
import { apiSuccess } from '@/lib/api-response';
import { publicUserSelect, SESSION_TTL_SECONDS, setSessionCookie } from '@/lib/auth-session';
import { registrationSchema } from '@/lib/auth-validation';
import { hashPassword } from '@/lib/password';
import { generateSessionToken, hashSessionToken } from '@/lib/session-token';

export async function POST(request: Request): Promise<Response> {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = registrationSchema.parse(body);
    const rateLimit = await consumeAuthAttempt('register', input.email);

    if (!rateLimit.allowed) {
      return authAttemptLimitResponse('register', rateLimit.retryAfterSeconds);
    }

    const passwordHash = await hashPassword(input.password);
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);

    const user = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          passwordHash,
        },
        select: publicUserSelect,
      });

      await transaction.session.create({
        data: {
          userId: createdUser.id,
          tokenHash,
          expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000),
        },
      });

      return createdUser;
    });

    await setSessionCookie(token);
    return apiSuccess({ user }, 201);
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      return apiErrorResponse(
        new ApiError('An account with this email already exists.', 'EMAIL_ALREADY_EXISTS', 409)
      );
    }

    return apiErrorResponse(error);
  }
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}
