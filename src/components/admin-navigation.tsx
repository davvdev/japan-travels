'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  adminReturnStorageKey,
  visitorReturnPath,
} from '@/lib/navigation/admin-return';

const sections = [
  { href: '/admin/posts', label: 'Stories' },
  { href: '/admin/polls', label: 'Polls' },
  { href: '/admin/invitations', label: 'Invitations' },
  { href: '/admin/notifications', label: 'Email' },
];

export function AdminNavigation({ children }: { children?: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  function returnToSite() {
    let destination = '/';
    try {
      destination = visitorReturnPath(
        sessionStorage.getItem(adminReturnStorageKey),
      );
    } catch {
      // Opening admin directly or blocking storage defaults to the map.
    }
    router.push(destination);
  }

  return (
    <nav
      className="account-nav admin-section-nav"
      aria-label="Admin navigation"
    >
      {sections.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={
            pathname === href || pathname.startsWith(`${href}/`)
              ? 'page'
              : undefined
          }
        >
          {label}
        </Link>
      ))}
      <button className="text-button" type="button" onClick={returnToSite}>
        <span aria-hidden="true">←</span> Back to site
      </button>
      {children}
    </nav>
  );
}
