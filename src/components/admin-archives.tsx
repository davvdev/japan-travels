'use client';

import { usePathname, useSearchParams } from 'next/navigation';

export function useShowArchives() {
  return useSearchParams().get('archives') === '1';
}

export function AdminArchiveToggle() {
  const pathname = usePathname();
  const parameters = useSearchParams();
  const showArchives = parameters.get('archives') === '1';
  const next = new URLSearchParams(parameters.toString());
  if (showArchives) next.delete('archives');
  else next.set('archives', '1');
  const query = next.toString();
  const href = `${pathname}${query ? `?${query}` : ''}`;

  return (
    <a
      className="secondary-button button-link"
      href={href}
      aria-expanded={showArchives}
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        // Both current and archived records have already passed the admin
        // guard. Changing their visibility needs no new server request.
        window.history.pushState(null, '', event.currentTarget.href);
      }}
    >
      {showArchives ? 'Hide archives' : 'Show archives'}
    </a>
  );
}
