'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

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
  return (
    <VisitorHeaderSurface>
      <Link className="brand" href="/" aria-label={translate(locale, 'home')}>
        <span className="brand-seal" aria-hidden="true">
          栞
        </span>
        <strong>
          <span>LIFE IN</span> <span>JAPAN</span>
        </strong>
      </Link>
      <nav className="account-nav" aria-label={translate(locale, 'navigation')}>
        <Link href="/">{translate(locale, 'map')}</Link>
        <Link href="/journal">{translate(locale, 'journal')}</Link>
        <Link href="/settings">{translate(locale, 'settings')}</Link>
        <LanguagePicker locale={locale} />
        {role === 'admin' ? <AdminEntryLink /> : null}
        <form action={signOutAction}>
          <button className="text-button" type="submit">
            {translate(locale, 'signOut')}
          </button>
        </form>
      </nav>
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
