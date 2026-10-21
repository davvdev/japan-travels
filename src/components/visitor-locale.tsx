'use client';
import {
  createContext,
  useContext,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  VISITOR_LOCALE_COOKIE,
  VISITOR_LOCALE_MAX_AGE,
} from '@/lib/i18n/preferences';
import {
  isVisitorLocale,
  translate,
  type VisitorLocale,
} from '@/lib/i18n/messages';

const LocaleContext = createContext<{
  locale: VisitorLocale;
  changeLocale: (locale: VisitorLocale) => void;
} | null>(null);
export function VisitorLocaleProvider({
  locale,
  children,
}: {
  locale: VisitorLocale;
  children: ReactNode;
}) {
  const [activeLocale, setActiveLocale] = useState(locale);
  const changeLocale = useCallback((next: VisitorLocale) => {
    if (!isVisitorLocale(next)) return;
    try {
      document.cookie = `${VISITOR_LOCALE_COOKIE}=${next}; Path=/; Max-Age=${VISITOR_LOCALE_MAX_AGE}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch {
      // A browser that blocks preference cookies can still translate this page.
    }
    setActiveLocale(next);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.lang = activeLocale;
  }, [activeLocale]);
  const value = useMemo(
    () => ({ locale: activeLocale, changeLocale }),
    [activeLocale, changeLocale],
  );
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}
export function useVisitorLocale(fallback: VisitorLocale = 'en') {
  return useContext(LocaleContext)?.locale ?? fallback;
}
export function LanguagePicker({
  locale: fallback,
}: {
  locale: VisitorLocale;
}) {
  const context = useContext(LocaleContext);
  const locale = context?.locale ?? fallback;
  return (
    <select
      className="language-picker"
      aria-label={translate(locale, 'language')}
      value={locale}
      onChange={(event) => {
        const next = event.target.value;
        if (isVisitorLocale(next)) context?.changeLocale(next);
      }}
    >
      <option value="en" lang="en">
        English
      </option>
      <option value="fr-CA" lang="fr-CA">
        Français
      </option>
      <option value="ja" lang="ja">
        日本語
      </option>
    </select>
  );
}
