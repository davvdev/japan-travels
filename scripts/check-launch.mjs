#!/usr/bin/env node
import { loadEnvFile } from 'node:process';

const args = process.argv.slice(2);
const local = args.includes('--local');
const envIndex = args.indexOf('--env');
const envFile =
  envIndex >= 0 ? args[envIndex + 1] : local ? '.env.local' : undefined;
if (envIndex >= 0 && !envFile)
  throw new Error('Pass an environment filename after --env.');
if (envFile) loadEnvFile(envFile);
const failures = [];
const emailDisabled =
  process.env.EMAIL_TRANSPORT?.trim().toLowerCase() === 'disabled';
function requireValue(name, minimum = 1) {
  if ((process.env[name]?.trim().length ?? 0) < minimum)
    failures.push(`${name} is missing or too short.`);
}
for (const key of [
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'ADMIN_EMAIL',
])
  requireValue(key);
// Local unsubscribe tokens already use the local service key if unset.
if (
  (!local && !emailDisabled) ||
  process.env.UNSUBSCRIBE_SIGNING_SECRET?.trim()
) {
  requireValue('UNSUBSCRIBE_SIGNING_SECRET', 32);
}
for (const name of ['NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_SUPABASE_URL']) {
  try {
    const url = new URL(process.env[name]);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password)
      failures.push(`${name} must not contain credentials.`);
    if (local && !loopback)
      failures.push(`${name} must be loopback for the local check.`);
    if (!local && (loopback || url.protocol !== 'https:'))
      failures.push(`${name} must be a non-local HTTPS URL before hosting.`);
  } catch {
    failures.push(`${name} is not a valid URL.`);
  }
}
if (!local) {
  if (!emailDisabled) {
    if (!['resend', 'smtp'].includes(process.env.EMAIL_TRANSPORT))
      failures.push(
        'Hosted notification emails must use EMAIL_TRANSPORT=resend, smtp, or disabled.',
      );
    if (process.env.EMAIL_TRANSPORT === 'smtp') {
      requireValue('SMTP_USER');
      requireValue('SMTP_PASSWORD');
      if (!['465', '587'].includes(process.env.SMTP_PORT?.trim() || '587'))
        failures.push('SMTP_PORT must be 465 or 587.');
    } else {
      requireValue('RESEND_API_KEY');
    }
    requireValue('EMAIL_FROM');
    if (
      process.env.EMAIL_FROM?.includes('.local') ||
      process.env.EMAIL_FROM?.includes('example.')
    )
      failures.push('EMAIL_FROM must use your verified sender domain.');
  }
  if (process.env.ADMIN_EMAIL?.includes('example.'))
    failures.push('Replace the local test administrator address.');
}
if (failures.length) {
  for (const failure of failures) console.error(`FAIL: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `${local ? 'Local' : 'Hosted'} environment checks passed. No secrets were printed.`,
  );
  if (emailDisabled)
    console.log('Publication email delivery is deliberately disabled.');
  if (!local)
    console.log(
      'This checks configuration only. Complete the hosted launch checklist and privacy/restore tests before inviting people.',
    );
}
