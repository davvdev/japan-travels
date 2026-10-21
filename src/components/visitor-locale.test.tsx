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
      fireEvent.click(picker);
      fireEvent.click(
        screen.getByRole('option', {
          name:
            locale === 'ja'
              ? '日本語'
              : locale === 'fr-CA'
                ? 'Français'
                : 'English',
        }),
      );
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
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: '日本語' }));
    expect(screen.getByRole('heading')).toHaveTextContent('設定');
  });

  it('opens below the trigger with keyboard selection, Escape and outside dismissal', () => {
    render(
      <VisitorLocaleProvider locale="en">
        <Example />
      </VisitorLocaleProvider>,
    );
    const picker = screen.getByRole('combobox');
    fireEvent.keyDown(picker, { key: 'ArrowDown' });
    expect(picker).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(picker, { key: 'End' });
    fireEvent.keyDown(picker, { key: 'Enter' });
    expect(screen.getByRole('heading')).toHaveTextContent('設定');
    expect(picker).toHaveFocus();
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(picker);
    fireEvent.keyDown(picker, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(picker);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
