#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import {
  checksum,
  databaseCommand,
  databaseCounts,
  localStorageClient,
} from './lib/backup-tools.mjs';

const backupId = process.argv[2];
if (!backupId || !/^[\dTZ-]+-[a-f0-9]{8}$/.test(backupId)) {
  throw new Error(
    'Pass the exact backup ID printed by local:backup, not a path.',
  );
}
const root = await realpath(resolve('local-backups'));
const directory = await realpath(join(root, backupId));
if (!directory.startsWith(`${root}${sep}`))
  throw new Error('Invalid backup directory.');
const manifest = JSON.parse(
  await readFile(join(directory, 'manifest.json'), 'utf8'),
);
if (manifest.version !== 1 || !Array.isArray(manifest.objects))
  throw new Error('Unsupported backup manifest.');
const dumpPath = join(directory, 'database.dump');
if (
  checksum(await readFile(dumpPath)) !== manifest.databaseSha256 ||
  checksum(await readFile(join(directory, 'content.json'))) !==
    manifest.contentSha256
) {
  throw new Error('Backup checksum validation failed.');
}
for (const object of manifest.objects) {
  if (!/^media\/\d{6}\.bin$/.test(object.file))
    throw new Error('Invalid media filename.');
  const bytes = await readFile(join(directory, object.file));
  if (checksum(bytes) !== object.sha256 || bytes.length !== object.bytes)
    throw new Error('Media checksum validation failed.');
}
const client = localStorageClient();
const token = randomUUID().replaceAll('-', '');
const database = `davidoko_restore_${token}`;
const bucket = `restore-check-${token}`;
let databaseCreated = false;
let bucketCreated = false;
const uploaded = [];
try {
  await databaseCommand([
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    `create database ${database};`,
  ]);
  databaseCreated = true;
  // The managed Vault extension expects its schema even though secret values
  // are deliberately excluded from exports.
  await databaseCommand([
    'psql',
    '-U',
    'postgres',
    '-d',
    database,
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    'create schema vault;',
  ]);
  await databaseCommand(
    [
      'pg_restore',
      '-U',
      'supabase_admin',
      '-d',
      database,
      '--no-owner',
      '--exit-on-error',
    ],
    {
      input: createReadStream(dumpPath),
    },
  );
  const restoredCounts = await databaseCounts(database, 'supabase_admin');
  for (const [name, count] of Object.entries(manifest.counts)) {
    if (restoredCounts[name] !== count)
      throw new Error(
        `Restored table count mismatch: ${name}. Pause edits during backup.`,
      );
  }
  const boundaries = JSON.parse(
    await databaseCommand([
      'psql',
      '-U',
      'supabase_admin',
      '-d',
      database,
      '-At',
      '-c',
      `select jsonb_build_object(
      'public_tables_have_rls', not exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity),
      'anonymous_content_denied', not has_table_privilege('anon', 'public.posts', 'SELECT'),
      'visitor_content_readable', has_table_privilege('authenticated', 'public.posts', 'SELECT'),
      'visitor_profile_edits_denied', not has_table_privilege('authenticated', 'public.profiles', 'UPDATE'),
      'visitor_voting_enabled', has_function_privilege('authenticated', 'public.cast_poll_vote(uuid, uuid)', 'EXECUTE'),
      'visitor_limiter_edits_denied', not has_function_privilege('authenticated', 'public.consume_request_limit(text, integer, integer)', 'EXECUTE'),
      'server_limiter_enabled', has_function_privilege('service_role', 'public.consume_request_limit(text, integer, integer)', 'EXECUTE'),
      'media_buckets_private', (select count(*) = 2 and bool_and(not public) from storage.buckets where id in ('media-originals', 'media-display'))
    );`,
    ]),
  );
  if (Object.values(boundaries).some((passed) => passed !== true)) {
    throw new Error('Restored database privacy/permission checks failed.');
  }
  const { error } = await client.storage.createBucket(bucket, {
    public: false,
  });
  if (error)
    throw new Error('Could not create the temporary private restore bucket.');
  bucketCreated = true;
  for (const object of manifest.objects) {
    const bytes = await readFile(join(directory, object.file));
    const { error: uploadError } = await client.storage
      .from(bucket)
      .upload(object.file, bytes, { contentType: object.contentType });
    if (uploadError) throw new Error('Temporary media restore failed.');
    uploaded.push(object.file);
    const { data, error: downloadError } = await client.storage
      .from(bucket)
      .download(object.file);
    if (
      downloadError ||
      !data ||
      checksum(Buffer.from(await data.arrayBuffer())) !== object.sha256
    ) {
      throw new Error('Restored media checksum mismatch.');
    }
  }
  console.log(
    `Restore passed: ${Object.keys(manifest.counts).length} database tables, privacy permissions, and ${manifest.objects.length} media objects verified.`,
  );
} finally {
  try {
    if (bucketCreated) {
      for (let index = 0; index < uploaded.length; index += 100) {
        const { error } = await client.storage
          .from(bucket)
          .remove(uploaded.slice(index, index + 100));
        if (error)
          throw new Error(`Temporary restore bucket needs cleanup: ${bucket}`);
      }
      const { error } = await client.storage.deleteBucket(bucket);
      if (error)
        throw new Error(`Temporary restore bucket needs cleanup: ${bucket}`);
    }
  } finally {
    if (databaseCreated) {
      await databaseCommand([
        'psql',
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        `drop database ${database} with (force);`,
      ]);
    }
  }
}
console.log(
  'Temporary restore database and bucket removed. Live journal data was not replaced.',
);
