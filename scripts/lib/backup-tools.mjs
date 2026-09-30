import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { loadEnvFile } from 'node:process';
import { createClient } from '@supabase/supabase-js';

export const databaseContainer = 'supabase_db_japan-travels';

export function localStorageClient() {
  try {
    loadEnvFile('.env.local');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('This tool only operates on the local Supabase stack.');
  }
  if (!process.env.SUPABASE_SECRET_KEY)
    throw new Error('Local storage configuration is missing.');
  return createClient(url, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function checksum(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function databaseCommand(args, { input, output } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'podman',
      ['exec', ...(input ? ['-i'] : []), databaseContainer, ...args],
      {
        stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      },
    );
    const chunks = [];
    // Errors can contain row data; never print raw database stderr.
    child.stderr.resume();
    child.once('error', () =>
      reject(new Error('Could not access the local database container.')),
    );
    if (input) {
      input.pipe(child.stdin);
      input.on('error', reject);
      child.stdin.on('error', () => {});
    }
    if (output) {
      child.stdout.pipe(output);
      output.on('error', reject);
    } else child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.once('close', (code) => {
      if (code !== 0)
        reject(new Error(`Local database command failed (${args[0]}).`));
      else if (output) {
        if (output.writableFinished) resolve('');
        else output.once('finish', () => resolve(''));
      } else resolve(Buffer.concat(chunks).toString('utf8'));
    });
  });
}

export async function databaseCounts(
  database = 'postgres',
  databaseUser = 'postgres',
) {
  const sql = `select coalesce(jsonb_object_agg(name, count), '{}'::jsonb) from (
    select table_schema || '.' || table_name as name,
    (xpath('/row/count/text()', query_to_xml(format('select count(*) from %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint as count
    from information_schema.tables
    where table_schema in ('public', 'auth', 'storage') and table_type = 'BASE TABLE'
  ) counts;`;
  return JSON.parse(
    await databaseCommand([
      'psql',
      '-U',
      databaseUser,
      '-d',
      database,
      '-At',
      '-c',
      sql,
    ]),
  );
}

export async function storageFiles(client, bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.storage.from(bucket).list(prefix, {
      limit: 1000,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw new Error('Could not list private media for export.');
    for (const object of data) {
      const path = prefix ? `${prefix}/${object.name}` : object.name;
      if (object.id)
        files.push({
          path,
          contentType: object.metadata?.mimetype ?? 'application/octet-stream',
        });
      else files.push(...(await storageFiles(client, bucket, path)));
    }
    if (data.length < 1000) return files;
  }
}
