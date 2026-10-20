#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackupDrive, retirementPlan } from './lib/backup-drive.mjs';
import { exportDatabase } from './lib/backup-database.mjs';
import {
  BackupError,
  backupMarkerKey,
  command,
  limits,
  limitedBytes,
  loadConfig,
  mediaVersion,
  mediaReference,
  safeFetch,
  sha256,
} from './lib/hosted-backup-tools.mjs';

process.umask(0o077);
let temporary;
try {
  const config = await loadConfig();
  const drive = await new BackupDrive(config).connect();
  const files = await drive.files();
  const active = files.filter((file) => !file.trashed);
  let storedBytes = active.reduce(
    (sum, file) => sum + Number(file.size ?? 0),
    0,
  );
  if (storedBytes >= limits.driveBytes || drive.freeBytes < limits.reserveBytes)
    throw new BackupError(
      'Backup storage budget reached. No paid storage was enabled.',
    );
  const month = new Date().toISOString().slice(0, 7);
  let monthlyMedia = files
    .filter(
      (file) =>
        file.appProperties.kind === 'media' &&
        file.createdTime?.startsWith(month),
    )
    .reduce((sum, file) => sum + Number(file.size ?? 0), 0);
  let downloadedBytes = 0;
  temporary = await mkdtemp(join(tmpdir(), 'journal-hosted-backup-'));
  const cert = join(temporary, 'supabase-root.crt');
  await writeFile(cert, config.certificate, { mode: 0o600 });
  const certificatePath =
    process.env.BACKUP_USE_LOCAL_CLIENT === '1'
      ? '/tmp/journal-backup-ca.crt'
      : cert;
  const archive = await exportDatabase(config, certificatePath);
  const run = randomUUID();
  const now = new Date().toISOString();
  const age = process.env.BACKUP_AGE_BINARY ?? 'age';
  if (
    (await command(age, ['--version'], { maxBytes: 100 })).toString().trim() !==
    'v1.3.2'
  )
    throw new BackupError('Expected the verified age v1.3.2 encryption tool.');
  const encrypt = (bytes) =>
    command(age, ['--encrypt', '-r', config.recipient], {
      input: bytes,
      maxBytes: limits.snapshotBytes + 1024 * 1024,
    });
  const upload = async (bytes, name, properties) => {
    if (storedBytes + bytes.length > limits.driveBytes)
      throw new BackupError('Backup storage budget reached.');
    const result = await drive.upload(bytes, name, properties);
    storedBytes += bytes.length;
    return result;
  };
  console.log(
    'Read-only consistent database snapshot exported; private media backup is starting.',
  );
  const media = [];
  for (const object of archive.metadata.objects) {
    const version = mediaVersion(object, config.indexKey);
    const matches = active.filter(
      (file) =>
        file.appProperties.kind === 'media' &&
        file.appProperties.version === version &&
        file.appProperties.recipient === sha256(Buffer.from(config.recipient)),
    );
    if (matches.length > 1)
      throw new BackupError(
        'Duplicate encrypted media versions require review.',
      );
    let reference;
    if (matches.length === 1) {
      const saved = matches[0];
      if (
        !/^[a-f0-9]{64}$/.test(saved.appProperties.cipherSha256 ?? '') ||
        !saved.md5Checksum ||
        !Number.isSafeInteger(Number(saved.size))
      )
        throw new BackupError('Existing media integrity metadata is invalid.');
      if (saved.appProperties.cipherMd5) {
        if (saved.appProperties.cipherMd5 !== saved.md5Checksum)
          throw new BackupError(
            'Existing encrypted media failed its ciphertext checksum check.',
          );
      } else {
        const cipher = await drive.download(
          saved.id,
          limits.mediaObjectBytes + 1024 * 1024,
        );
        if (sha256(cipher) !== saved.appProperties.cipherSha256)
          throw new BackupError(
            'Existing encrypted media failed its ciphertext checksum check.',
          );
        saved.appProperties.cipherMd5 = saved.md5Checksum;
      }
      await drive.referenced(saved, now);
      reference = {
        id: saved.id,
        bytes: Number(saved.size),
        cipherSha256: saved.appProperties.cipherSha256,
      };
    } else {
      if (
        downloadedBytes + object.bytes > limits.newMediaBytesPerRun ||
        monthlyMedia + object.bytes > limits.newMediaBytesPerMonth
      )
        throw new BackupError(
          'Incremental photo transfer budget reached. Already encrypted copies will be reused on the next run.',
        );
      const path = object.path.split('/').map(encodeURIComponent).join('/');
      const response = await safeFetch(
        `${config.supabaseUrl}/storage/v1/object/authenticated/${object.bucket}/${path}`,
        {
          headers: {
            apikey: config.storageKey,
            Authorization: `Bearer ${config.storageKey}`,
          },
        },
        limits.mediaObjectBytes,
      );
      const bytes = await limitedBytes(response, limits.mediaObjectBytes);
      if (
        bytes.length !== object.bytes ||
        (object.etag &&
          response.headers
            .get('etag')
            ?.replace(/^W\//, '')
            .replaceAll('"', '') !== object.etag.replaceAll('"', ''))
      )
        throw new BackupError(
          'A photo changed during backup; retry with a fresh snapshot.',
        );
      downloadedBytes += bytes.length;
      const encrypted = await encrypt(bytes);
      bytes.fill(0);
      reference = await upload(encrypted, `${version}.age`, {
        kind: 'media',
        version,
        recipient: sha256(Buffer.from(config.recipient)),
        lastReferencedAt: now,
      });
      monthlyMedia += encrypted.length;
    }
    media.push(mediaReference(object, version, reference));
  }
  const bundle = join(temporary, 'bundle');
  await mkdir(bundle, { mode: 0o700 });
  await writeFile(join(bundle, 'database.dump'), archive.bytes, {
    mode: 0o600,
  });
  const migrations = [];
  for (const name of (await readdir('supabase/migrations'))
    .filter((name) => /^\d+_[a-zA-Z0-9_]+\.sql$/.test(name))
    .sort())
    migrations.push({
      name,
      sql: await readFile(join('supabase/migrations', name), 'utf8'),
    });
  const databaseSha256 = sha256(archive.bytes);
  archive.bytes.fill(0);
  await writeFile(join(bundle, 'migrations.json'), JSON.stringify(migrations), {
    mode: 0o600,
  });
  const bundleBytes = await command('tar', [
    '-czf',
    '-',
    '-C',
    bundle,
    'database.dump',
    'migrations.json',
  ]);
  const database = await upload(
    await encrypt(bundleBytes),
    `${run}.database.age`,
    { kind: 'database', run },
  );
  bundleBytes.fill(0);
  const commit = (
    await command('git', ['rev-parse', 'HEAD'], { maxBytes: 100 })
  )
    .toString()
    .trim();
  const manifest = {
    version: 1,
    projectRef: config.projectRef,
    createdAt: now,
    run,
    commit,
    recipient: config.recipient,
    database: { ...database, plainSha256: databaseSha256 },
    counts: archive.metadata.counts,
    postgresVersion: archive.metadata.postgresVersion,
    objects: media,
  };
  const encoded = Buffer.from(JSON.stringify(manifest));
  const committed = await upload(
    await encrypt(encoded),
    `${run}.manifest.age`,
    { kind: 'manifest', run },
  );
  encoded.fill(0);
  const downloaded = await drive.download(committed.id, 16 * 1024 * 1024);
  if (sha256(downloaded) !== committed.cipherSha256)
    throw new BackupError(
      'Committed restore manifest failed read-back verification.',
    );
  const retired = retirementPlan(
    await drive.files(),
    Date.now(),
    backupMarkerKey(config),
  );
  for (const file of retired) await drive.trash(file);
  if (process.env.BACKUP_USE_LOCAL_CLIENT === '1') {
    const saved = '.local-tools/backups/latest-backup.json';
    await writeFile(
      saved,
      JSON.stringify({
        manifestId: committed.id,
        cipherSha256: committed.cipherSha256,
        run,
      }),
      { mode: 0o600 },
    );
  }
  console.log(
    `Encrypted backup committed: ${media.length} private photo objects covered; ${Math.ceil(downloadedBytes / 1024 / 1024)} MB of new photos copied; ${retired.length} old app-owned files moved to Drive trash.`,
  );
  if (process.env.GITHUB_STEP_SUMMARY)
    await writeFile(
      process.env.GITHUB_STEP_SUMMARY,
      'Encrypted backup completed. Database, account records, migrations and private photo files are covered. No plaintext artifacts or recovery key were uploaded.\n',
      { flag: 'a' },
    );
} catch (error) {
  console.error(
    error instanceof BackupError
      ? error.message
      : 'Hosted backup failed. No raw diagnostics, private content or credentials were logged.',
  );
  process.exitCode = 1;
} finally {
  if (temporary) {
    const target = await realpath(temporary);
    const info = await lstat(target);
    if (
      info.isDirectory() &&
      target.startsWith(
        join(await realpath(tmpdir()), 'journal-hosted-backup-'),
      )
    )
      await rm(target, { recursive: true, force: true });
  }
}
