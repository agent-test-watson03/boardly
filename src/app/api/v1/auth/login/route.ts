import { prisma } from '@/lib/prisma';
import { ApiError, apiErrorResponse } from '@/lib/api-error';
import {
  authAttemptLimitResponse,
  clearAuthAttempts,
  consumeAuthAttempt,
} from '@/lib/auth-attempts';
import { apiSuccess } from '@/lib/api-response';
import { publicUserSelect, setSessionCookie, createSession } from '@/lib/auth-session';
import { loginSchema } from '@/lib/auth-validation';
import { verifyPassword } from '@/lib/password';

export async function POST(request: Request): Promise<Response> {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const input = loginSchema.parse(body);
    const rateLimit = await consumeAuthAttempt('login', input.email);

    if (!rateLimit.allowed) {
      return authAttemptLimitResponse('login', rateLimit.retryAfterSeconds);
    }

    const userWithPassword = await prisma.user.findUnique({
      where: { email: input.email },
      select: {
        ...publicUserSelect,
        passwordHash: true,
      },
    });

    if (
      !userWithPassword ||
      !(await verifyPassword(input.password, userWithPassword.passwordHash))
    ) {
      throw new ApiError('Email or password is incorrect.', 'INVALID_CREDENTIALS', 401);
    }

    const user = {
      id: userWithPassword.id,
      fullName: userWithPassword.fullName,
      email: userWithPassword.email,
      profileImageUrl: userWithPassword.profileImageUrl,
      onboardingStatus: userWithPassword.onboardingStatus,
      onboardingCurrentStep: userWithPassword.onboardingCurrentStep,
      onboardingCompletedAt: userWithPassword.onboardingCompletedAt,
      createdAt: userWithPassword.createdAt,
      updatedAt: userWithPassword.updatedAt,
    };
    const token = await createSession(user.id);
    await clearAuthAttempts('login', input.email);
    await setSessionCookie(token);

    return apiSuccess({ user });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
