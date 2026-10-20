export function contentSecurityPolicy(
  nonce: string,
  isDevelopment: boolean,
  supabaseUrl: string,
  applicationUrl: string,
) {
  const databaseOrigin = new URL(supabaseUrl).origin;
  const applicationOrigin = new URL(applicationUrl).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ''}`,
    // MapLibre positions map markers and popups using inline styles.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${databaseOrigin} https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com https://elevation-tiles-prod.s3.amazonaws.com${isDevelopment ? ' ws://localhost:* ws://127.0.0.1:*' : ''}`,
    "worker-src 'self'",
    'frame-src https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'self'",
    // An explicit origin keeps same-origin POST forms working with the
    // privacy-preserving `Referrer-Policy: no-referrer` header. Chromium can
    // otherwise serialize the form's request origin as `null` and reject a
    // legitimate submission when this directive contains only `self`.
    `form-action 'self' ${applicationOrigin}`,
    "frame-ancestors 'none'",
  ].join('; ');
}
