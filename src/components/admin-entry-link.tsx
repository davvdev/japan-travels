'use client';

import Link from 'next/link';
import {
  adminReturnStorageKey,
  visitorReturnPath,
} from '@/lib/navigation/admin-return';

export function AdminEntryLink() {
  return (
    <Link
      href="/admin"
      onClick={() => {
        try {
          sessionStorage.setItem(
            adminReturnStorageKey,
            visitorReturnPath(
              window.location.pathname +
                window.location.search +
                window.location.hash,
            ),
          );
        } catch {
          // Navigation still works when the browser disallows tab storage.
        }
      }}
    >
      Admin
    </Link>
  );
}
