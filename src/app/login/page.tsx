import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPage, AuthPageFallback } from '@/components/auth-page';

export const metadata: Metadata = {
  title: 'Log in | Boardly',
  description: 'Log in to your Boardly workspace.',
};

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPageFallback mode="login" />}>
      <AuthPage mode="login" />
    </Suspense>
  );
}
