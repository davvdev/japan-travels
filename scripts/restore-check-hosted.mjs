#!/usr/bin/env node
import { createHash, randomUUID } from 'node:crypto';
import {
  lstat,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackupDrive, marker } from './lib/backup-drive.mjs';
import { countSql } from './lib/backup-database.mjs';
import {
  BackupError,
  backupMarkerKey,
  command,
  limits,
  loadConfig,
  sha256,
  validDriveId,
  validateObject,
} from './lib/hosted-backup-tools.mjs';
import { localStorageClient } from './lib/backup-tools.mjs';

process.umask(0o077);
let temporary;
let created = false;
let bucketCreated = false;
let storage;
let archiveCopied = false;
let tocCopied = false;
const token = randomUUID().replaceAll('-', '');
const database = `journal_restore_${token}`;
const bucket = `restore-check-${token}`;
const containerArchive = `/tmp/journal-recovery-${token}.dump`;
const containerToc = `/tmp/journal-recovery-${token}.toc`;
const local = (executable, args, options = {}) =>
  command(
    'podman',
    ['exec', '-i', 'supabase_db_japan-travels', executable, ...args],
    options,
  );
const sql = (query) =>
  local(
    'psql',
    [
      '-U',
      'supabase_admin',
      '-d',
      database,
      '-X',
      '-At',
      '--set=ON_ERROR_STOP=1',
      '-c',
      query,
    ],
    { maxBytes: 16 * 1024 * 1024 },
  );
try {
  // The only restore destination is a newly created database in the local
  // container. No production connection or user-supplied destination exists.
  storage = localStorageClient();
  const config = await loadConfig();
  const drive = await new BackupDrive(config).connect();
  const files = await drive.files();
  const manifestFile = files
    .filter(
      (file) =>
        !file.trashed &&
        file.appProperties.kind === 'manifest' &&
        file.appProperties[backupMarkerKey(config)] === marker,
    )
    .sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime))[0];
  if (!manifestFile)
    throw new BackupError('No committed encrypted backup exists.');
  const identity = '.local-tools/backups/recovery-key.txt';
  const info = await lstat(identity);
  if (!info.isFile() || (info.mode & 0o777) !== 0o600)
    throw new BackupError('The local recovery key is not owner-only.');
  const age = '.local-tools/age-v1.3.2/age/age';
  const decrypt = (bytes) =>
    command(age, ['--decrypt', '-i', identity], {
      input: bytes,
      maxBytes: limits.snapshotBytes,
    });
  const manifestBytes = await drive.download(manifestFile.id, 16 * 1024 * 1024);
  if (sha256(manifestBytes) !== manifestFile.appProperties.cipherSha256)
    throw new BackupError('Recovery manifest ciphertext checksum failed.');
  const manifest = JSON.parse((await decrypt(manifestBytes)).toString());
  if (
    manifest.version !== 1 ||
    manifest.projectRef !== config.projectRef ||
    manifest.recipient !== config.recipient ||
    !Array.isArray(manifest.objects) ||
    manifest.objects.length > limits.objects ||
    !validDriveId(manifest.database?.id)
  )
    throw new BackupError('Recovery manifest is invalid.');
  const owned = new Map(
    files.filter((file) => !file.trashed).map((file) => [file.id, file]),
  );
  if (owned.get(manifest.database.id)?.appProperties.kind !== 'database')
    throw new BackupError(
      'The recovery archive is not in the app-owned folder.',
    );
  const encrypted = await drive.download(manifest.database.id);
  if (sha256(encrypted) !== manifest.database.cipherSha256)
    throw new BackupError('Recovery archive ciphertext checksum failed.');
  const archive = await decrypt(encrypted);
  temporary = await mkdtemp(join(tmpdir(), 'journal-hosted-recovery-'));
  const bundle = join(temporary, 'bundle.tar.gz');
  await writeFile(bundle, archive, { mode: 0o600 });
  archive.fill(0);
  const names = (await command('tar', ['-tzf', bundle], { maxBytes: 1000 }))
    .toString()
    .trim()
    .split('\n')
    .sort();
  if (
    JSON.stringify(names) !==
    JSON.stringify(['database.dump', 'migrations.json'])
  )
    throw new BackupError('Recovery bundle contains unexpected filenames.');
  await command(
    'tar',
    ['-xzf', bundle, '-C', temporary, 'database.dump', 'migrations.json'],
    { maxBytes: 100 },
  );
  const dump = await readFile(join(temporary, 'database.dump'));
  if (sha256(dump) !== manifest.database.plainSha256)
    throw new BackupError('Restored database archive checksum failed.');
  const migrations = JSON.parse(
    await readFile(join(temporary, 'migrations.json'), 'utf8'),
  );
  if (
    !Array.isArray(migrations) ||
    !migrations.length ||
    migrations.some(
      (item) =>
        !/^\d+_[a-zA-Z0-9_]+\.sql$/.test(item.name) ||
        typeof item.sql !== 'string',
    )
  )
    throw new BackupError('Recovery migrations are invalid.');
  await local('psql', [
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-X',
    '--set=ON_ERROR_STOP=1',
    '-c',
    `create database ${database} template template0;`,
  ]);
  created = true;
  console.log(
    'Encrypted backup downloaded and decrypted privately; isolated local database created.',
  );
  // Extension-owned dependency schemas are not included by schema-scoped
  // pg_dump. These are platform dependencies, never application data.
  await sql(
    'drop schema public; create schema extensions; create extension if not exists citext with schema extensions; create extension if not exists "uuid-ossp" with schema extensions; create extension if not exists pgcrypto with schema extensions; create extension if not exists unaccent with schema extensions; create extension if not exists pg_trgm with schema extensions; create schema if not exists graphql; create schema if not exists graphql_public; create schema if not exists vault; create schema if not exists net;',
  );
  const toc = (
    await local('pg_restore', ['--list'], {
      input: dump,
      maxBytes: 1024 * 1024,
    })
  ).toString();
  // pg_restore -N does not omit the schema's own CREATE SCHEMA entry. The
  // managed extension namespace was intentionally prepared above instead.
  const selected = toc
    .split('\n')
    .filter((line) => !/^\d+; \d+ \d+ SCHEMA - extensions /.test(line))
    .join('\n');
  const tocPath = join(temporary, 'restore.toc');
  await writeFile(tocPath, selected, { mode: 0o600 });
  await command('podman', [
    'cp',
    join(temporary, 'database.dump'),
    `supabase_db_japan-travels:${containerArchive}`,
  ]);
  archiveCopied = true;
  await command('podman', [
    'cp',
    tocPath,
    `supabase_db_japan-travels:${containerToc}`,
  ]);
  tocCopied = true;
  await local('pg_restore', [
    '-U',
    'supabase_admin',
    '-d',
    database,
    '--no-owner',
    '--exit-on-error',
    '--use-list',
    containerToc,
    containerArchive,
  ]);
  dump.fill(0);
  const counts = JSON.parse((await sql(countSql)).toString());
  if (
    JSON.stringify(Object.entries(counts).sort()) !==
    JSON.stringify(Object.entries(manifest.counts).sort())
  )
    throw new BackupError(
      'Restored database table counts do not match the consistent snapshot.',
    );
  const checks = JSON.parse(
    (
      await sql(`select jsonb_build_object(
    'rls',not exists(select 1 from pg_tables where schemaname='public' and not rowsecurity),
    'anonymous_denied',not has_table_privilege('anon','public.posts','SELECT'),
    'invited_read',has_table_privilege('authenticated','public.posts','SELECT'),
    'profile_edits_denied',not has_table_privilege('authenticated','public.profiles','UPDATE'),
    'private_buckets',(select count(*)=2 and bool_and(not public) from storage.buckets where id in ('media-originals','media-display'))
  );`)
    ).toString(),
  );
  if (Object.values(checks).some((value) => value !== true))
    throw new BackupError('Restored privacy boundaries failed.');
  if (manifest.objects.length) {
    const { error } = await storage.storage.createBucket(bucket, {
      public: false,
    });
    if (error)
      throw new BackupError(
        'Private local recovery bucket could not be created.',
      );
    bucketCreated = true;
  }
  for (const object of manifest.objects) {
    validateObject(object);
    if (
      !validDriveId(object.id) ||
      owned.get(object.id)?.appProperties.kind !== 'media'
    )
      throw new BackupError(
        'Recovery photo is not an app-owned encrypted object.',
      );
    const cipher = await drive.download(
      object.id,
      limits.mediaObjectBytes + 1024 * 1024,
    );
    if (sha256(cipher) !== object.cipherSha256)
      throw new BackupError('Recovery photo ciphertext checksum failed.');
    const bytes = await decrypt(cipher);
    if (
      bytes.length !== object.bytes ||
      (/^[a-f0-9]{32}$/i.test(object.etag) &&
        createHash('md5').update(bytes).digest('hex') !==
          object.etag.toLowerCase())
    )
      throw new BackupError('Recovered photo integrity check failed.');
    const path = `${object.version}.bin`;
    const { error } = await storage.storage
      .from(bucket)
      .upload(path, bytes, { contentType: object.contentType });
    if (error)
      throw new BackupError('Private local photo recovery upload failed.');
    const { data, error: readError } = await storage.storage
      .from(bucket)
      .download(path);
    if (
      readError ||
      !data ||
      sha256(Buffer.from(await data.arrayBuffer())) !== sha256(bytes)
    )
      throw new BackupError('Private local photo recovery read-back failed.');
    bytes.fill(0);
  }
  await writeFile(
    '.local-tools/backups/recovery-check.json',
    JSON.stringify({
      verifiedAt: new Date().toISOString(),
      manifestId: manifestFile.id,
      tables: Object.keys(counts).length,
      media: manifest.objects.length,
      privacyChecks: checks,
    }),
    { mode: 0o600 },
  );
  console.log(
    `Recovery passed: ${Object.keys(counts).length} table counts, authentication records, migration history, privacy permissions and ${manifest.objects.length} photo objects verified.`,
  );
} catch (error) {
  console.error(
    error instanceof BackupError
      ? error.message
      : 'Private recovery verification failed. No raw SQL, private content or credentials were displayed.',
  );
  process.exitCode = 1;
} finally {
  if (archiveCopied || tocCopied)
    await command('podman', [
      'exec',
      'supabase_db_japan-travels',
      'rm',
      '--',
      ...(archiveCopied ? [containerArchive] : []),
      ...(tocCopied ? [containerToc] : []),
    ]);
  if (bucketCreated) {
    const { error: empty } = await storage.storage.emptyBucket(bucket);
    if (empty) {
      console.error('Temporary local recovery bucket needs cleanup.');
      process.exitCode = 1;
    } else {
      const { error } = await storage.storage.deleteBucket(bucket);
      if (error) process.exitCode = 1;
    }
  }
  if (created)
    await local('psql', [
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-X',
      '--set=ON_ERROR_STOP=1',
      '-c',
      `drop database ${database} with (force);`,
    ]);
  if (temporary) {
    const target = await realpath(temporary);
    if (
      target.startsWith(
        join(await realpath(tmpdir()), 'journal-hosted-recovery-'),
      )
    )
      await rm(target, { recursive: true, force: true });
  }
  console.log(
    'Temporary local recovery files and database removed. Live website data was not replaced.',
  );
}
