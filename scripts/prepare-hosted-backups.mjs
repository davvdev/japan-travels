#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { access, readFile, writeFile } from 'node:fs/promises';
import {
  BackupError,
  projectRef,
  validateConfig,
} from './lib/hosted-backup-tools.mjs';

process.umask(0o077);
try {
  const root = '.local-tools/backups';
  const output = `${root}/hosted-config.json`;
  try {
    await access(output);
    throw new BackupError(
      'Hosted backup configuration already exists and will not be overwritten.',
    );
  } catch (error) {
    if (error instanceof BackupError) throw error;
    if (error.code !== 'ENOENT') throw error;
  }
  const connection = new URL(
    (await readFile('supabase/.temp/pooler-url', 'utf8')).trim(),
  );
  const config = validateConfig({
    version: 1,
    projectRef,
    supabaseUrl: `https://${projectRef}.supabase.co`,
    databaseHost: connection.hostname,
    databaseUser: connection.username,
    databasePassword: (
      await readFile(`${root}/database-password.txt`, 'utf8')
    ).trim(),
    storageKey: (
      await readFile(`${root}/production-storage-key.txt`, 'utf8')
    ).trim(),
    recipient: (
      await readFile(`${root}/recovery-recipient.txt`, 'utf8')
    ).trim(),
    certificate: await readFile(`${root}/supabase-root.crt`, 'utf8'),
    indexKey: randomBytes(32).toString('hex'),
    drive: JSON.parse(
      await readFile(`${root}/google-drive-authorization.json`, 'utf8'),
    ),
  });
  await writeFile(output, JSON.stringify(config), { flag: 'wx', mode: 0o600 });
  console.log(
    'Hosted backup configuration saved privately. It contains the public recipient only, never the private recovery key.',
  );
} catch (error) {
  console.error(
    error instanceof BackupError
      ? error.message
      : 'Private backup configuration could not be prepared. No credentials were displayed.',
  );
  process.exitCode = 1;
}
