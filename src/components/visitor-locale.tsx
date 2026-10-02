'use client';
import {
  createContext,
  useContext,
  useTransition,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { setVisitorLocale } from '@/lib/i18n/actions';
import {
  isVisitorLocale,
  translate,
  type VisitorLocale,
} from '@/lib/i18n/messages';

const LocaleContext = createContext<VisitorLocale>('en');
export function VisitorLocaleProvider({
  locale,
  children,
}: {
  locale: VisitorLocale;
  children: ReactNode;
}) {
  return (
    <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
  );
}
export function useVisitorLocale() {
  return useContext(LocaleContext);
}
export function LanguagePicker({ locale }: { locale: VisitorLocale }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <select
      className="language-picker"
      aria-label={translate(locale, 'language')}
      value={locale}
      disabled={pending}
      onChange={(event) => {
        const next = event.target.value;
        if (!isVisitorLocale(next)) return;
        startTransition(async () => {
          const formData = new FormData();
          formData.set('locale', next);
          await setVisitorLocale(formData);
          router.refresh();
        });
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
