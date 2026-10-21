import { describe, expect, it } from 'vitest';
import { preferredLocale } from './preferences';

describe('saved visitor language', () => {
  it('preserves the legacy HttpOnly preference until the visitor changes it', () => {
    expect(preferredLocale(undefined, 'ja')).toBe('ja');
    expect(preferredLocale(undefined, 'fr-CA')).toBe('fr-CA');
    expect(preferredLocale('en', 'ja')).toBe('en');
  });

  it('accepts only supported languages, with a safe legacy/default fallback', () => {
    expect(preferredLocale('arbitrary value', 'ja')).toBe('ja');
    expect(preferredLocale('arbitrary value', 'also invalid')).toBe('en');
    expect(preferredLocale(undefined, undefined)).toBe('en');
  });
});
