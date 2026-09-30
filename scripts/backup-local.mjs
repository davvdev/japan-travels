#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import {
  checksum,
  databaseCommand,
  databaseCounts,
  localStorageClient,
  storageFiles,
} from './lib/backup-tools.mjs';

process.umask(0o077);
const client = localStorageClient();
const backupId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
const directory = resolve('local-backups', backupId);
await mkdir(join(directory, 'media'), { recursive: true, mode: 0o700 });
const dumpPath = join(directory, 'database.dump');
await databaseCommand(
  [
    'pg_dump',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '--format=custom',
    '--no-owner',
    '--exclude-schema=vault',
  ],
  {
    output: createWriteStream(dumpPath, { mode: 0o600 }),
  },
);
const counts = await databaseCounts();
const tables = [
  'places',
  'posts',
  'post_sections',
  'media',
  'photo_assets',
  'video_assets',
  'media_ingests',
  'polls',
  'poll_options',
  'poll_votes',
  'profiles',
  'invitations',
  'subscriptions',
  'publication_events',
  'email_deliveries',
];
const content = {};
for (const table of tables) {
  content[table] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .range(offset, offset + 999);
    if (error) throw new Error(`Could not export ${table}.`);
    content[table].push(...data);
    if (data.length < 1000) break;
  }
}
const contentBytes = Buffer.from(JSON.stringify(content, null, 2));
await writeFile(join(directory, 'content.json'), contentBytes, { mode: 0o600 });
const manifest = {
  version: 1,
  createdAt: new Date().toISOString(),
  databaseSha256: checksum(await readFile(dumpPath)),
  contentSha256: checksum(contentBytes),
  counts,
  objects: [],
};
for (const bucket of ['media-originals', 'media-display']) {
  for (const object of await storageFiles(client, bucket)) {
    const { data, error } = await client.storage
      .from(bucket)
      .download(object.path);
    if (error || !data)
      throw new Error('Could not download a private media object.');
    const bytes = Buffer.from(await data.arrayBuffer());
    const file = `media/${manifest.objects.length.toString().padStart(6, '0')}.bin`;
    await writeFile(join(directory, file), bytes, { mode: 0o600 });
    manifest.objects.push({
      ...object,
      bucket,
      file,
      bytes: bytes.length,
      sha256: checksum(bytes),
    });
  }
}
await writeFile(
  join(directory, 'manifest.json'),
  JSON.stringify(manifest, null, 2),
  { mode: 0o600 },
);
console.log(`Private local backup: ${directory}`);
console.log(
  `${manifest.objects.length} media objects exported. Keep this folder private and encrypted off-device.`,
);
console.log(`Rehearse restoration: npm run local:restore-check -- ${backupId}`);
