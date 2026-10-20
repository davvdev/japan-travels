#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  authorizationUrl,
  DriveSetupError,
  driveFileScope,
  exchangeAuthorizationCode,
  prepareBackupFolder,
  readDesktopClient,
  validOAuthState,
} from './lib/drive-authorization.mjs';

// No .env loading: this owner setup does not use website or SMTP credentials.
process.umask(0o077);

function reply(response, status, message) {
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(message);
}

export async function connectDrive({ clientFile, email, timeoutMs = 600_000 }) {
  const client = await readDesktopClient(clientFile);
  const directory = resolve('.local-tools/backups');
  const output = resolve(directory, 'google-drive-authorization.json');
  try {
    await access(output);
    throw new DriveSetupError(
      'Saved Drive credentials already exist. They will not be overwritten.',
    );
  } catch (error) {
    if (error instanceof DriveSetupError) throw error;
    if (error.code !== 'ENOENT') {
      throw new DriveSetupError(
        'Could not check the private authorization file.',
      );
    }
  }
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  let redirectUri;
  let processing = false;
  let expiry;
  let complete;
  let fail;
  const finished = new Promise((resolveSetup, rejectSetup) => {
    complete = resolveSetup;
    fail = rejectSetup;
  });
  const server = createServer(async (request, response) => {
    let url;
    try {
      url = new URL(request.url || '/', redirectUri);
    } catch {
      reply(response, 400, 'Invalid request.');
      return;
    }
    if (
      request.method !== 'GET' ||
      url.pathname !== '/' ||
      url.origin !== redirectUri ||
      request.headers.host !== new URL(redirectUri).host
    ) {
      reply(response, 404, 'Not found.');
      return;
    }
    if (!validOAuthState(url.searchParams.get('state'), state)) {
      reply(
        response,
        400,
        'This authorization request is not valid. Use the original setup link.',
      );
      return;
    }
    if (processing) {
      reply(response, 409, 'Authorization is already being processed.');
      return;
    }
    processing = true;
    clearTimeout(expiry);
    try {
      const code = url.searchParams.get('code');
      if (url.searchParams.has('error') || !code) {
        throw new DriveSetupError(
          'Google authorization was not granted. No backup access was enabled.',
        );
      }
      const tokens = await exchangeAuthorizationCode({
        ...client,
        code,
        verifier,
        redirectUri,
      });
      // Save offline access before any Drive operations, so a temporary API
      // failure does not lose the one-time authorization result. Never log it.
      const credentials = {
        version: 1,
        clientId: client.clientId,
        clientSecret: client.clientSecret,
        refreshToken: tokens.refresh_token,
        scope: driveFileScope,
        expectedEmail: email,
        connectionStatus: 'authorization-saved',
        folderId: null,
        markerKey: 'journalBackup',
      };
      await writeFile(output, JSON.stringify(credentials, null, 2), {
        flag: 'wx',
        mode: 0o600,
      });
      const { folderId } = await prepareBackupFolder(
        tokens.access_token,
        email,
      );
      credentials.folderId = folderId;
      credentials.connectionStatus = 'connected';
      await writeFile(output, JSON.stringify(credentials, null, 2), {
        mode: 0o600,
      });
      reply(
        response,
        200,
        'Google Drive connected for Life in Japan Backups. You can close this tab. Credentials were saved privately. Backups are not scheduled yet.',
      );
      complete({ output, folderId });
    } catch (error) {
      reply(
        response,
        400,
        'Drive setup could not finish. Return to the project assistant for the next step. No credentials were displayed.',
      );
      fail(error);
    } finally {
      server.close();
    }
  });
  server.requestTimeout = 120_000;
  server.headersTimeout = 10_000;
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  redirectUri = `http://127.0.0.1:${server.address().port}`;
  const link = authorizationUrl({
    ...client,
    redirectUri,
    state,
    verifier,
    email,
  });
  console.log(
    'Open this Google authorization link in a browser on this computer:',
  );
  console.log(link);
  console.log(
    'Only approve the backup app’s own Drive-file permission. This link expires in ten minutes.',
  );
  expiry = setTimeout(() => {
    server.close();
    fail(
      new DriveSetupError(
        'The authorization session expired. Start setup again for a new link.',
      ),
    );
  }, timeoutMs);
  try {
    return await finished;
  } finally {
    clearTimeout(expiry);
    server.close();
  }
}

async function main() {
  const clientIndex = process.argv.indexOf('--client');
  const emailIndex = process.argv.indexOf('--email');
  const clientFile = clientIndex >= 0 ? process.argv[clientIndex + 1] : null;
  const email = emailIndex >= 0 ? process.argv[emailIndex + 1] : null;
  if (!clientFile || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DriveSetupError(
      'Usage: npm run backup:connect-drive -- --client /path/to/downloaded.json --email projects@gmail.com',
    );
  }
  const { output, folderId } = await connectDrive({ clientFile, email });
  console.log(`Drive connection saved privately: ${output}`);
  console.log(
    `Private backup folder: https://drive.google.com/drive/folders/${folderId}`,
  );
  console.log(
    'No website data was uploaded. Encryption and scheduled backups still need setup.',
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(
      error instanceof DriveSetupError
        ? error.message
        : 'Drive setup failed. No credentials were printed. Check the private setup and try again.',
    );
    process.exitCode = 1;
  });
}
