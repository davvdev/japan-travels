export const adminReturnStorageKey = 'life-in-japan:admin-return';

// Only visitor routes may be used as the return destination, never arbitrary URLs.
export function visitorReturnPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.includes('\\')) return '/';

  try {
    const url = new URL(value, 'https://life-in-japan.invalid');
    if (url.origin !== 'https://life-in-japan.invalid') return '/';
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
