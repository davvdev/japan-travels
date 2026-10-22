'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const sections = [
  { href: '/admin/posts', label: 'Stories' },
  { href: '/admin/polls', label: 'Polls' },
  { href: '/admin/invitations', label: 'Invitations' },
  { href: '/admin/notifications', label: 'Email' },
];

export function AdminNavigation({ children }: { children?: ReactNode }) {
  const pathname = usePathname();

  return (
    <nav
      className="account-nav admin-section-nav"
      aria-label="Admin navigation"
    >
      {sections.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          prefetch={true}
          aria-current={
            pathname === href || pathname.startsWith(`${href}/`)
              ? 'page'
              : undefined
          }
        >
          {label}
        </Link>
      ))}
      <Link className="text-button" href="/" prefetch={true}>
        BACK
      </Link>
      {children}
    </nav>
  );
}
