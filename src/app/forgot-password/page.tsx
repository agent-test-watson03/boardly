import { Suspense } from 'react';
import type { Metadata } from 'next';
import {
  PasswordRecoveryPage,
  PasswordRecoveryPageFallback,
} from '@/components/password-recovery-page';

export const metadata: Metadata = {
  title: 'Reset your password | Boardly',
  description: 'Request a secure password reset link for your Boardly account.',
};

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<PasswordRecoveryPageFallback />}>
      <PasswordRecoveryPage mode="request" />
    </Suspense>
  );
}
