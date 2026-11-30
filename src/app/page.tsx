import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { DesignSystemShowcase } from '@/components/design-system-showcase';
import { ToastProvider } from '@/components/boardly-interactions';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';

async function HomeContent() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect(getOnboardingDestination(user.onboardingStatus));
  }

  return <DesignSystemShowcase isAuthenticated={false} />;
}

export default function Home() {
  return (
    <ToastProvider>
      <Suspense fallback={<DesignSystemShowcase isAuthenticated={false} />}>
        <HomeContent />
      </Suspense>
    </ToastProvider>
  );
}
