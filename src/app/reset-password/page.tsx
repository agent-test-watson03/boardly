import { Suspense } from 'react';
import type { Metadata } from 'next';
import {
  PasswordRecoveryPage,
  PasswordRecoveryPageFallback,
} from '@/components/password-recovery-page';

export const metadata: Metadata = {
  title: 'Choose a new password | Boardly',
  description: 'Choose a new password for your Boardly account.',
};

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : '';

  return <PasswordRecoveryPage mode="reset" token={token} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PasswordRecoveryPageFallback />}>
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}
