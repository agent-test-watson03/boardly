import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { OnboardingWizard } from '@/components/onboarding-wizard';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';

export const metadata: Metadata = {
  title: 'Getting started — Boardly',
};

export default async function OnboardingPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const destination = getOnboardingDestination(user.onboardingStatus);

  if (destination === '/dashboard') {
    redirect(destination);
  }

  return (
    <OnboardingWizard
      fullName={user.fullName}
      initialProgress={{
        currentStep: user.onboardingCurrentStep,
        status: user.onboardingStatus,
        completedAt: user.onboardingCompletedAt?.toISOString() ?? null,
      }}
    />
  );
}
