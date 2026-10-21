import 'server-only';
import { cookies } from 'next/headers';
import {
  LEGACY_LOCALE_COOKIE,
  preferredLocale,
  VISITOR_LOCALE_COOKIE,
} from './preferences';

export async function getVisitorLocale() {
  const stored = await cookies();
  return preferredLocale(
    stored.get(VISITOR_LOCALE_COOKIE)?.value,
    stored.get(LEGACY_LOCALE_COOKIE)?.value,
  );
}
