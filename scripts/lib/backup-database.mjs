import { spawn } from 'node:child_process';
import {
  BackupError,
  command,
  databaseInvocation,
  limits,
  validateObject,
} from './hosted-backup-tools.mjs';

export const schemas = ['public', 'auth', 'storage', 'supabase_migrations'];
export const countSql = `select coalesce(jsonb_object_agg(name, count), '{}'::jsonb) from (
  select table_schema || '.' || table_name as name,
  (xpath('/row/count/text()', query_to_xml(format('select count(*) from %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint as count
  from information_schema.tables where table_schema in ('public','auth','storage','supabase_migrations') and table_type='BASE TABLE'
) counts`;
const snapshotSql = `begin isolation level repeatable read read only;
select pg_export_snapshot();
select jsonb_build_object('counts',(${countSql}), 'postgresVersion',current_setting('server_version_num'),
 'objects',coalesce((select jsonb_agg(jsonb_build_object('bucket',bucket_id,'path',name,'updatedAt',updated_at,'bytes',coalesce((metadata->>'size')::bigint,0),'contentType',coalesce(metadata->>'mimetype','application/octet-stream'),'etag',coalesce(metadata->>'eTag','')) order by bucket_id,name) from storage.objects where bucket_id in ('media-originals','media-display')),'[]'::jsonb));
`;

async function snapshot(config, certificatePath) {
  const invocation = databaseInvocation(
    config,
    'psql',
    ['-X', '--no-password', '-qAt', '--set=ON_ERROR_STOP=1'],
    certificatePath,
  );
  const child = spawn(invocation.executable, invocation.args, {
    env: { ...process.env, ...invocation.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: 240000,
  });
  child.stderr.resume();
  child.stdin.on('error', () => {});
  let output = '';
  let snapshotId;
  const closed = new Promise((resolve) => child.once('close', resolve));
  const ready = new Promise((resolveReady, rejectReady) => {
    child.once('error', () =>
      rejectReady(
        new BackupError('The read-only backup snapshot could not start.'),
      ),
    );
    child.once('close', () =>
      rejectReady(
        new BackupError('The read-only backup snapshot ended unexpectedly.'),
      ),
    );
    child.stdout.on('data', (bytes) => {
      output += bytes.toString();
      if (output.length > 16 * 1024 * 1024) {
        child.kill();
        return;
      }
      let end;
      while ((end = output.indexOf('\n')) >= 0) {
        const line = output.slice(0, end);
        output = output.slice(end + 1);
        if (!snapshotId) {
          if (/^[A-Fa-f0-9]+-[A-Fa-f0-9]+-\d+$/.test(line)) snapshotId = line;
          else {
            child.kill();
            rejectReady(
              new BackupError('Invalid read-only snapshot identifier.'),
            );
          }
        } else {
          try {
            const metadata = JSON.parse(line);
            if (
              !Array.isArray(metadata.objects) ||
              metadata.objects.length > limits.objects
            )
              throw new Error();
            metadata.objects.forEach(validateObject);
            resolveReady({ metadata, snapshotId });
          } catch {
            child.kill();
            rejectReady(
              new BackupError(
                'Snapshot metadata is invalid or exceeds limits.',
              ),
            );
          }
        }
      }
    });
  });
  child.stdin.write(snapshotSql);
  try {
    return {
      ...(await ready),
      close: async () => {
        child.stdin.end('rollback;\n\\q\n');
        await closed;
      },
    };
  } catch (error) {
    child.kill();
    throw error;
  }
}

export async function exportDatabase(config, certificatePath) {
  const view = await snapshot(config, certificatePath);
  try {
    const args = [
      '--no-password',
      '--format=custom',
      '--compress=gzip:6',
      '--no-owner',
      '--no-publications',
      '--no-subscriptions',
      '--lock-wait-timeout=15000',
      ...schemas.flatMap((schema) => ['--schema', schema]),
      '--schema',
      'extensions',
      '--exclude-extension',
      'pg_graphql',
      '--exclude-extension',
      'pg_stat_statements',
      '--exclude-extension',
      'supabase_vault',
      '--exclude-extension',
      'pg_net',
      '--snapshot',
      view.snapshotId,
    ];
    const invocation = databaseInvocation(
      config,
      'pg_dump',
      args,
      certificatePath,
    );
    const bytes = await command(invocation.executable, invocation.args, {
      env: invocation.env,
    });
    if (bytes.subarray(0, 5).toString() !== 'PGDMP')
      throw new BackupError('Database export is not a valid custom archive.');
    return { bytes, metadata: view.metadata };
  } finally {
    await view.close();
  }
}
