#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';

import { startPodmanLoopbackProxy } from './lib/podman-loopback-proxy.mjs';

const projectId = 'japan-travels';
const networkId = 'japan-travels-local';
const runtimeDirectory = process.env.XDG_RUNTIME_DIR ?? tmpdir();
const upstreamSocket = join(runtimeDirectory, 'podman', 'podman.sock');
const proxySocket = join(runtimeDirectory, `${projectId}-podman.sock`);
const supabaseCli = resolve('node_modules/supabase/dist/supabase.js');

function run(command, arguments_, options = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, arguments_, {
      cwd: process.cwd(),
      env: process.env,
      stdio: options.capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
      ...options,
    });
    let output = '';

    if (options.capture) {
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk) => {
        output += chunk;
      });
    }

    child.once('error', rejectPromise);
    child.once('exit', (code, signal) => {
      if (signal) {
        rejectPromise(new Error(`${command} was terminated by ${signal}.`));
        return;
      }

      resolvePromise({ code: code ?? 1, output });
    });
  });
}

async function ensureNetwork() {
  const inspection = await run('podman', ['network', 'inspect', networkId], {
    capture: true,
  });

  if (inspection.code === 0) {
    return;
  }

  const creation = await run('podman', ['network', 'create', networkId]);

  if (creation.code !== 0) {
    throw new Error(`Could not create Podman network ${networkId}.`);
  }
}

async function assertLoopbackBindings() {
  const result = await run(
    'podman',
    ['ps', '--format', '{{.Names}}|{{.Ports}}'],
    { capture: true },
  );

  if (result.code !== 0) {
    throw new Error('Could not inspect local Supabase port bindings.');
  }

  const unsafe = result.output
    .split('\n')
    .filter((line) => {
      const [name] = line.split('|');
      return name.startsWith('supabase_') && name.endsWith(projectId);
    })
    .flatMap((line) => line.split('|').slice(1))
    .flatMap((ports) => ports.split(', '))
    .filter((mapping) => mapping.includes('->'))
    .filter((mapping) => !mapping.startsWith('127.0.0.1:'));

  if (unsafe.length > 0) {
    throw new Error(`Refusing unsafe Supabase bindings: ${unsafe.join(', ')}`);
  }
}

async function main() {
  const [command = 'status', ...arguments_] = process.argv.slice(2);

  await access(upstreamSocket).catch(() => {
    throw new Error(
      'Podman socket is not running. Start it with: systemctl --user start podman.socket',
    );
  });

  if (command === 'start') {
    await ensureNetwork();
  }

  const closeProxy = await startPodmanLoopbackProxy({
    listenSocket: proxySocket,
    upstreamSocket,
  });

  try {
    const supabaseArguments = [supabaseCli, command, ...arguments_];

    if (
      (command === 'start' || command === 'test' || command === 'db') &&
      !arguments_.includes('--network-id')
    ) {
      supabaseArguments.push('--network-id', networkId);
    }

    const result = await run(process.execPath, supabaseArguments, {
      env: {
        ...process.env,
        DOCKER_HOST: `unix://${proxySocket}`,
        CONTAINER_HOST: `unix://${proxySocket}`,
      },
    });

    if (result.code !== 0) {
      process.exitCode = result.code;
      return;
    }

    if (command === 'start') {
      try {
        await assertLoopbackBindings();
      } catch (error) {
        console.error('Stopping the stack because port verification failed.');
        await run(process.execPath, [supabaseCli, 'stop'], {
          env: {
            ...process.env,
            DOCKER_HOST: `unix://${proxySocket}`,
            CONTAINER_HOST: `unix://${proxySocket}`,
          },
        });
        throw error;
      }

      console.log('Verified: all published Supabase ports are loopback-only.');
    }
  } finally {
    await closeProxy();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
