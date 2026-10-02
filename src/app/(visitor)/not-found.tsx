import Link from 'next/link';
import { getVisitorLocale } from '@/lib/i18n/server';
import { translate } from '@/lib/i18n/messages';

export default async function VisitorNotFound() {
  const locale = await getVisitorLocale();
  return (
    <div className="route-message">
      <p className="eyebrow">{translate(locale, 'notFound')}</p>
      <h1>{translate(locale, 'notFoundTitle')}</h1>
      <p>{translate(locale, 'notFoundBody')}</p>
      <div className="route-message__actions">
        <Link className="primary-button" href="/journal">
          {translate(locale, 'browseJournal')}
        </Link>
        <Link className="secondary-button" href="/places">
          {translate(locale, 'browsePlaces')}
        </Link>
      </div>
    </div>
  );
}
