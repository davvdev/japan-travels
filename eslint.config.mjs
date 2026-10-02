import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    '.next/**',
    'coverage/**',
    'out/**',
    'playwright-report/**',
    'test-results/**',
    'local-backups/**',
    '.local-tools/**',
    'public/maplibre/**',
  ]),
]);
