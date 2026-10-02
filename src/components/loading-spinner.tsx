export function LoadingSpinner({ label }: { label: string }) {
  return (
    <span className="loading-spinner" role="status">
      <span className="loading-spinner__ring" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
