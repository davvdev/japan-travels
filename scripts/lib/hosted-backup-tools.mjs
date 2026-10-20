import { spawn } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const projectRef = 'adwuqvnogvrynagznxiy';
export const buckets = ['media-originals', 'media-display'];
export const limits = Object.freeze({
  snapshotBytes: 128 * 1024 * 1024,
  mediaObjectBytes: 32 * 1024 * 1024,
  newMediaBytesPerRun: 100 * 1024 * 1024,
  newMediaBytesPerMonth: 2 * 1024 * 1024 * 1024,
  driveBytes: 3 * 1024 * 1024 * 1024,
  reserveBytes: 500 * 1024 * 1024,
  objects: 10000,
});

export class BackupError extends Error {}
export const backupMarkerKey = (config) =>
  config.drive.markerKey ?? 'journalBackup';
export const sha256 = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');
export const validDriveId = (id) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{5,200}$/.test(id);

export function validStorageKey(value) {
  if (typeof value !== 'string') return false;
  if (/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(value)) return true;
  try {
    const parts = value.split('.');
    return (
      parts.length === 3 &&
      JSON.parse(Buffer.from(parts[1], 'base64url')).role === 'service_role'
    );
  } catch {
    return false;
  }
}

export function validateConfig(config) {
  if (
    config?.version !== 1 ||
    config.projectRef !== projectRef ||
    config.supabaseUrl !== `https://${projectRef}.supabase.co` ||
    !/^aws-\d+-[a-z]+-[a-z]+-\d\.pooler\.supabase\.com$/.test(
      config.databaseHost ?? '',
    ) ||
    config.databaseUser !== `postgres.${projectRef}` ||
    typeof config.databasePassword !== 'string' ||
    !config.databasePassword ||
    !validStorageKey(config.storageKey) ||
    !/^age1[023456789acdefghjklmnpqrstuvwxyz]{58}$/.test(
      config.recipient ?? '',
    ) ||
    !/^[a-f0-9]{64}$/.test(config.indexKey ?? '') ||
    config.drive?.connectionStatus !== 'connected' ||
    config.drive.scope !== 'https://www.googleapis.com/auth/drive.file' ||
    !validDriveId(config.drive.folderId) ||
    !config.drive.refreshToken ||
    !config.drive.clientId ||
    !config.drive.clientSecret ||
    !config.drive.expectedEmail ||
    (config.drive.markerKey !== undefined &&
      !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(config.drive.markerKey)) ||
    typeof config.certificate !== 'string' ||
    !config.certificate.includes('BEGIN CERTIFICATE') ||
    Object.hasOwn(config, 'identity') ||
    JSON.stringify(config).includes('AGE-SECRET-KEY')
  ) {
    throw new BackupError(
      'Backup configuration is incomplete or unsafe. No credentials were displayed.',
    );
  }
  return config;
}

export async function loadConfig() {
  try {
    if (process.env.JOURNAL_BACKUP_CONFIG)
      return validateConfig(JSON.parse(process.env.JOURNAL_BACKUP_CONFIG));
    const path = resolve('.local-tools/backups/hosted-config.json');
    const file = await lstat(path);
    if (!file.isFile() || (file.mode & 0o777) !== 0o600) throw new Error();
    return validateConfig(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    if (error instanceof BackupError) throw error;
    throw new BackupError('Private backup configuration could not be loaded.');
  }
}

export function command(
  executable,
  args,
  { env = {}, input, maxBytes = limits.snapshotBytes, timeout = 240000 } = {},
) {
  return new Promise((resolveCommand, rejectCommand) => {
    const child = spawn(executable, args, {
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout,
    });
    const chunks = [];
    let size = 0;
    let diagnostics = '';
    child.stderr.on('data', (bytes) => {
      if (diagnostics.length < 16384) diagnostics += bytes.toString();
    });
    child.stdout.on('data', (bytes) => {
      size += bytes.length;
      if (size > maxBytes) child.kill();
      else chunks.push(bytes);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.once('error', () =>
      rejectCommand(new BackupError('A private backup tool could not start.')),
    );
    child.once('close', (code) => {
      if (code === 0 && size <= maxBytes)
        return resolveCommand(Buffer.concat(chunks));
      if (process.env.BACKUP_DEBUG_PRIVATE === '1') {
        // Owner-only local troubleshooting, never enabled by the hosted job.
        // Raw SQL errors may include private rows; this file is never printed.
        writeFile('.local-tools/backups/recovery-diagnostic.txt', diagnostics, {
          mode: 0o600,
        }).catch(() => {});
      }
      // Classified, fixed labels only; SQL errors can contain private row data.
      const category = /already exists/i.test(diagnostics)
        ? 'already-exists'
        : /schema.*does not exist/i.test(diagnostics)
          ? 'missing-schema'
          : /role.*does not exist/i.test(diagnostics)
            ? 'missing-role'
            : /function.*does not exist/i.test(diagnostics)
              ? 'missing-function'
              : /extension.*not available/i.test(diagnostics)
                ? 'missing-extension'
                : /permission denied/i.test(diagnostics)
                  ? 'permission-denied'
                  : /version mismatch/i.test(diagnostics)
                    ? 'version-mismatch'
                    : 'command-or-limit';
      rejectCommand(
        new BackupError(
          `A private backup command failed (${category}). Raw diagnostics were suppressed.`,
        ),
      );
    });
  });
}

export function databaseInvocation(config, executable, args, certificatePath) {
  const env = {
    PGHOST: config.databaseHost,
    PGPORT: '5432',
    PGDATABASE: 'postgres',
    PGUSER: config.databaseUser,
    PGPASSWORD: config.databasePassword,
    PGCONNECT_TIMEOUT: '20',
    PGSSLMODE: 'verify-full',
    PGSSLROOTCERT: certificatePath,
  };
  // Only the local setup uses the existing client container. Hosted jobs use
  // the runner's PostgreSQL client, never a local .env or development key.
  if (process.env.BACKUP_USE_LOCAL_CLIENT === '1')
    return {
      executable: 'podman',
      args: [
        'exec',
        '-i',
        ...Object.keys(env).flatMap((name) => ['--env', name]),
        'supabase_db_japan-travels',
        executable,
        ...args,
      ],
      env,
    };
  return { executable, args, env };
}

export function mediaVersion(object, key) {
  return createHmac('sha256', Buffer.from(key, 'hex'))
    .update(
      JSON.stringify([
        object.bucket,
        object.path,
        object.updatedAt,
        object.bytes,
        object.etag,
      ]),
    )
    .digest('hex');
}

export function mediaReference(object, version, reference) {
  return {
    ...object,
    version,
    id: reference.id,
    cipherSha256: reference.cipherSha256,
    cipherBytes: reference.bytes,
  };
}

export function validateObject(object) {
  if (
    !buckets.includes(object.bucket) ||
    typeof object.path !== 'string' ||
    !object.path ||
    object.path.length > 1000 ||
    object.path
      .split('/')
      .some((part) => !part || part === '.' || part === '..') ||
    /[\x00-\x1f]/.test(object.path) ||
    !Number.isSafeInteger(object.bytes) ||
    object.bytes < 0 ||
    object.bytes > limits.mediaObjectBytes ||
    !Number.isFinite(Date.parse(object.updatedAt))
  ) {
    throw new BackupError(
      'A media record is unsafe or exceeds the backup limit.',
    );
  }
  return object;
}

export async function safeFetch(
  url,
  options = {},
  maximum = limits.mediaObjectBytes,
) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    throw new BackupError('A backup provider could not be reached.');
  }
  if (!response.ok)
    throw new BackupError(
      `A backup provider rejected a request (${response.status}). No provider diagnostics were logged.`,
    );
  const declared = Number(response.headers.get('content-length'));
  if (declared > maximum) {
    await response.body?.cancel();
    throw new BackupError('A provider response exceeded the backup limit.');
  }
  return response;
}

export async function limitedBytes(response, maximum) {
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maximum)
        throw new BackupError('A backup download exceeded its limit.');
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof BackupError) throw error;
    throw new BackupError('A backup download was interrupted.');
  }
  return Buffer.concat(chunks);
}
