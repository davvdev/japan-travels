#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';

process.umask(0o077);
try {
  await mkdir('.local-tools', { recursive: true, mode: 0o700 });
  const path = '.local-tools/operations-token.txt';
  try {
    const file = await lstat(path);
    if (!file.isFile() || (file.mode & 0o777) !== 0o600) throw new Error();
    const token = (await readFile(path, 'utf8')).trim();
    if (!/^[a-f0-9]{64}$/.test(token)) throw new Error();
    console.log(
      'Existing owner-only operations token verified; not overwritten.',
    );
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await writeFile(path, randomBytes(32).toString('hex'), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log(
      'Operations token saved privately in .local-tools/operations-token.txt. Token contents were not displayed.',
    );
  }
} catch {
  console.error(
    'Operations token setup failed. No credentials were displayed.',
  );
  process.exitCode = 1;
}
