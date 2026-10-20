import type { ReactNode } from 'react';

import { VisitorFrame, VisitorHeader } from '@/components/visitor-chrome';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/dal';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';
import { VisitorLocaleProvider } from '@/components/visitor-locale';

export default async function VisitorLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const profile = await requireUser();
  const locale = await getVisitorLocale();

  return (
    <VisitorLocaleProvider locale={locale}>
      <div className="site-shell journal-site">
        <a className="skip-link" href="#main-content">
          {translate(locale, 'skip')}
        </a>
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
