import { redirect } from 'next/navigation';
import { AuthLayout } from '@/components/auth-page';
import { ForgotPasswordForm, ResetPasswordForm } from '@/components/password-recovery-form';
import { getAuthenticatedUser } from '@/lib/auth-session';

type RecoveryMode = 'request' | 'reset';

const pageCopy = {
  request: {
    eyebrow: 'Account access',
    title: 'Reset your password',
    description: 'Enter the email address on your account and we’ll send a secure reset link.',
  },
  reset: {
    eyebrow: 'Account access',
    title: 'Choose a new password',
    description: 'Create a new password to secure your Boardly account.',
  },
} satisfies Record<RecoveryMode, { eyebrow: string; title: string; description: string }>;

export function PasswordRecoveryPageFallback() {
  return (
    <div className="auth-loading" role="status">
      <span aria-hidden="true" className="ui-spinner" />
      <span>Preparing your password recovery…</span>
    </div>
  );
}

export async function PasswordRecoveryPage({
  mode,
  token = '',
}: {
  mode: RecoveryMode;
  token?: string;
}) {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect('/');
  }

  const copy = pageCopy[mode];

  return (
    <AuthLayout description={copy.description} eyebrow={copy.eyebrow} title={copy.title}>
      {mode === 'request' ? <ForgotPasswordForm /> : <ResetPasswordForm token={token} />}
    </AuthLayout>
  );
}
