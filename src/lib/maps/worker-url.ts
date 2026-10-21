import { version } from 'maplibre-gl/package.json';

// The worker imports a shared sibling, so both files need the same versioned
// directory. A package upgrade changes the URL without invalidating old tabs.
export const MAP_WORKER_URL = `/maplibre/${version}/maplibre-gl-worker.mjs`;
