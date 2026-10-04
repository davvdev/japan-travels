import { afterEach, describe, expect, it, vi } from 'vitest';
import { cartoResourceUrl, loadBasemapStyle } from './basemap';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('restricted CARTO basemap configuration', () => {
  it('adds a key only to HTTPS CARTO resources', () => {
    expect(
      cartoResourceUrl('https://a.basemaps.cartocdn.com/tile?x=1', 'key'),
    ).toBe('https://a.basemaps.cartocdn.com/tile?x=1&key=key');
    for (const url of [
      'https://example.test/tile',
      'https://basemaps.cartocdn.com.evil.test/tile',
      'http://basemaps.cartocdn.com/tile',
      '/maps/world.geojson',
    ]) {
      expect(cartoResourceUrl(url, 'key')).toBe(url);
    }
  });

  it('makes no external request without a configured key', async () => {
    vi.stubEnv('NEXT_PUBLIC_CARTO_BASEMAP_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const style = await loadBasemapStyle(new AbortController().signal);
    expect(style.sources.countries).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retains a local interactive fallback on provider failure', async () => {
    vi.stubEnv('NEXT_PUBLIC_CARTO_BASEMAP_KEY', 'synthetic');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(
      (await loadBasemapStyle(new AbortController().signal)).sources.countries,
    ).toBeDefined();
  });
});
