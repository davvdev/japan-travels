'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function HomePollDock({
  title,
  label,
  children,
}: {
  title: string;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    if (
      window.matchMedia?.(
        '(max-width: 620px), (pointer: coarse) and (max-height: 620px)',
      ).matches
    )
      ref.current.open = false;
    ref.current.dataset.ready = 'true';
  }, []);
  return (
    <details className="home-polls" ref={ref} open>
      <summary>
        <span className="home-polls__title">{title}</span>
        <span className="home-polls__label">{label}</span>
      </summary>
      <div className="home-polls__body">{children}</div>
    </details>
  );
}
