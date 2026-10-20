import { createHash } from 'node:crypto';
import {
  BackupError,
  backupMarkerKey,
  limits,
  limitedBytes,
  safeFetch,
  sha256,
  validDriveId,
} from './hosted-backup-tools.mjs';

const api = 'https://www.googleapis.com/drive/v3';
export const marker = 'encrypted-v1';

export class BackupDrive {
  constructor(config) {
    this.config = config;
    this.markerKey = backupMarkerKey(config);
  }
  async connect() {
    const saved = this.config.drive;
    const response = await safeFetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: saved.clientId,
        client_secret: saved.clientSecret,
        refresh_token: saved.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    const tokens = await response.json();
    if (!tokens.access_token || tokens.scope !== saved.scope)
      throw new BackupError(
        'Drive permission is not the expected narrow scope.',
      );
    this.token = tokens.access_token;
    const account = await this.json(
      'about?fields=user(emailAddress),storageQuota(limit,usage)',
    );
    if (
      account.user?.emailAddress?.toLowerCase() !==
      saved.expectedEmail.toLowerCase()
    )
      throw new BackupError('Backup Drive owner does not match configuration.');
    this.freeBytes = account.storageQuota?.limit
      ? Number(account.storageQuota.limit) - Number(account.storageQuota.usage)
      : Infinity;
    const folder = await this.json(
      `files/${saved.folderId}?fields=mimeType,trashed,ownedByMe,appProperties,permissions(type,role)`,
    );
    if (
      folder.trashed ||
      !folder.ownedByMe ||
      folder.mimeType !== 'application/vnd.google-apps.folder' ||
      folder.appProperties?.[this.markerKey] !== 'root-v1' ||
      folder.permissions?.length !== 1 ||
      folder.permissions[0].type !== 'user' ||
      folder.permissions[0].role !== 'owner'
    )
      throw new BackupError(
        'The backup folder is missing or is not owner-only.',
      );
    return this;
  }
  headers(extra = {}) {
    return { Authorization: `Bearer ${this.token}`, ...extra };
  }
  async json(path, options = {}) {
    const response = await safeFetch(
      `${api}/${path}`,
      { ...options, headers: this.headers(options.headers) },
      16 * 1024 * 1024,
    );
    if (response.status === 204) return null;
    try {
      return JSON.parse(
        (await limitedBytes(response, 16 * 1024 * 1024)).toString(),
      );
    } catch (error) {
      if (error instanceof BackupError) throw error;
      throw new BackupError('Drive returned invalid backup metadata.');
    }
  }
  async files() {
    const files = [];
    let page;
    do {
      const params = new URLSearchParams({
        q: `'${this.config.drive.folderId}' in parents`,
        pageSize: '1000',
        fields:
          'files(id,name,size,createdTime,trashed,appProperties,md5Checksum),nextPageToken',
      });
      if (page) params.set('pageToken', page);
      const result = await this.json(`files?${params}`);
      if (!Array.isArray(result.files))
        throw new BackupError('Backup folder contents could not be listed.');
      files.push(...result.files);
      page = result.nextPageToken;
      if (files.length > 30000)
        throw new BackupError('Backup folder metadata limit exceeded.');
    } while (page);
    return files.filter(
      (file) => file.appProperties?.[this.markerKey] === marker,
    );
  }
  async upload(bytes, name, properties) {
    if (
      !bytes.subarray(0, 22).toString().startsWith('age-encryption.org/v1\n') ||
      !/^[a-zA-Z0-9.-]+\.age$/.test(name)
    )
      throw new BackupError('Only encrypted backup files may be uploaded.');
    if (this.freeBytes - bytes.length < limits.reserveBytes)
      throw new BackupError(
        'Drive storage reserve reached. No paid storage was enabled.',
      );
    const checksum = sha256(bytes);
    const start = await safeFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,md5Checksum,appProperties',
      {
        method: 'POST',
        headers: this.headers({
          'Content-Type': 'application/json',
          'X-Upload-Content-Type': 'application/octet-stream',
          'X-Upload-Content-Length': String(bytes.length),
        }),
        body: JSON.stringify({
          name,
          parents: [this.config.drive.folderId],
          mimeType: 'application/octet-stream',
          appProperties: {
            ...properties,
            [this.markerKey]: marker,
            cipherSha256: checksum,
            cipherMd5: createHash('md5').update(bytes).digest('hex'),
          },
        }),
      },
    );
    const session = new URL(start.headers.get('location') ?? '');
    if (
      session.origin !== 'https://www.googleapis.com' ||
      session.pathname !== '/upload/drive/v3/files' ||
      session.searchParams.get('uploadType') !== 'resumable'
    )
      throw new BackupError('Drive returned an unsafe upload endpoint.');
    const result = await safeFetch(
      session.toString(),
      {
        method: 'PUT',
        headers: this.headers({
          'Content-Type': 'application/octet-stream',
          'Content-Length': String(bytes.length),
        }),
        body: bytes,
      },
      1024 * 1024,
    );
    const file = await result.json();
    if (
      !validDriveId(file.id) ||
      Number(file.size) !== bytes.length ||
      file.md5Checksum !== createHash('md5').update(bytes).digest('hex')
    )
      throw new BackupError(
        'Uploaded ciphertext failed integrity verification.',
      );
    this.freeBytes -= bytes.length;
    return { id: file.id, bytes: bytes.length, cipherSha256: checksum };
  }
  async download(id, maximum = limits.snapshotBytes) {
    if (!validDriveId(id))
      throw new BackupError('Invalid recovery file identifier.');
    return limitedBytes(
      await safeFetch(
        `${api}/files/${id}?alt=media`,
        { headers: this.headers() },
        maximum,
      ),
      maximum,
    );
  }
  async referenced(file, now) {
    if (
      !validDriveId(file.id) ||
      file.appProperties?.[this.markerKey] !== marker ||
      file.appProperties.kind !== 'media'
    )
      throw new BackupError('Only owned backup media metadata can be updated.');
    await this.json(`files/${file.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appProperties: { ...file.appProperties, lastReferencedAt: now },
      }),
    });
  }
  async trash(file) {
    if (
      !validDriveId(file.id) ||
      file.appProperties?.[this.markerKey] !== marker ||
      !['database', 'manifest', 'media'].includes(file.appProperties.kind)
    )
      throw new BackupError(
        'Only resolved app-owned backup files can be retired.',
      );
    await this.json(`files/${file.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    });
  }
}

export function retirementPlan(
  files,
  now = Date.now(),
  markerKey = 'journalBackup',
) {
  const active = files.filter(
    (file) => !file.trashed && file.appProperties?.[markerKey] === marker,
  );
  const manifests = active
    .filter((file) => file.appProperties.kind === 'manifest')
    .sort((a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime));
  const keep = manifests.filter(
    (file, index) =>
      index < 7 || Date.parse(file.createdTime) >= now - 30 * 86400000,
  );
  if (!keep.length) return [];
  const retired = manifests.filter((file) => !keep.includes(file));
  const runs = new Set(retired.map((file) => file.appProperties.run));
  const oldest = Math.min(...keep.map((file) => Date.parse(file.createdTime)));
  return active.filter(
    (file) =>
      retired.includes(file) ||
      (file.appProperties.kind === 'database' &&
        (runs.has(file.appProperties.run) ||
          (!manifests.some(
            (item) => item.appProperties.run === file.appProperties.run,
          ) &&
            Date.parse(file.createdTime) < now - 45 * 86400000))) ||
      (file.appProperties.kind === 'media' &&
        Date.parse(file.appProperties.lastReferencedAt) < oldest &&
        Date.parse(file.appProperties.lastReferencedAt) < now - 45 * 86400000),
  );
}
