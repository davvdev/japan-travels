'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  adminReturnStorageKey,
  visitorReturnPath,
} from '@/lib/navigation/admin-return';

const sections = [
  { href: '/admin/posts', label: 'Stories' },
  { href: '/admin/media', label: 'Photo intake' },
  { href: '/admin/polls', label: 'Destination polls' },
  { href: '/admin/invitations', label: 'Invitations' },
  { href: '/admin/notifications', label: 'Publication email' },
];

export function AdminNavigation() {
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
    <>
      <nav className="admin-navigation" aria-label="Administrator sections">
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
      </nav>
      <button className="admin-return" type="button" onClick={returnToSite}>
        <span aria-hidden="true">←</span> Back to site
      </button>
    </>
  );
}
