import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPage, AuthPageFallback } from '@/components/auth-page';

export const metadata: Metadata = {
  title: 'Create an account | Boardly',
  description: 'Create your Boardly account and make room for good work.',
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthPageFallback mode="register" />}>
      <AuthPage mode="register" />
    </Suspense>
  );
}
