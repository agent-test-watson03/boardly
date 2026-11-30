export default function DashboardLoading() {
  return (
    <div className="auth-loading" role="status">
      <span aria-hidden="true" className="ui-spinner" />
      <span>Preparing your workspace…</span>
    </div>
  );
}
