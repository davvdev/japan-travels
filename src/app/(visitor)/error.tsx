'use client';
import { useVisitorLocale } from '@/components/visitor-locale';
import { translate } from '@/lib/i18n/messages';

export default function VisitorError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const locale = useVisitorLocale();
  return (
    <div className="route-message" role="alert">
      <p className="eyebrow">{translate(locale, 'interrupted')}</p>
      <h1>{translate(locale, 'failedJournal')}</h1>
      <p>{translate(locale, 'retryBody')}</p>
      <button className="primary-button" type="button" onClick={retry}>
        {translate(locale, 'retry')}
      </button>
    </div>
  );
}
