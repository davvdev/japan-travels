#!/usr/bin/env node
import {
  EncryptionSetupError,
  setupBackupEncryption,
} from './lib/backup-encryption.mjs';

process.umask(0o077);
try {
  const result = await setupBackupEncryption();
  console.log(
    `Private recovery key ${result.reusedIdentity ? 'reused' : 'created'}: ${result.identityPath}`,
  );
  console.log(`Public encryption recipient: ${result.recipientPath}`);
  console.log(
    'Encryption and decryption verified using a random, non-website probe.',
  );
  console.log(
    'Keep a separate private copy of recovery-key.txt in your password manager or encrypted personal storage.',
  );
  console.log(
    'Never put the recovery key in GitHub/Vercel secrets, upload it beside the backups, or paste it in chat.',
  );
  console.log(
    'Only the public recipient belongs in backup automation. Backups are not scheduled yet.',
  );
} catch (error) {
  console.error(
    error instanceof EncryptionSetupError
      ? error.message
      : 'Encryption setup could not finish. No recovery key was displayed.',
  );
  process.exitCode = 1;
}
