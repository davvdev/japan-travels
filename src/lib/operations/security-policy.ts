export function contentSecurityPolicy(
  nonce: string,
  isDevelopment: boolean,
  supabaseUrl: string,
) {
  const databaseOrigin = new URL(supabaseUrl).origin;
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ''}`,
    // Leaflet positions map layers and popups using inline styles.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${databaseOrigin}${isDevelopment ? ' ws://localhost:* ws://127.0.0.1:*' : ''}`,
    'frame-src https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
