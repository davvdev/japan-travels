import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { test } from 'node:test';

import { privateCommand, setupBackupEncryption } from './backup-encryption.mjs';

const syntheticIdentity = '# synthetic test key\nAGE-SECRET-KEY-1SYNTHETIC\n';
const syntheticRecipient = `age1${'q'.repeat(58)}`;

async function fixture(t) {
  const directory = await mkdtemp(
    join(tmpdir(), 'david-abroad-encryption-test-'),
  );
  t.after(() => rm(directory, { recursive: true, force: true }));
  let generated = 0;
  let probe;
  const run = async (executable, args, input) => {
    if (args[0] === '--version') return Buffer.from('v1.3.2\n');
    if (basename(executable) === 'age-keygen') {
      if (args[0] === '-y') return Buffer.from(`${syntheticRecipient}\n`);
      generated += 1;
      return Buffer.from(syntheticIdentity);
    }
    if (args[0] === '--encrypt') {
      probe = Buffer.from(input);
      return Buffer.from('synthetic-encrypted-probe');
    }
    assert.equal(args[0], '--decrypt');
    return Buffer.from(probe);
  };
  return { directory, run, generated: () => generated };
}

test('key setup writes owner-only files and only exposes file paths', async (t) => {
  const options = await fixture(t);
  const result = await setupBackupEncryption(options);
  assert.equal(result.reusedIdentity, false);
  assert.equal(await readFile(result.identityPath, 'utf8'), syntheticIdentity);
  assert.equal(
    await readFile(result.recipientPath, 'utf8'),
    `${syntheticRecipient}\n`,
  );
  assert.equal((await stat(result.identityPath)).mode & 0o777, 0o600);
  assert.equal((await stat(result.recipientPath)).mode & 0o777, 0o600);
  assert.equal(JSON.stringify(result).includes('AGE-SECRET-KEY'), false);
});

test('existing recovery identity is reused rather than replaced', async (t) => {
  const options = await fixture(t);
  await setupBackupEncryption(options);
  const result = await setupBackupEncryption(options);
  assert.equal(result.reusedIdentity, true);
  assert.equal(options.generated(), 1);
});

test('a mismatched recipient is never silently overwritten', async (t) => {
  const options = await fixture(t);
  const result = await setupBackupEncryption(options);
  await writeFile(result.recipientPath, 'different-recipient\n');
  await assert.rejects(setupBackupEncryption(options), /does not match/);
  assert.equal(
    await readFile(result.recipientPath, 'utf8'),
    'different-recipient\n',
  );
});

test('setup rejects an unsafe identity file or unverified tool version', async (t) => {
  const options = await fixture(t);
  await writeFile(
    join(options.directory, 'recovery-key.txt'),
    syntheticIdentity,
    { mode: 0o644 },
  );
  await assert.rejects(setupBackupEncryption(options), /owner-only/);
  await assert.rejects(
    setupBackupEncryption({
      ...options,
      run: async () => Buffer.from('v0.0.0'),
    }),
    /verified age/,
  );
});

test('a failed recovery probe does not report encryption ready', async (t) => {
  const options = await fixture(t);
  await assert.rejects(
    setupBackupEncryption({
      ...options,
      run: (executable, args, input) =>
        args[0] === '--decrypt'
          ? Buffer.from('wrong probe')
          : options.run(executable, args, input),
    }),
    /Recovery verification failed/,
  );
});

test('subprocess failures discard potentially sensitive diagnostics', async () => {
  await assert.rejects(
    privateCommand(process.execPath, [
      '-e',
      'process.stderr.write("sensitive-identity"); process.exit(1)',
    ]),
    (error) => {
      assert.equal(error.message.includes('sensitive-identity'), false);
      return /encryption check failed/.test(error.message);
    },
  );
});
