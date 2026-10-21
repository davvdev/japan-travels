import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARTO_STYLE_URL, cartoResourceUrl } from './basemap';
let loadBasemapStyle: typeof import('./basemap').loadBasemapStyle;
beforeEach(async () => {
  vi.resetModules();
  ({ loadBasemapStyle } = await import('./basemap'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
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

  it('loads detailed geography while sending only the website origin for key authorization', async () => {
    vi.stubEnv('NEXT_PUBLIC_CARTO_BASEMAP_KEY', 'synthetic');
    const detailedStyle = { version: 8, sources: { carto: {} }, layers: [] };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => detailedStyle,
    });
    vi.stubGlobal('fetch', fetchMock);
    const signal = new AbortController().signal;
    expect(await loadBasemapStyle(signal)).toBe(detailedStyle);
    expect(fetchMock).toHaveBeenCalledWith(`${CARTO_STYLE_URL}?key=synthetic`, {
      signal: expect.any(AbortSignal),
      credentials: 'omit',
      referrerPolicy: 'origin',
    });
    expect(await loadBasemapStyle(signal)).toBe(detailedStyle);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens the local map when the provider stalls and forwards cancellation', async () => {
    vi.useFakeTimers();
    vi.stubEnv('NEXT_PUBLIC_CARTO_BASEMAP_KEY', 'synthetic');
    let requested: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url, options) => {
        requested = options.signal;
        return new Promise((_resolve, reject) =>
          requested?.addEventListener('abort', () =>
            reject(new Error('Aborted')),
          ),
        );
      }),
    );
    const fallback = loadBasemapStyle(new AbortController().signal);
    await vi.advanceTimersByTimeAsync(5000);
    expect((await fallback).sources.countries).toBeDefined();
    expect(requested?.aborted).toBe(true);
    const controller = new AbortController();
    const cancelled = loadBasemapStyle(controller.signal);
    const rejected = expect(cancelled).rejects.toThrow('cancelled');
    controller.abort();
    await rejected;
  });

  it('retains a local interactive fallback on provider failure', async () => {
    vi.stubEnv('NEXT_PUBLIC_CARTO_BASEMAP_KEY', 'synthetic');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(
      (await loadBasemapStyle(new AbortController().signal)).sources.countries,
    ).toBeDefined();
  });
});
