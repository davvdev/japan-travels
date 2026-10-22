import type { ReactNode } from 'react';
import Link from 'next/link';

import { AdminNavigation } from '@/components/admin-navigation';
import { signOut } from '@/lib/auth/actions';
import { requireAdmin } from '@/lib/auth/dal';

export const maxDuration = 300;

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await requireAdmin();

  return (
    <div className="admin-workspace">
      <a className="skip-link" href="#admin-content">
        Skip to content
      </a>
      <header className="site-header">
        <Link
          className="brand"
          href="/"
          prefetch={true}
          aria-label="Life in Japan home"
        >
          <span className="brand-seal" aria-hidden="true">
            栞
          </span>
          <strong>
            <span>LIFE IN</span> <span>JAPAN</span>
          </strong>
        </Link>
        <AdminNavigation>
          <form action={signOut}>
            <button className="text-button" type="submit">
              Sign out
            </button>
          </form>
        </AdminNavigation>
      </header>
      <div
        className="admin-workspace__content"
        id="admin-content"
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
