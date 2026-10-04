#!/usr/bin/env node
import { createHash, X509Certificate } from 'node:crypto';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  BackupError,
  command,
  limitedBytes,
} from './lib/hosted-backup-tools.mjs';

process.umask(0o077);
try {
  if (process.platform !== 'linux' || process.arch !== 'x64')
    throw new BackupError('This backup runner requires Linux amd64.');
  const directory = resolve('.local-tools/age-v1.3.2');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = resolve(directory, 'age-v1.3.2-linux-amd64.tar.gz');
  let archive;
  try {
    archive = await readFile(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // This download is public and sends no authorization headers. Provider
    // requests carrying credentials continue to reject all redirects.
    const response = await fetch(
      'https://github.com/FiloSottile/age/releases/download/v1.3.2/age-v1.3.2-linux-amd64.tar.gz',
      { signal: AbortSignal.timeout(30000) },
    );
    if (
      !response.ok ||
      new URL(response.url).protocol !== 'https:' ||
      !['github.com', 'release-assets.githubusercontent.com'].includes(
        new URL(response.url).hostname,
      )
    )
      throw new BackupError('Official encryption-tool download failed.');
    archive = await limitedBytes(response, 25000000);
  }
  if (
    createHash('sha256').update(archive).digest('hex') !==
    'cbe24006683f8eb669266162894b9a522a1af52f2665fbc63a4bb032ed26ac10'
  )
    throw new BackupError(
      'Encryption-tool checksum does not match the pinned official release.',
    );
  try {
    await writeFile(path, archive, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  await command(
    'tar',
    ['-xzf', path, '-C', directory, 'age/age', 'age/age-keygen'],
    { maxBytes: 100 },
  );
  await chmod(resolve(directory, 'age/age'), 0o700);
  await chmod(resolve(directory, 'age/age-keygen'), 0o700);
  if (
    (
      await command(resolve(directory, 'age/age'), ['--version'], {
        maxBytes: 100,
      })
    )
      .toString()
      .trim() !== 'v1.3.2'
  )
    throw new BackupError('Unexpected encryption-tool version.');
  // Check the public CA carried in the configuration separately from secrets.
  if (process.env.DAVID_ABROAD_BACKUP_CONFIG) {
    const config = JSON.parse(process.env.DAVID_ABROAD_BACKUP_CONFIG);
    const ca = new X509Certificate(config.certificate);
    if (!ca.ca || Date.parse(ca.validTo) < Date.now())
      throw new BackupError('Supabase CA certificate is invalid.');
  }
  console.log(
    'Verified age v1.3.2 installed locally. No secrets or recovery key were displayed.',
  );
} catch (error) {
  console.error(
    error instanceof BackupError
      ? error.message
      : 'Backup-tool installation failed without displaying credentials.',
  );
  process.exitCode = 1;
}
