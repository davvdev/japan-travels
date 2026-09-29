import Link from 'next/link';

export default function VisitorNotFound() {
  return (
    <div className="route-message">
      <p className="eyebrow">Record not found / 404</p>
      <h1>This entry is not in the archive.</h1>
      <p>It may be unpublished, moved, or available under another place.</p>
      <div className="route-message__actions">
        <Link className="primary-button" href="/journal">
          Browse journal
        </Link>
        <Link className="secondary-button" href="/places">
          Browse places
        </Link>
      </div>
    </div>
  );
}
