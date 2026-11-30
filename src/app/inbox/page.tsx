import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { InboxPage } from '@/components/inbox-page';
import { ToastProvider } from '@/components/boardly-interactions';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';

export const metadata: Metadata = {
  title: 'Inbox — Boardly',
};

export default async function InboxRoutePage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const destination = getOnboardingDestination(user.onboardingStatus);
  if (destination === '/onboarding') {
    redirect(destination);
  }

  return (
    <ToastProvider>
      <InboxPage fullName={user.fullName} />
    </ToastProvider>
  );
}
