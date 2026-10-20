#!/usr/bin/env node
try {
  const configuredUrl = process.env.JOURNAL_APP_URL;
  const url = new URL(configuredUrl ?? '');
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  )
    throw new Error();
  const origin = url.origin;
  const token = process.env.JOURNAL_OPERATIONS_TOKEN;
  if (!token || token.length < 32) throw new Error();
  const response = await fetch(`${origin}/api/operations/run`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'error',
    signal: AbortSignal.timeout(310000),
  });
  // Never echo a provider response, URL token, account or mail queue row.
  if (!response.ok) throw new Error();
  const result = await response.json();
  if (result.status !== 'ok') throw new Error();
  console.log(
    result.skipped
      ? 'Daily operations already completed; no duplicate work.'
      : 'Daily email retry and database/storage checks completed.',
  );
} catch {
  console.error(
    'Daily operations need attention. Check the private workflow, Vercel configuration and Supabase status; do not paste credentials into logs or issues.',
  );
  process.exitCode = 1;
}
