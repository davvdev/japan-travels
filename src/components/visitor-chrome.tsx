import Link from 'next/link';
import type { ReactNode } from 'react';

import { LanguagePicker } from './visitor-locale';
import { AdminEntryLink } from './admin-entry-link';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function VisitorHeader({
  role,
  signOutAction,
  locale = 'en',
}: {
  role: 'admin' | 'visitor';
  signOutAction: () => Promise<void>;
  locale?: VisitorLocale;
}) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label={translate(locale, 'home')}>
        <strong>
          <span>DAVID</span> <span>ABROAD</span>
        </strong>
      </Link>
      <nav className="account-nav" aria-label={translate(locale, 'navigation')}>
        <Link href="/">{translate(locale, 'map')}</Link>
        <Link href="/journal">{translate(locale, 'journal')}</Link>
        <Link href="/settings">{translate(locale, 'settings')}</Link>
        <LanguagePicker locale={locale} />
        <span className="privacy-label">
          <span aria-hidden="true" /> {translate(locale, 'private')}
        </span>
        {role === 'admin' ? <AdminEntryLink /> : null}
        <form action={signOutAction}>
          <button className="text-button" type="submit">
            {translate(locale, 'signOut')}
          </button>
        </form>
      </nav>
    </header>
  );
}

export function VisitorFooter({
  email,
  locale = 'en',
}: {
  email: string;
  locale?: VisitorLocale;
}) {
  return (
    <footer className="site-footer">
      <p>
        {email} · {translate(locale, 'invitation')}
      </p>
    </footer>
  );
}

export function VisitorFrame({ children }: { children: ReactNode }) {
  return (
    <main className="visitor-main" id="main-content">
      {children}
    </main>
  );
}
