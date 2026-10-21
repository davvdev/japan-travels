import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// MapLibre's module worker imports its shared sibling. Next's asset loader
// cannot preserve that relationship, so serve both from the same local path.
const manifest = createRequire(import.meta.url).resolve(
  'maplibre-gl/package.json',
);
const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
const dist = path.join(path.dirname(manifest), 'dist');
const destination = path.join(process.cwd(), 'public', 'maplibre', version);
mkdirSync(destination, { recursive: true });
for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  copyFileSync(path.join(dist, file), path.join(destination, file));
}
