'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function VisitorHeaderSurface({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const header = ref.current;
    const shell = header?.closest<HTMLElement>('.journal-site');
    if (!header || !shell) return;

    const updateClearance = () => {
      shell.style.setProperty(
        '--journal-header-height',
        `${header.getBoundingClientRect().height}px`,
      );
    };
    const observer = new ResizeObserver(updateClearance);
    observer.observe(header);
    updateClearance();
    return () => {
      observer.disconnect();
      shell.style.removeProperty('--journal-header-height');
    };
  }, []);

  return (
    <header className="site-header" ref={ref}>
      {children}
    </header>
  );
}
