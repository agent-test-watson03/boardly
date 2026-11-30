import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getAuthenticatedUser } from '@/lib/auth-session';
import { getOnboardingDestination } from '@/lib/onboarding';
import type { AuthFormMode } from '@/lib/auth-form-validation';
import { AuthForm } from '@/components/auth-form';
import { BoardlyMark } from '@/components/boardly-mark';

const pageCopy = {
  login: {
    title: 'Welcome back',
    description: 'Log in to pick up where your good work left off.',
  },
  register: {
    title: 'Make room for good work',
    description: 'Create your account and bring your work together in one calm place.',
  },
} satisfies Record<AuthFormMode, { title: string; description: string }>;

export function AuthPageFallback({ mode }: { mode: AuthFormMode }) {
  return (
    <div className="auth-loading" role="status">
      <span aria-hidden="true" className="ui-spinner" />
      <span>
        {mode === 'register' ? 'Preparing your account form…' : 'Preparing your sign-in…'}
      </span>
    </div>
  );
}

export async function AuthPage({ mode }: { mode: AuthFormMode }) {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect(getOnboardingDestination(user.onboardingStatus));
  }

  const isRegistration = mode === 'register';
  const copy = pageCopy[mode];

  return (
    <AuthLayout
      description={copy.description}
      eyebrow={isRegistration ? 'Get started' : 'Your workspace awaits'}
      title={copy.title}
    >
      <AuthForm mode={mode} />
    </AuthLayout>
  );
}

export function AuthLayout({
  children,
  description,
  eyebrow,
  title,
}: {
  children: ReactNode;
  description: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="auth-shell">
      <aside aria-label="About Boardly" className="auth-story">
        <Link aria-label="Boardly home" className="auth-brand" href="/">
          <BoardlyMark />
          <span>boardly</span>
        </Link>

        <div className="auth-story-copy">
          <p className="ui-eyebrow">A little more room to think</p>
          <h2>Your next good idea starts here.</h2>
          <p>Bring your tasks together and make space for work that moves forward.</p>
        </div>

        <div aria-hidden="true" className="auth-board-art">
          <div className="auth-board-card auth-board-card--blue">
            <span className="auth-board-card-mark" />
            <span>Set the direction</span>
            <small>Today</small>
          </div>
          <div className="auth-board-card auth-board-card--peach">
            <span className="auth-board-card-mark" />
            <span>Sketch the first pass</span>
            <small>In progress</small>
          </div>
          <div className="auth-board-card auth-board-card--mint">
            <span className="auth-board-card-mark" />
            <span>Share with your team</span>
            <small>Up next</small>
          </div>
        </div>

        <p className="auth-story-footer">One thoughtful place for the work ahead.</p>
      </aside>

      <main className="auth-main">
        <div className="auth-content">
          <header className="auth-heading">
            <p className="ui-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}
