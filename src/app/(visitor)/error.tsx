'use client';

export default function VisitorError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="route-message" role="alert">
      <p className="eyebrow">Field log interrupted</p>
      <h1>The journal could not be loaded.</h1>
      <p>Your access is unchanged. Try the request again.</p>
      <button className="primary-button" type="button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
