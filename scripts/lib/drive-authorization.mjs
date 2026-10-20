import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const driveFileScope = 'https://www.googleapis.com/auth/drive.file';
const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const driveEndpoint = 'https://www.googleapis.com/drive/v3';

export class DriveSetupError extends Error {}

export function validateDesktopClient(config) {
  const client = config?.installed;
  if (
    !client ||
    typeof client.client_id !== 'string' ||
    !/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(client.client_id) ||
    typeof client.client_secret !== 'string' ||
    !client.client_secret ||
    ![
      'https://accounts.google.com/o/oauth2/auth',
      'https://accounts.google.com/o/oauth2/v2/auth',
    ].includes(client.auth_uri) ||
    client.token_uri !== tokenEndpoint
  ) {
    throw new DriveSetupError(
      'Use the original JSON downloaded for a Google Desktop app OAuth client.',
    );
  }
  return {
    clientId: client.client_id,
    clientSecret: client.client_secret,
  };
}

export async function readDesktopClient(file) {
  let config;
  try {
    config = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    throw new DriveSetupError(
      'The downloaded Google client JSON could not be read.',
    );
  }
  return validateDesktopClient(config);
}

export function authorizationUrl({
  clientId,
  redirectUri,
  state,
  verifier,
  email,
}) {
  const redirect = new URL(redirectUri);
  if (redirect.protocol !== 'http:' || redirect.hostname !== '127.0.0.1') {
    throw new DriveSetupError(
      'Drive setup requires a local loopback callback.',
    );
  }
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: driveFileScope,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'false',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    state,
    login_hint: email,
  }).toString();
  return url.toString();
}

export function validOAuthState(received, expected) {
  if (typeof received !== 'string' || received.length > 128) return false;
  const left = Buffer.from(received);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function validateTokens(tokens) {
  const scopes =
    typeof tokens?.scope === 'string' ? tokens.scope.trim().split(/\s+/) : [];
  if (scopes.length !== 1 || scopes[0] !== driveFileScope) {
    throw new DriveSetupError(
      'Google did not grant only the requested drive.file permission.',
    );
  }
  if (
    typeof tokens.access_token !== 'string' ||
    !tokens.access_token ||
    typeof tokens.refresh_token !== 'string' ||
    !tokens.refresh_token ||
    typeof tokens.token_type !== 'string' ||
    tokens.token_type.toLowerCase() !== 'bearer'
  ) {
    throw new DriveSetupError(
      'Google did not provide offline Drive access. Authorize again with consent.',
    );
  }
  return tokens;
}

export async function exchangeAuthorizationCode(
  { clientId, clientSecret, code, verifier, redirectUri },
  fetcher = fetch,
) {
  let response;
  try {
    response = await fetcher(tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(30_000),
      redirect: 'error',
    });
  } catch {
    throw new DriveSetupError(
      'Could not contact Google for authorization. No credentials were logged.',
    );
  }
  if (!response.ok) {
    throw new DriveSetupError(
      'Google rejected the authorization exchange. Start setup again.',
    );
  }
  let tokens;
  try {
    tokens = await response.json();
  } catch {
    throw new DriveSetupError(
      'Google returned an invalid authorization response.',
    );
  }
  return validateTokens(tokens);
}

async function driveRequest(accessToken, path, options = {}, fetcher = fetch) {
  let response;
  try {
    response = await fetcher(`${driveEndpoint}/${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(30_000),
      redirect: 'error',
    });
  } catch {
    throw new DriveSetupError(
      'Google Drive could not be reached. Start setup again.',
    );
  }
  if (!response.ok) {
    throw new DriveSetupError(
      'Drive access failed. Check that the Drive API is enabled and permission was granted.',
    );
  }
  try {
    return await response.json();
  } catch {
    throw new DriveSetupError('Google Drive returned an invalid response.');
  }
}

export async function prepareBackupFolder(
  accessToken,
  expectedEmail,
  fetcher = fetch,
  markerKey = 'journalBackup',
) {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(markerKey)) {
    throw new DriveSetupError('The backup metadata key is invalid.');
  }
  const account = await driveRequest(
    accessToken,
    'about?fields=user(emailAddress),storageQuota(limit,usage)',
    {},
    fetcher,
  );
  if (
    account.user?.emailAddress?.toLowerCase() !== expectedEmail.toLowerCase()
  ) {
    throw new DriveSetupError(
      'The wrong Google account was selected. Use the intended projects Gmail.',
    );
  }
  const query = new URLSearchParams({
    q: `trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='${markerKey}' and value='root-v1' }`,
    fields: 'files(id),nextPageToken',
    pageSize: '2',
  });
  const existing = await driveRequest(
    accessToken,
    `files?${query}`,
    {},
    fetcher,
  );
  if (
    !Array.isArray(existing.files) ||
    existing.files.length > 1 ||
    existing.nextPageToken
  ) {
    throw new DriveSetupError(
      'Backup folder selection is ambiguous. No existing files were changed.',
    );
  }
  let folderId = existing.files[0]?.id;
  if (!folderId) {
    const folder = await driveRequest(
      accessToken,
      'files?fields=id',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Life in Japan Backups',
          mimeType: 'application/vnd.google-apps.folder',
          appProperties: { [markerKey]: 'root-v1' },
        }),
      },
      fetcher,
    );
    folderId = folder.id;
  }
  if (typeof folderId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(folderId)) {
    throw new DriveSetupError(
      'Google Drive did not return a valid backup folder.',
    );
  }
  return { folderId };
}
