import { createServer, request as createRequest } from 'node:http';
import { unlink } from 'node:fs/promises';
import { connect } from 'node:net';

const MAX_REQUEST_BYTES = 32 * 1024 * 1024;

async function readRequestBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;

    if (size > MAX_REQUEST_BYTES) {
      throw new Error('Podman API request exceeded the local proxy limit.');
    }

    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function bindPublishedPortsToLoopback(url, body) {
  if (!/\/containers\/create(?:\?|$)/.test(url) || body.length === 0) {
    return body;
  }

  const payload = JSON.parse(body.toString('utf8'));
  const hostConfig =
    payload.HostConfig ?? payload.hostConfig ?? payload.host_config;
  const portBindings =
    hostConfig?.PortBindings ??
    hostConfig?.portBindings ??
    hostConfig?.port_bindings;
  const podmanPortMappings = payload.portmappings ?? payload.port_mappings;

  if (
    (!portBindings || typeof portBindings !== 'object') &&
    !Array.isArray(podmanPortMappings)
  ) {
    console.error(
      `[local-supabase] Container create request had no published ports: ${url}`,
    );
    return body;
  }

  let securedPorts = 0;

  if (portBindings && typeof portBindings === 'object') {
    for (const bindings of Object.values(portBindings)) {
      if (!Array.isArray(bindings)) {
        continue;
      }

      for (const binding of bindings) {
        if (binding && typeof binding === 'object') {
          binding.HostIp = '127.0.0.1';
          binding.HostIP = '127.0.0.1';
          securedPorts += 1;
        }
      }
    }
  }

  if (Array.isArray(podmanPortMappings)) {
    for (const mapping of podmanPortMappings) {
      if (mapping && typeof mapping === 'object') {
        mapping.host_ip = '127.0.0.1';
        securedPorts += 1;
      }
    }
  }

  console.error(
    `[local-supabase] Secured ${securedPorts} published port${securedPorts === 1 ? '' : 's'} on a container create request.`,
  );

  return Buffer.from(JSON.stringify(payload));
}

export async function startPodmanLoopbackProxy({
  listenSocket,
  upstreamSocket,
}) {
  await unlink(listenSocket).catch((error) => {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  });

  const upgradedSockets = new Set();
  const openSockets = new Set();
  const upstreamRequests = new Set();
  const upstreamResponses = new Set();
  const server = createServer(async (incoming, outgoing) => {
    try {
      const originalBody = await readRequestBody(incoming);
      const body = bindPublishedPortsToLoopback(
        incoming.url ?? '/',
        originalBody,
      );
      const headers = { ...incoming.headers };

      delete headers.connection;
      delete headers['transfer-encoding'];
      headers.host = 'podman';
      headers['content-length'] = String(body.length);

      const upstream = createRequest(
        {
          socketPath: upstreamSocket,
          path: incoming.url,
          method: incoming.method,
          headers,
        },
        (response) => {
          upstreamResponses.add(response);
          response.once('close', () => upstreamResponses.delete(response));
          outgoing.writeHead(
            response.statusCode ?? 502,
            response.statusMessage,
            response.headers,
          );
          response.pipe(outgoing);
        },
      );

      upstreamRequests.add(upstream);
      upstream.once('close', () => upstreamRequests.delete(upstream));

      upstream.on('error', (error) => {
        if (!outgoing.headersSent) {
          outgoing.writeHead(502, { 'content-type': 'application/json' });
        }

        outgoing.end(JSON.stringify({ message: error.message }));
      });

      upstream.end(body);
    } catch (error) {
      outgoing.writeHead(400, { 'content-type': 'application/json' });
      outgoing.end(
        JSON.stringify({
          message: error instanceof Error ? error.message : 'Proxy error',
        }),
      );
    }
  });

  server.on('connection', (socket) => {
    openSockets.add(socket);
    socket.once('close', () => openSockets.delete(socket));
  });

  server.on('upgrade', (incoming, socket, head) => {
    const upstream = connect(upstreamSocket);
    upgradedSockets.add(socket);
    upgradedSockets.add(upstream);

    socket.once('close', () => upgradedSockets.delete(socket));
    upstream.once('close', () => upgradedSockets.delete(upstream));

    upstream.once('connect', () => {
      const requestLine = `${incoming.method} ${incoming.url} HTTP/${incoming.httpVersion}\r\n`;
      const headers = [];

      for (let index = 0; index < incoming.rawHeaders.length; index += 2) {
        const name = incoming.rawHeaders[index];
        const value = incoming.rawHeaders[index + 1];
        headers.push(`${name}: ${value}`);
      }

      upstream.write(`${requestLine}${headers.join('\r\n')}\r\n\r\n`);

      if (head.length > 0) {
        upstream.write(head);
      }

      socket.pipe(upstream);
      upstream.pipe(socket);
    });

    upstream.once('error', () => socket.destroy());
    socket.once('error', () => upstream.destroy());
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(listenSocket, () => {
      server.off('error', reject);
      resolve();
    });
  });

  return async () => {
    const closed = new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    server.closeAllConnections();
    openSockets.forEach((socket) => socket.destroy());
    upgradedSockets.forEach((socket) => socket.destroy());
    upstreamRequests.forEach((request) => request.destroy());
    upstreamResponses.forEach((response) => response.destroy());
    await closed;
    await unlink(listenSocket).catch((error) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });
  };
}
