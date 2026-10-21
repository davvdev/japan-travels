'use client';
import {
  createContext,
  useContext,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from 'react';
import {
  VISITOR_LOCALE_COOKIE,
  VISITOR_LOCALE_MAX_AGE,
} from '@/lib/i18n/preferences';
import {
  isVisitorLocale,
  translate,
  locales,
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
  const names = { en: 'English', 'fr-CA': 'Français', ja: '日本語' };
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);
  function choose(next: VisitorLocale) {
    context?.changeLocale(next);
    setOpen(false);
    button.current?.focus();
  }
  return (
    <div className="language-menu" ref={root}>
      <button
        ref={button}
        type="button"
        role="combobox"
        className="language-picker"
        aria-label={translate(locale, 'language')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-activedescendant={
          open ? `${menuId}-${locales[active]}` : undefined
        }
        onClick={() => {
          setActive(locales.indexOf(locale));
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' || event.key === 'Tab') {
            setOpen(false);
            return;
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (open) choose(locales[active]);
            else {
              setActive(locales.indexOf(locale));
              setOpen(true);
            }
          } else if (
            ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)
          ) {
            event.preventDefault();
            setOpen(true);
            setActive(
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? locales.length - 1
                  : open
                    ? (active +
                        (event.key === 'ArrowDown' ? 1 : -1) +
                        locales.length) %
                      locales.length
                    : locales.indexOf(locale),
            );
          }
        }}
      >
        <span lang={locale}>{names[locale]}</span>
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m2 4 4 4 4-4" />
        </svg>
      </button>
      {open ? (
        <div
          className="language-menu__options"
          role="listbox"
          id={menuId}
          aria-label={translate(locale, 'language')}
        >
          {locales.map((value, index) => (
            <button
              key={value}
              type="button"
              role="option"
              tabIndex={-1}
              id={`${menuId}-${value}`}
              lang={value}
              aria-selected={value === locale}
              data-active={active === index}
              data-locale={value}
              onPointerMove={() => setActive(index)}
              onClick={() => choose(value)}
            >
              {names[value]}
              <span aria-hidden="true">{value === locale ? '✓' : ''}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
