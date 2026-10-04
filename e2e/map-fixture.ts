import type { BrowserContext } from '@playwright/test';

// Test real WebGL/panning/zoom/markers using local geography. External basemap
// availability must not decide whether permission and voting tests pass.
export async function installLocalMapStyle(context: BrowserContext) {
  await context.route(
    'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json*',
    (route) =>
      route.fulfill({
        json: {
          version: 8,
          sources: {
            countries: { type: 'geojson', data: '/maps/world.geojson' },
          },
          layers: [
            {
              id: 'background',
              type: 'background',
              paint: { 'background-color': '#cbd5d7' },
            },
            {
              id: 'countries',
              type: 'fill',
              source: 'countries',
              paint: {
                'fill-color': '#f8f6f0',
                'fill-outline-color': '#b4b0a8',
              },
            },
          ],
        },
      }),
  );
}
