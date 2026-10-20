import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const input = process.argv[2];
if (!input)
  throw new Error('Pass the geoBoundaries JPN ADM2 simplified GeoJSON.');
const raw = await readFile(input, 'utf8');
const source = JSON.parse(raw);
const directory = 'public/maps/japan-areas';
await mkdir(directory, { recursive: true });

// Generalize about 100 m for this overview map, retaining small islands and holes.
function squareDistance(point, start, end) {
  let [x, y] = start;
  const dx = end[0] - x;
  const dy = end[1] - y;
  const t =
    dx || dy
      ? Math.max(
          0,
          Math.min(
            1,
            ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy),
          ),
        )
      : 0;
  x += dx * t;
  y += dy * t;
  return (point[0] - x) ** 2 + (point[1] - y) ** 2;
}
function simplify(ring) {
  const result = [ring[0]];
  function visit(first, last) {
    let distance = 0.001 ** 2;
    let index = 0;
    for (let i = first + 1; i < last; i++) {
      const candidate = squareDistance(ring[i], ring[first], ring[last]);
      if (candidate > distance) {
        distance = candidate;
        index = i;
      }
    }
    if (index) {
      visit(first, index);
      result.push(ring[index]);
      visit(index, last);
    }
  }
  visit(0, ring.length - 1);
  result.push(ring.at(-1));
  return (result.length >= 4 ? result : ring).map((point) =>
    point.map((n) => Number(n.toFixed(5))),
  );
}
function bounds(geometry) {
  const points =
    geometry.type === 'Polygon'
      ? geometry.coordinates.flat()
      : geometry.coordinates.flat(2);
  return points.reduce(
    (box, [x, y]) => [
      Math.min(box[0], x),
      Math.min(box[1], y),
      Math.max(box[2], x),
      Math.max(box[3], y),
    ],
    [180, 90, -180, -90],
  );
}
const features = source.features.map((feature, id) => {
  const geometry = {
    type: feature.geometry.type,
    coordinates:
      feature.geometry.type === 'Polygon'
        ? feature.geometry.coordinates.map(simplify)
        : feature.geometry.coordinates.map((polygon) => polygon.map(simplify)),
  };
  return {
    type: 'Feature',
    id,
    properties: { name: feature.properties.shapeName },
    geometry,
    bbox: bounds(geometry),
  };
});
// Tokyo has no single municipality: use its 23 special wards, excluding the
// rest of the prefecture. Ward entries remain available for specific locations.
const wards = new Set([
  'Adachi',
  'Arakawa',
  'Bunkyo',
  'Chiyoda',
  'Chuo',
  'Edogawa',
  'Itabashi',
  'Katsushika',
  'Kita',
  'Koto',
  'Meguro',
  'Minato',
  'Nakano',
  'Nerima',
  'Ota',
  'Setagaya',
  'Shibuya',
  'Shinagawa',
  'Shinjuku',
  'Suginami',
  'Sumida',
  'Taito',
  'Toshima',
]);
const tokyoWards = features.filter(
  (f) =>
    wards.has(f.properties.name) &&
    f.bbox[0] > 139.45 &&
    f.bbox[2] < 140 &&
    f.bbox[1] > 35.45 &&
    f.bbox[3] < 35.95,
);
if (tokyoWards.length !== 23)
  throw new Error(`Expected 23 Tokyo wards, found ${tokyoWards.length}.`);
const tokyoGeometry = {
  type: 'MultiPolygon',
  coordinates: tokyoWards.flatMap((f) =>
    f.geometry.type === 'Polygon'
      ? [f.geometry.coordinates]
      : f.geometry.coordinates,
  ),
};
features.push({
  type: 'Feature',
  id: features.length,
  properties: { name: 'Tokyo' },
  geometry: tokyoGeometry,
  bbox: bounds(tokyoGeometry),
});

const index = features.map((f) => ({
  id: f.id,
  name: f.properties.name,
  bounds: f.bbox,
  chunk: Math.floor(f.id / 64),
}));
for (let chunk = 0; chunk <= index.at(-1).chunk; chunk++) {
  await writeFile(
    `${directory}/${chunk}.geojson`,
    JSON.stringify({
      type: 'FeatureCollection',
      features: features.slice(chunk * 64, (chunk + 1) * 64),
    }),
  );
}
await writeFile(`${directory}/index.json`, JSON.stringify(index));
await writeFile(
  `${directory}/source.json`,
  JSON.stringify(
    {
      source: 'geoBoundaries gbOpen JPN ADM2',
      url: 'https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/JPN/ADM2/geoBoundaries-JPN-ADM2_simplified.geojson',
      upstreamSha256: createHash('sha256').update(raw).digest('hex'),
      representedYear: 2017,
      sourceAttribution:
        'OpenStreetMap contributors, Wambacher; geoBoundaries / William & Mary geoLab',
      datasetLicense: 'https://creativecommons.org/licenses/by/4.0/',
      upstreamReportedLicense:
        'https://creativecommons.org/licenses/by-sa/2.0/',
      openStreetMapLicense: 'https://www.openstreetmap.org/copyright',
      modifications:
        'Reduced properties, 0.001 degree generalization, 5 decimal coordinates, 64-feature chunks; added Tokyo 23-ward composite.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `Prepared ${features.length} public boundaries in ${index.at(-1).chunk + 1} chunks.`,
);
