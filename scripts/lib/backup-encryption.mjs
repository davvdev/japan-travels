import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export class EncryptionSetupError extends Error {}

export function privateCommand(executable, args, input) {
  return new Promise((resolveCommand, rejectCommand) => {
    const child = spawn(executable, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 30_000,
    });
    const chunks = [];
    let size = 0;
    // Never echo subprocess output: it can include a recovery identity.
    child.stderr.resume();
    child.stdout.on('data', (chunk) => {
      size += chunk.length;
      if (size > 16_384) child.kill();
      else chunks.push(chunk);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.once('error', () =>
      rejectCommand(
        new EncryptionSetupError('The encryption tool could not run.'),
      ),
    );
    child.once('close', (code) => {
      if (code !== 0 || size > 16_384) {
        rejectCommand(
          new EncryptionSetupError(
            'The encryption check failed. No key was displayed.',
          ),
        );
      } else resolveCommand(Buffer.concat(chunks));
    });
  });
}

async function existingPrivateFile(path) {
  let file;
  try {
    file = await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw new EncryptionSetupError(
      'The private recovery file could not be checked.',
    );
  }
  if (!file.isFile() || (file.mode & 0o777) !== 0o600) {
    throw new EncryptionSetupError(
      'The recovery file must be a regular, owner-only file.',
    );
  }
  return true;
}

export async function setupBackupEncryption({
  directory = resolve('.local-tools/backups'),
  executableDirectory = resolve('.local-tools/age-v1.3.2/age'),
  run = privateCommand,
} = {}) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const folder = await lstat(directory);
  if (!folder.isDirectory() || (folder.mode & 0o777) !== 0o700) {
    throw new EncryptionSetupError(
      'The recovery directory must be owner-only.',
    );
  }
  const age = join(executableDirectory, 'age');
  const keygen = join(executableDirectory, 'age-keygen');
  if ((await run(age, ['--version'])).toString().trim() !== 'v1.3.2') {
    throw new EncryptionSetupError(
      'Use the verified age v1.3.2 encryption tool.',
    );
  }
  const identityPath = join(directory, 'recovery-key.txt');
  const recipientPath = join(directory, 'recovery-recipient.txt');
  const existingIdentity = await existingPrivateFile(identityPath);
  if (!existingIdentity) {
    // Capture the generated identity privately, never in terminal output.
    const identity = await run(keygen, []);
    if (!/^AGE-SECRET-KEY-1[0-9A-Z]+$/m.test(identity.toString())) {
      throw new EncryptionSetupError(
        'The encryption tool did not generate a valid recovery identity.',
      );
    }
    await writeFile(identityPath, identity, { flag: 'wx', mode: 0o600 });
    identity.fill(0);
  }
  const recipientBytes = await run(keygen, ['-y', identityPath]);
  const recipient = recipientBytes.toString().trim();
  if (!/^age1[023456789acdefghjklmnpqrstuvwxyz]{58}$/.test(recipient)) {
    throw new EncryptionSetupError('The recovery recipient is not valid.');
  }
  if (await existingPrivateFile(recipientPath)) {
    if ((await readFile(recipientPath, 'utf8')).trim() !== recipient) {
      throw new EncryptionSetupError(
        'The existing recovery recipient does not match the identity. No files were overwritten.',
      );
    }
  } else {
    await writeFile(recipientPath, `${recipient}\n`, {
      flag: 'wx',
      mode: 0o600,
    });
  }
  // No website data is involved. This verifies the real encryption/decryption
  // pair without storing a plaintext probe or uploading the private identity.
  const probe = randomBytes(32);
  const encrypted = await run(age, ['--encrypt', '-r', recipient], probe);
  const decrypted = await run(
    age,
    ['--decrypt', '-i', identityPath],
    encrypted,
  );
  if (!decrypted.equals(probe)) {
    throw new EncryptionSetupError(
      'Recovery verification failed. Backups must not be enabled.',
    );
  }
  return { identityPath, recipientPath, reusedIdentity: existingIdentity };
}
