import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BackupDrive, marker, retirementPlan } from './backup-drive.mjs';
import {
  command,
  backupMarkerKey,
  mediaVersion,
  mediaReference,
  projectRef,
  validateConfig,
  validateObject,
} from './hosted-backup-tools.mjs';

const config = {
  version: 1,
  projectRef,
  supabaseUrl: `https://${projectRef}.supabase.co`,
  databaseHost: 'aws-1-ca-central-1.pooler.supabase.com',
  databaseUser: `postgres.${projectRef}`,
  databasePassword: 'synthetic-password',
  storageKey: `sb_secret_${'synthetic'.repeat(4)}`,
  recipient: `age1${'q'.repeat(58)}`,
  indexKey: 'ab'.repeat(32),
  certificate:
    '-----BEGIN CERTIFICATE-----\nsynthetic\n-----END CERTIFICATE-----',
  drive: {
    connectionStatus: 'connected',
    scope: 'https://www.googleapis.com/auth/drive.file',
    folderId: 'synthetic_folder',
    refreshToken: 'synthetic-refresh',
    clientId: 'synthetic-client',
    clientSecret: 'synthetic-secret',
    expectedEmail: 'owner@example.test',
  },
};
test('photo manifests preserve plaintext size separately from ciphertext size', () => {
  const photo = { bucket: 'media-display', path: 'synthetic.png', bytes: 68 };
  const reference = mediaReference(photo, 'synthetic-version', {
    id: 'synthetic-id',
    bytes: 268,
    cipherSha256: 'synthetic-hash',
  });
  assert.equal(reference.bytes, 68);
  assert.equal(reference.cipherBytes, 268);
  assert.equal(reference.id, 'synthetic-id');
});
test('hosted configuration locks the production project and excludes private recovery identities', () => {
  assert.equal(validateConfig(config), config);
  for (const changed of [
    { supabaseUrl: 'https://other.test' },
    { databaseHost: 'attacker.test' },
    { databaseUser: 'other' },
    { identity: 'secret' },
    { storageKey: '' },
    { storageKey: 'sb_secret_prefix' },
    { recipient: 'AGE-SECRET-KEY-1SYNTHETIC' },
    { drive: { ...config.drive, markerKey: "invalid'key" } },
    {
      drive: {
        ...config.drive,
        scope: 'https://www.googleapis.com/auth/drive',
      },
    },
  ])
    assert.throws(() => validateConfig({ ...config, ...changed }), /unsafe/);
});
test('configured metadata keys preserve existing backup selection and retention', async () => {
  const markerKey = 'previousJournalKey';
  const existingConfig = {
    ...config,
    drive: { ...config.drive, markerKey },
  };
  assert.equal(backupMarkerKey(validateConfig(existingConfig)), markerKey);
  const files = Array.from({ length: 8 }, (_, index) => ({
    id: `manifest${index}`,
    createdTime: new Date(
      Date.parse('2026-10-03T00:00:00Z') - (40 + index) * 86400000,
    ).toISOString(),
    appProperties: {
      [markerKey]: marker,
      kind: 'manifest',
      run: `run${index}`,
    },
  }));
  const drive = new BackupDrive(existingConfig);
  drive.json = async () => ({
    files: [
      ...files,
      { id: 'unrelated', appProperties: { journalBackup: marker } },
    ],
  });
  assert.deepEqual(await drive.files(), files);
  assert.deepEqual(
    retirementPlan(files, Date.parse('2026-10-03T00:00:00Z'), markerKey).map(
      (file) => file.id,
    ),
    ['manifest7'],
  );
});
test('media versions are opaque keyed fingerprints and change when an object changes', () => {
  const object = {
    bucket: 'media-display',
    path: 'synthetic/photo.webp',
    bytes: 100,
    updatedAt: '2026-10-03T00:00:00Z',
    etag: 'synthetic',
  };
  assert.equal(validateObject(object), object);
  const version = mediaVersion(object, config.indexKey);
  assert.match(version, /^[a-f0-9]{64}$/);
  assert.notEqual(
    version,
    mediaVersion(
      { ...object, updatedAt: '2026-10-04T00:00:00Z' },
      config.indexKey,
    ),
  );
  assert.notEqual(version, mediaVersion(object, 'cd'.repeat(32)));
  for (const changed of [
    { bucket: 'other' },
    { path: '../private' },
    { bytes: 99 * 1024 * 1024 },
    { updatedAt: 'not a date' },
  ])
    assert.throws(
      () => validateObject({ ...object, ...changed }),
      /unsafe|limit/,
    );
});
test('Drive refuses plaintext uploads and unrelated file retirement before provider calls', async () => {
  const drive = new BackupDrive(config);
  await assert.rejects(
    drive.upload(Buffer.from('private plaintext'), 'snapshot.age', {}),
    /Only encrypted/,
  );
  await assert.rejects(
    drive.trash({ id: 'unrelated', appProperties: { kind: 'media' } }),
    /Only resolved/,
  );
});
test('retention preserves the newest seven recovery points and only retires marked files', () => {
  const now = Date.parse('2026-10-03T00:00:00Z');
  const files = Array.from({ length: 9 }, (_, index) => ({
    id: `manifest${index}`,
    createdTime: new Date(now - (40 + index) * 86400000).toISOString(),
    appProperties: {
      journalBackup: marker,
      kind: 'manifest',
      run: `run${index}`,
    },
  }));
  files.push({
    id: 'db8',
    createdTime: files[8].createdTime,
    appProperties: { journalBackup: marker, kind: 'database', run: 'run8' },
  });
  files.push({
    id: 'unrelated',
    createdTime: files[8].createdTime,
    appProperties: { kind: 'media' },
  });
  assert.deepEqual(
    retirementPlan(files, now)
      .map((file) => file.id)
      .sort(),
    ['db8', 'manifest7', 'manifest8'],
  );
  assert.deepEqual(
    retirementPlan(
      [
        {
          id: 'orphan',
          createdTime: files[8].createdTime,
          appProperties: { journalBackup: marker, kind: 'database' },
        },
      ],
      now,
    ),
    [],
  );
});
test('retention keeps media referenced by a retained snapshot', () => {
  const now = Date.parse('2026-10-03T00:00:00Z');
  const base = {
    id: 'manifest',
    createdTime: '2026-08-01T00:00:00Z',
    appProperties: {
      journalBackup: marker,
      kind: 'manifest',
      run: 'synthetic',
    },
  };
  const media = (id, date) => ({
    id,
    appProperties: {
      journalBackup: marker,
      kind: 'media',
      lastReferencedAt: date,
    },
  });
  assert.deepEqual(
    retirementPlan(
      [
        base,
        media('keep', '2026-08-01T00:00:00Z'),
        media('retire', '2026-07-30T00:00:00Z'),
      ],
      now,
    ).map((file) => file.id),
    ['retire'],
  );
});
test('private subprocess errors and oversized output never echo diagnostics', async () => {
  await assert.rejects(
    command(process.execPath, [
      '-e',
      'process.stderr.write("synthetic-private-row");process.exit(1)',
    ]),
    (error) => !error.message.includes('synthetic-private-row'),
  );
  await assert.rejects(
    command(process.execPath, ['-e', 'process.stdout.write("a".repeat(100))'], {
      maxBytes: 10,
    }),
    /limit/,
  );
});
