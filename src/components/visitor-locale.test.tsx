import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { translate } from '@/lib/i18n/messages';
import { VISITOR_LOCALE_COOKIE } from '@/lib/i18n/preferences';
import {
  LanguagePicker,
  useVisitorLocale,
  VisitorLocaleProvider,
} from './visitor-locale';

function Example() {
  const locale = useVisitorLocale();
  return (
    <>
      <LanguagePicker locale={locale} />
      <h1>{translate(locale, 'settings')}</h1>
      <input aria-label="Unsent draft" defaultValue="A draft" />
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.cookie = `${VISITOR_LOCALE_COOKIE}=; Max-Age=0; Path=/`;
  document.documentElement.lang = 'en';
});

describe('instant visitor translation', () => {
  it('switches repeatedly without a network request or losing unsaved input', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    render(
      <VisitorLocaleProvider locale="en">
        <Example />
      </VisitorLocaleProvider>,
    );
    fireEvent.change(screen.getByLabelText('Unsent draft'), {
      target: { value: 'Still writing' },
    });
    const picker = screen.getByRole('combobox');
    for (const [locale, heading] of [
      ['ja', '設定'],
      ['fr-CA', 'Paramètres'],
      ['en', 'Settings'],
    ]) {
      fireEvent.change(picker, { target: { value: locale } });
      expect(screen.getByRole('heading')).toHaveTextContent(heading);
      expect(document.documentElement.lang).toBe(locale);
      expect(document.cookie).toContain(`${VISITOR_LOCALE_COOKIE}=${locale}`);
      expect(screen.getByLabelText('Unsent draft')).toHaveValue(
        'Still writing',
      );
      expect(picker).toBeEnabled();
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('still translates the current page when preference cookies are blocked', () => {
    vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {
      throw new Error('Cookies disabled');
    });
    render(
      <VisitorLocaleProvider locale="en">
        <Example />
      </VisitorLocaleProvider>,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ja' } });
    expect(screen.getByRole('heading')).toHaveTextContent('設定');
  });
});
