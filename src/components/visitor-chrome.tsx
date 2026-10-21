'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { LanguagePicker, useVisitorLocale } from './visitor-locale';
import { AdminEntryLink } from './admin-entry-link';
import { VisitorHeaderSurface } from './visitor-header-surface';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function VisitorHeader({
  role,
  signOutAction,
  locale: initialLocale = 'en',
}: {
  role: 'admin' | 'visitor';
  signOutAction: () => Promise<void>;
  locale?: VisitorLocale;
}) {
  const locale = useVisitorLocale(initialLocale);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountId = useId();
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!accountOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !accountRef.current?.contains(event.target)
      )
        setAccountOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [accountOpen]);
  return (
    <VisitorHeaderSurface>
      <Link
        className="brand"
        href="/"
        prefetch={true}
        aria-label={translate(locale, 'home')}
      >
        <span className="brand-seal" aria-hidden="true">
          栞
        </span>
        <strong>
          <span>LIFE IN</span> <span>JAPAN</span>
        </strong>
      </Link>
      <nav
        className="account-nav"
        aria-label={translate(locale, 'navigation')}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a'))
            setAccountOpen(false);
        }}
      >
        <Link href="/" prefetch={true}>
          {translate(locale, 'map')}
        </Link>
        <Link href="/journal" prefetch={true}>
          {translate(locale, 'journal')}
        </Link>
        <Link href="/settings" prefetch={true}>
          {translate(locale, 'settings')}
        </Link>
        <div
          className="header-account"
          ref={accountRef}
          data-open={accountOpen}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setAccountOpen(false);
              accountButton.current?.focus();
            }
          }}
        >
          <button
            type="button"
            className="header-account__toggle"
            ref={accountButton}
            aria-label={translate(locale, 'accountMenu')}
            aria-expanded={accountOpen}
            aria-controls={accountId}
            onClick={() => setAccountOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <circle cx="5" cy="12" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="19" cy="12" r="1.5" />
            </svg>
          </button>
          <div className="header-account__items" id={accountId}>
            {role === 'admin' ? <AdminEntryLink /> : null}
            <form action={signOutAction}>
              <button className="text-button" type="submit">
                {translate(locale, 'signOut')}
              </button>
            </form>
          </div>
        </div>
      </nav>
      <div className="header-language">
        <LanguagePicker locale={locale} />
      </div>
    </VisitorHeaderSurface>
  );
}

export function VisitorSkipLink() {
  const locale = useVisitorLocale();
  return (
    <a className="skip-link" href="#main-content">
      {translate(locale, 'skip')}
    </a>
  );
}

export function VisitorFrame({ children }: { children: ReactNode }) {
  return (
    <main className="visitor-main" id="main-content">
      {children}
    </main>
  );
}
