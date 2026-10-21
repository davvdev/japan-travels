import type { StyleSpecification } from 'maplibre-gl';

export const CARTO_STYLE_URL =
  'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
let cachedStyle:
  { key: string; expires: number; style: StyleSpecification } | undefined;

// CARTO keys are browser-visible, restricted basemap keys, not database secrets.
// Never append them to a URL belonging to another provider.
export function cartoResourceUrl(url: string, key: string | undefined) {
  if (!key?.trim()) return url;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'basemaps.cartocdn.com' ||
        parsed.hostname.endsWith('.basemaps.cartocdn.com'))
    ) {
      parsed.searchParams.set('key', key.trim());
      return parsed.toString();
    }
  } catch {
    // Local relative geography/worker URLs must remain unchanged.
  }
  return url;
}

export function localBasemapStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      countries: { type: 'geojson', data: '/maps/world.geojson' },
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': '#343f50' },
      },
      {
        id: 'countries',
        type: 'fill',
        source: 'countries',
        paint: {
          'fill-color': '#555961',
          'fill-outline-color': '#91959d',
        },
      },
    ],
  };
}

export async function loadBasemapStyle(signal: AbortSignal) {
  const key = process.env.NEXT_PUBLIC_CARTO_BASEMAP_KEY;
  // Do not use unlicensed keyless CARTO requests. Local geography is a safe
  // fallback when a key is absent, revoked, out of quota or the network fails.
  if (!key?.trim()) return localBasemapStyle();
  if (signal.aborted) throw new Error('Map initialization cancelled');
  if (cachedStyle?.key === key && cachedStyle.expires > Date.now())
    return cachedStyle.style;
  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 5000);
  try {
    const response = await fetch(cartoResourceUrl(CARTO_STYLE_URL, key), {
      signal: request.signal,
      credentials: 'omit',
      // Restricted keys need the website origin, never a private journal path.
      referrerPolicy: 'origin',
    });
    if (!response.ok) throw new Error('Basemap unavailable');
    const style = (await response.json()) as StyleSpecification;
    cachedStyle = { key, expires: Date.now() + 5 * 60 * 1000, style };
    return style;
  } catch {
    if (signal.aborted) throw new Error('Map initialization cancelled');
    return localBasemapStyle();
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}
