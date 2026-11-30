import { unstable_rethrow } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { apiErrorResponse, ApiError } from '@/lib/api-error';
import { apiSuccess } from '@/lib/api-response';
import { requireAuthenticatedUser } from '@/lib/auth-session';
import {
  ONBOARDING_STEPS,
  onboardingActionSchema,
  transitionOnboardingProgress,
  type OnboardingProgress,
} from '@/lib/onboarding';

function serializeProgress(progress: {
  onboardingCurrentStep: number;
  onboardingStatus: OnboardingProgress['status'];
  onboardingCompletedAt: Date | null;
}): OnboardingProgress {
  return {
    currentStep: progress.onboardingCurrentStep,
    status: progress.onboardingStatus,
    completedAt: progress.onboardingCompletedAt?.toISOString() ?? null,
  };
}

export async function GET(): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    return apiSuccess(serializeProgress(user));
  } catch (error) {
    unstable_rethrow(error);
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      throw new ApiError('The request body must be valid JSON.', 'INVALID_JSON', 400);
    }

    const { action } = onboardingActionSchema.parse(body);

    if (user.onboardingStatus === 'COMPLETED' || user.onboardingStatus === 'SKIPPED') {
      throw new ApiError('Onboarding is already closed.', 'ONBOARDING_CLOSED', 409);
    }

    const nextProgress = transitionOnboardingProgress(
      serializeProgress(user),
      action,
      ONBOARDING_STEPS.length,
      new Date().toISOString()
    );
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        onboardingCurrentStep: nextProgress.currentStep,
        onboardingStatus: nextProgress.status,
        onboardingCompletedAt: nextProgress.completedAt ? new Date(nextProgress.completedAt) : null,
      },
      select: {
        onboardingCurrentStep: true,
        onboardingStatus: true,
        onboardingCompletedAt: true,
      },
    });

    return apiSuccess(serializeProgress(updatedUser));
  } catch (error) {
    unstable_rethrow(error);
    return apiErrorResponse(error);
  }
}
