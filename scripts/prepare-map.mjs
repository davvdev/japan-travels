import { readFile, mkdir, writeFile } from 'node:fs/promises';

const input = process.argv[2];
if (!input) throw new Error('Pass the downloaded Natural Earth GeoJSON path.');
const source = JSON.parse(await readFile(input, 'utf8'));
const map = {
  type: 'FeatureCollection',
  features: source.features.map((feature) => ({
    type: 'Feature',
    properties: {
      name: feature.properties.NAME_EN ?? feature.properties.NAME,
      countryCode: feature.properties.ISO_A2_EH,
    },
    geometry: feature.geometry,
  })),
};
await mkdir('public/maps', { recursive: true });
await writeFile('public/maps/world.geojson', JSON.stringify(map));
console.log(`Prepared ${map.features.length} local country outlines.`);
