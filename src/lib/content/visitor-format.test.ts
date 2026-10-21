import { describe, expect, it } from 'vitest';
import {
  countryName,
  formatPublishedDate,
  formatTripDates,
} from './visitor-format';

describe('localized journal formatting', () => {
  it('keeps UTC dates and language-specific country names across repeated switches', () => {
    for (const locale of ['en', 'ja', 'fr-CA', 'en', 'ja', 'fr-CA']) {
      expect(formatPublishedDate('2026-01-01T00:01:00Z', locale)).toBe(
        new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
          .format(new Date('2026-01-01T00:01:00Z'))
          .toUpperCase(),
      );
      expect(countryName('JP', locale)).toBe(
        new Intl.DisplayNames([locale], { type: 'region' }).of('JP'),
      );
    }
  });

  it('preserves absent, single-day and multi-day trip dates', () => {
    expect(formatTripDates(null, '2026-01-02')).toBeNull();
    expect(formatTripDates('2026-01-01', null)).toBeNull();
    expect(formatTripDates('2026-01-01', '2026-01-01', 'en')).toBe(
      'January 1, 2026',
    );
    expect(formatTripDates('2026-01-01', '2026-01-02', 'en')).toBe(
      'January 1, 2026 — January 2, 2026',
    );
    expect(formatTripDates('2026-01-01', '2026-01-02', 'ja')).toBe(
      '2026年1月1日 — 2026年1月2日',
    );
  });

  it('continues to format correctly after cycling through more than eight locales', () => {
    for (const locale of [
      'en',
      'ja',
      'fr-CA',
      'de',
      'es',
      'it',
      'pt',
      'ko',
      'zh',
      'nl',
    ]) {
      expect(countryName('JP', locale)).toBeTruthy();
    }
    expect(countryName('JP', 'en')).toBe('Japan');
    expect(countryName('JP', 'ja')).toBe('日本');
  });
});
