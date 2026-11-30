'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BoardlyMark } from '@/components/boardly-mark';
import { Button } from '@/components/boardly-ui';
import { useToasts } from '@/components/boardly-interactions';
import type { ApiResponse } from '@/types/api';

type LogoutResponse = { loggedOut: true };

export function WorkspaceTopbar({
  activePage = 'boards',
  fullName,
}: {
  activePage?: 'boards' | 'inbox';
  fullName: string;
}) {
  const router = useRouter();
  const { notify } = useToasts();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function logOut() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      const response = await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
      const payload = (await response.json()) as ApiResponse<LogoutResponse>;

      if (!response.ok || !payload.success) {
        notify(
          'error',
          payload.success ? 'We could not log you out. Please try again.' : payload.error.message
        );
        return;
      }

      router.replace('/login');
    } catch {
      notify('error', 'We could not connect. Please try logging out again.');
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="dashboard-topbar">
      <Link aria-label="Boardly dashboard" className="onboarding-brand" href="/dashboard">
        <BoardlyMark />
        <span>boardly</span>
      </Link>
      <nav aria-label="Workspace" className="workspace-nav">
        <Link
          aria-current={activePage === 'boards' ? 'page' : undefined}
          className={`workspace-nav-link ${activePage === 'boards' ? 'is-active' : ''}`.trim()}
          href="/dashboard"
        >
          Boards
        </Link>
        <Link
          aria-current={activePage === 'inbox' ? 'page' : undefined}
          className={`workspace-nav-link ${activePage === 'inbox' ? 'is-active' : ''}`.trim()}
          href="/inbox"
        >
          Inbox
        </Link>
      </nav>
      <div className="workspace-account">
        <span className="workspace-account-name">{fullName}</span>
        <Button loading={isLoggingOut} onClick={() => void logOut()} variant="text">
          {isLoggingOut ? 'Logging out…' : 'Log out'}
        </Button>
      </div>
    </header>
  );
}
