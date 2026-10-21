import { unstable_doesMiddlewareMatch as doesProxyMatch } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';

import { config } from './proxy';

describe('public asset routing', () => {
  it.each([
    '/fonts/noto-sans-jp-latin-400.woff2',
    '/fonts/shippori-mincho/shippori-mincho-500-066.woff2',
    '/maps/japan-areas/index.json',
    '/maps/japan-areas/8.geojson',
    '/maplibre/maplibre-gl-worker.mjs',
    '/maplibre/6.11.2/maplibre-gl-worker.mjs',
  ])('serves %s without an authentication round trip', (url) => {
    expect(doesProxyMatch({ config, nextConfig: {}, url })).toBe(false);
  });

  it.each([
    '/',
    '/journal?filter=entries',
    '/settings',
    '/admin/invitations',
    '/api/media/private-photo?size=display',
    '/api/admin/media/private-photo/preview',
    '/api/media/private-font.woff2',
    '/fonts-admin',
  ])('keeps %s behind session checks', (url) => {
    expect(doesProxyMatch({ config, nextConfig: {}, url })).toBe(true);
  });
});
