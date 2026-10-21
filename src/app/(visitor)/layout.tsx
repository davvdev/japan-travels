import type { ReactNode } from 'react';

import {
  VisitorFrame,
  VisitorHeader,
  VisitorSkipLink,
} from '@/components/visitor-chrome';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { VisitorLocaleProvider } from '@/components/visitor-locale';

export default async function VisitorLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const profile = await requireUser();
  const locale = await getVisitorLocale();

  return (
    <VisitorLocaleProvider locale={locale}>
      <div className="site-shell journal-site">
        <VisitorSkipLink />
        <VisitorHeader
          role={profile.role}
          signOutAction={signOut}
          locale={locale}
        />
        <VisitorFrame>{children}</VisitorFrame>
      </div>
    </VisitorLocaleProvider>
  );
}
