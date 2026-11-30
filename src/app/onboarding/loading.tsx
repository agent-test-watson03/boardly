export default function OnboardingLoading() {
  return (
    <div className="auth-loading" role="status">
      <span aria-hidden="true" className="ui-spinner" />
      <span>Preparing your introduction…</span>
    </div>
  );
}
