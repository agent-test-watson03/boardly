import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BoardDashboard } from '@/components/board-management';
import { ToastProvider } from '@/components/boardly-interactions';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';

export const metadata: Metadata = {
  title: 'Dashboard — Boardly',
};

export default async function DashboardPage() {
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
      <BoardDashboard fullName={user.fullName} />
    </ToastProvider>
  );
}
