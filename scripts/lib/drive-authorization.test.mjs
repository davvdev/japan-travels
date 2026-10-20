import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import {
  authorizationUrl,
  driveFileScope,
  exchangeAuthorizationCode,
  prepareBackupFolder,
  validateDesktopClient,
  validateTokens,
  validOAuthState,
} from './drive-authorization.mjs';

const client = {
  installed: {
    client_id: '123456-synthetic.apps.googleusercontent.com',
    client_secret: 'synthetic-client-secret',
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
  },
};

test('only original Google Desktop client configuration is accepted', () => {
  assert.equal(
    validateDesktopClient(client).clientId,
    client.installed.client_id,
  );
  assert.throws(
    () => validateDesktopClient({ web: client.installed }),
    /Desktop/,
  );
  assert.throws(
    () =>
      validateDesktopClient({
        installed: {
          ...client.installed,
          token_uri: 'https://other.test/token',
        },
      }),
    /Desktop/,
  );
  assert.throws(() => validateDesktopClient(null), /Desktop/);
});

test('authorization uses one narrow scope, offline access, state and PKCE without secrets', () => {
  const verifier = 'a'.repeat(64);
  const url = new URL(
    authorizationUrl({
      clientId: client.installed.client_id,
      redirectUri: 'http://127.0.0.1:12345',
      state: 'synthetic-state',
      verifier,
      email: 'projects@example.test',
    }),
  );
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('scope'), driveFileScope);
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.equal(url.searchParams.get('include_granted_scopes'), 'false');
  assert.equal(url.searchParams.get('prompt'), 'consent');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(
    url.searchParams.get('code_challenge'),
    createHash('sha256').update(verifier).digest('base64url'),
  );
  assert.equal(url.searchParams.get('state'), 'synthetic-state');
  assert.equal(url.searchParams.has('client_secret'), false);
  assert.equal(url.searchParams.has('code_verifier'), false);
  assert.throws(
    () =>
      authorizationUrl({
        clientId: client.installed.client_id,
        redirectUri: 'https://other.test',
      }),
    /loopback/,
  );
});

test('callback state must match exactly and rejects missing or oversized values', () => {
  assert.equal(validOAuthState('state', 'state'), true);
  assert.equal(validOAuthState('statz', 'state'), false);
  assert.equal(validOAuthState('longer', 'state'), false);
  assert.equal(validOAuthState(null, 'state'), false);
  assert.equal(validOAuthState('a'.repeat(1000), 'state'), false);
});

test('tokens must grant only drive.file and include durable offline credentials', () => {
  const tokens = {
    scope: driveFileScope,
    access_token: 'synthetic',
    refresh_token: 'synthetic-refresh',
    token_type: 'Bearer',
  };
  assert.equal(validateTokens(tokens), tokens);
  assert.throws(
    () =>
      validateTokens({
        ...tokens,
        scope: `${driveFileScope} https://www.googleapis.com/auth/drive`,
      }),
    /only/,
  );
  assert.throws(
    () => validateTokens({ ...tokens, refresh_token: '' }),
    /offline/,
  );
  assert.throws(() => validateTokens({ ...tokens, scope: '' }), /only/);
  assert.throws(() => validateTokens(null), /only/);
  assert.throws(
    () => validateTokens({ ...tokens, token_type: 123 }),
    /offline/,
  );
});

test('code exchange only posts secrets to Google and redacts provider/network errors', async () => {
  const options = {
    ...validateDesktopClient(client),
    code: 'synthetic-code',
    verifier: 'synthetic-verifier',
    redirectUri: 'http://127.0.0.1:12345',
  };
  const tokens = await exchangeAuthorizationCode(
    options,
    async (url, request) => {
      assert.equal(url, 'https://oauth2.googleapis.com/token');
      assert.equal(request.redirect, 'error');
      assert.equal(request.body.get('code_verifier'), options.verifier);
      assert.equal(request.body.get('client_secret'), options.clientSecret);
      return Response.json({
        scope: driveFileScope,
        access_token: 'synthetic',
        refresh_token: 'synthetic-refresh',
        token_type: 'Bearer',
      });
    },
  );
  assert.equal(tokens.refresh_token, 'synthetic-refresh');
  await assert.rejects(
    exchangeAuthorizationCode(options, async () =>
      Response.json({ secret: 'must-not-log' }, { status: 400 }),
    ),
    /Google rejected/,
  );
  await assert.rejects(
    exchangeAuthorizationCode(options, async () => {
      throw new Error('must-not-log');
    }),
    /Could not contact Google/,
  );
});

test('folder setup checks the intended account before any writes', async () => {
  let calls = 0;
  await assert.rejects(
    prepareBackupFolder('synthetic', 'owner@example.test', async () => {
      calls += 1;
      return Response.json({ user: { emailAddress: 'other@example.test' } });
    }),
    /wrong Google account/,
  );
  assert.equal(calls, 1);
});

test('folder setup creates only its own private root, without sharing or uploading data', async () => {
  const calls = [];
  const result = await prepareBackupFolder(
    'synthetic',
    'owner@example.test',
    async (url, request) => {
      calls.push(url);
      assert.equal(request.headers.Authorization, 'Bearer synthetic');
      if (url.includes('/about?'))
        return Response.json({ user: { emailAddress: 'owner@example.test' } });
      if (request.method !== 'POST') {
        assert.match(new URL(url).searchParams.get('q'), /appProperties/);
        return Response.json({ files: [] });
      }
      const body = JSON.parse(request.body);
      assert.equal(body.name, 'Life in Japan Backups');
      assert.equal(body.mimeType, 'application/vnd.google-apps.folder');
      assert.deepEqual(body.appProperties, { journalBackup: 'root-v1' });
      assert.equal(body.permissions, undefined);
      return Response.json({ id: 'synthetic_folder' });
    },
  );
  assert.equal(result.folderId, 'synthetic_folder');
  assert.equal(calls.length, 3);
});

test('existing app-marked folders are reused; ambiguous roots are rejected', async () => {
  const fetcher = (files) => async (url, request) => {
    assert.notEqual(request.method, 'POST');
    return Response.json(
      url.includes('/about?')
        ? { user: { emailAddress: 'owner@example.test' } }
        : { files },
    );
  };
  assert.deepEqual(
    await prepareBackupFolder(
      'synthetic',
      'owner@example.test',
      fetcher([{ id: 'existing' }]),
    ),
    { folderId: 'existing' },
  );
  await assert.rejects(
    prepareBackupFolder(
      'synthetic',
      'owner@example.test',
      fetcher([{ id: 'first' }, { id: 'second' }]),
    ),
    /ambiguous/,
  );
});

test('an existing connection can use its configured metadata key without creating a new folder', async () => {
  const markerKey = 'previousJournalKey';
  const result = await prepareBackupFolder(
    'synthetic',
    'owner@example.test',
    async (url, request) => {
      assert.notEqual(request.method, 'POST');
      if (url.includes('/about?'))
        return Response.json({ user: { emailAddress: 'owner@example.test' } });
      assert.ok(
        new URL(url).searchParams.get('q').includes(`key='${markerKey}'`),
      );
      return Response.json({ files: [{ id: 'existing' }] });
    },
    markerKey,
  );
  assert.equal(result.folderId, 'existing');
});
