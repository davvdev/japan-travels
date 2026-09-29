export default function VisitorLoading() {
  return (
    <div className="route-state" aria-live="polite" aria-busy="true">
      <p className="eyebrow">Davidoko / Loading</p>
      <div className="route-state__line route-state__line--title" />
      <div className="route-state__line" />
      <div className="route-state__panel" />
      <span className="sr-only">Loading the private journal.</span>
    </div>
  );
}
