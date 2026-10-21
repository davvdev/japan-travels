import { isVisitorLocale, type VisitorLocale } from './messages';

// The original cookie was HttpOnly. A separate, non-sensitive preference lets
// the interface switch immediately while retaining existing saved languages.
export const VISITOR_LOCALE_COOKIE = 'visitor-locale-v2';
export const LEGACY_LOCALE_COOKIE = 'visitor-locale';
export const VISITOR_LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export function preferredLocale(
  current: string | undefined,
  legacy: string | undefined,
): VisitorLocale {
  if (isVisitorLocale(current)) return current;
  return isVisitorLocale(legacy) ? legacy : 'en';
}
