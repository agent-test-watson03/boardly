import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BoardDetail } from '@/components/board-management';
import { ToastProvider } from '@/components/boardly-interactions';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';

export const metadata: Metadata = {
  title: 'Board — Boardly',
};

export default async function BoardPage({ params }: { params: Promise<{ boardId: string }> }) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect('/login');
  }

  const destination = getOnboardingDestination(user.onboardingStatus);

  if (destination === '/onboarding') {
    redirect(destination);
  }

  const { boardId } = await params;

  return (
    <ToastProvider>
      <BoardDetail boardId={boardId} fullName={user.fullName} />
    </ToastProvider>
  );
}
