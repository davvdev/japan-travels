import type { ReactNode } from 'react';

import { AdminNavigation } from '@/components/admin-navigation';
import { signOut } from '@/lib/auth/actions';
import { requireAdmin } from '@/lib/auth/dal';

export const maxDuration = 300;

export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const administrator = await requireAdmin();

  return (
    <div className="admin-workspace">
      <a className="skip-link" href="#admin-content">
        Skip to content
      </a>
      <aside className="admin-sidebar" aria-label="Administration">
        <header className="admin-sidebar__heading">
          <p className="eyebrow">Private</p>
          <h2>ADMIN</h2>
        </header>
        <AdminNavigation />
        <div className="admin-sidebar__account">
          <p>{administrator.email}</p>
          <form action={signOut}>
            <button className="text-button" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>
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
