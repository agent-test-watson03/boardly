export default function InboxLoading() {
  return (
    <div className="dashboard-page">
      <header aria-label="Loading Inbox" className="dashboard-topbar" />
      <main aria-label="Loading Inbox" className="inbox-main" role="status">
        <span aria-hidden="true" className="ui-skeleton inbox-heading-skeleton" />
        <span
          aria-hidden="true"
          className="ui-skeleton ui-skeleton--block inbox-composer-skeleton"
        />
        <span aria-hidden="true" className="ui-skeleton ui-skeleton--block inbox-list-skeleton" />
      </main>
    </div>
  );
}
