import Link from 'next/link';
import type { ReactNode } from 'react';

import type { VisitorPlaceSummary } from '@/lib/content/visitor-types';

import { PlacesMenu } from './places-menu';

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

export function VisitorHeader({
  places,
  role,
  signOutAction,
}: {
  places: VisitorPlaceSummary[];
  role: 'admin' | 'visitor';
  signOutAction: () => Promise<void>;
}) {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Davidoko home">
        <BrandMark />
        <span>
          <strong>DAVIDOKO</strong>
          <small>DAVID / どこ</small>
        </span>
      </Link>
      <nav className="account-nav" aria-label="Journal navigation">
        <Link href="/">Map</Link>
        <Link href="/journal">Journal</Link>
        <PlacesMenu places={places} />
        <Link href="/polls">Polls</Link>
        <Link href="/settings">Settings</Link>
        <span className="privacy-label">
          <span aria-hidden="true" /> Private
        </span>
        {role === 'admin' ? <Link href="/admin">Admin</Link> : null}
        <form action={signOutAction}>
          <button className="text-button" type="submit">
            Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}

export function VisitorFooter({ email }: { email: string }) {
  return (
    <footer className="site-footer">
      <p>DAVIDOKO / どこ</p>
      <p>{email} · Private by invitation</p>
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
