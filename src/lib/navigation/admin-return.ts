export const adminReturnStorageKey = 'david-abroad:admin-return';

// Only visitor routes may be used as the return destination, never arbitrary URLs.
export function visitorReturnPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.includes('\\')) return '/';

  try {
    const url = new URL(value, 'https://david-abroad.invalid');
    if (url.origin !== 'https://david-abroad.invalid') return '/';
    if (
      url.pathname !== '/' &&
      url.pathname !== '/settings' &&
      !/^\/(journal|places)(\/[^/]+)?$/.test(url.pathname)
    ) {
      return '/';
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/';
  }
}
