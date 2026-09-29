import type { ReactNode } from 'react';

import {
  VisitorFooter,
  VisitorFrame,
  VisitorHeader,
} from '@/components/visitor-chrome';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/dal';
import { listPublishedPlaces } from '@/lib/content/visitor-dal';

export default async function VisitorLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const profile = await requireUser();
  const places = await listPublishedPlaces();

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        Skip to journal content
      </a>
      <VisitorHeader
        places={places}
        role={profile.role}
        signOutAction={signOut}
      />
      <VisitorFrame>{children}</VisitorFrame>
      <VisitorFooter email={profile.email} />
    </div>
  );
}
