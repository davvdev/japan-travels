import { describe, expect, it } from 'vitest';
import { isVisitorLocale, translate } from './messages';
import { countryName, formatPublishedDate } from '@/lib/content/visitor-format';

describe('visitor languages', () => {
  it('only accepts the supported locale codes', () => {
    for (const locale of ['en', 'fr-CA', 'ja'])
      expect(isVisitorLocale(locale)).toBe(true);
    for (const locale of ['fr', 'en-US', null, '<script>'])
      expect(isVisitorLocale(locale)).toBe(false);
  });
  it('uses Canadian French and Japanese, preserving inserted author text', () => {
    expect(translate('fr-CA', 'emailTitle')).toContain('courriel');
    expect(translate('ja', 'settings')).toBe('設定');
    expect(translate('ja', 'readTitle', { title: 'My Nara day' })).toBe(
      '「My Nara day」を読む',
    );
    expect(translate('fr-CA', 'visitedMany', { count: 2 })).toBe(
      '2 lieux visités',
    );
  });
  it('formats dates and country names for the selected language', () => {
    expect(countryName('JP', 'fr-CA')).toBe('Japon');
    expect(countryName('JP', 'ja')).toBe('日本');
    expect(formatPublishedDate('2026-09-29T12:00:00Z', 'ja')).toContain(
      '2026年',
    );
  });
  it('localizes the latest-story badge in every supported language', () => {
    expect(translate('en', 'newStoryBadge')).toBe('NEW');
    expect(translate('fr-CA', 'newStoryBadge')).toBe('NOUVEAU');
    expect(translate('ja', 'newStoryBadge')).toBe('新着');
  });
});
