import Link from 'next/link';
import { BoardlyMark } from '@/components/boardly-mark';

export default function BoardLoading() {
  return (
    <div className="dashboard-page">
      <header className="dashboard-topbar">
        <Link aria-label="Boardly dashboard" className="onboarding-brand" href="/dashboard">
          <BoardlyMark />
          <span>boardly</span>
        </Link>
        <span className="onboarding-topbar-note">Your workspace</span>
      </header>
      <main className="board-detail-main">
        <div className="auth-loading" role="status">
          <span aria-hidden="true" className="ui-spinner" />
          <span>Opening your board…</span>
        </div>
      </main>
    </div>
  );
}
