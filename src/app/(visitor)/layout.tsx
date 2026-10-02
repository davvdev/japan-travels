import type { ReactNode } from 'react';

import {
  VisitorFooter,
  VisitorFrame,
  VisitorHeader,
} from '@/components/visitor-chrome';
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
      <div className="site-shell">
        <a className="skip-link" href="#main-content">
          {translate(locale, 'skip')}
        </a>
        <VisitorHeader
          role={profile.role}
          signOutAction={signOut}
          locale={locale}
        />
        <VisitorFrame>{children}</VisitorFrame>
        <VisitorFooter email={profile.email} locale={locale} />
      </div>
    </VisitorLocaleProvider>
  );
}
