'use client';

import { LoadingSpinner } from '@/components/loading-spinner';
import { useVisitorLocale } from '@/components/visitor-locale';
import { translate } from '@/lib/i18n/messages';
export default function VisitorLoading() {
  const locale = useVisitorLocale();
  return (
    <div className="route-loading">
      <LoadingSpinner label={translate(locale, 'loadingJournal')} />
    </div>
  );
}
