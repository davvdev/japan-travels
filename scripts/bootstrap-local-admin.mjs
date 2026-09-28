#!/usr/bin/env node

import { loadEnvFile } from 'node:process';

import { createClient } from '@supabase/supabase-js';

try {
  loadEnvFile('.env.local');
} catch (error) {
  if (
    !(error instanceof Error) ||
    !('code' in error) ||
    error.code !== 'ENOENT'
  ) {
    throw error;
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

if (!url || !secretKey || !adminEmail) {
  throw new Error(
    'NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, and ADMIN_EMAIL are required.',
  );
}

const supabase = createClient(url, secretKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});

const { data: usersData, error: usersError } =
  await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });

if (usersError) {
  throw usersError;
}

let user = usersData.users.find(
  (candidate) => candidate.email?.toLowerCase() === adminEmail,
);
let inviteSent = false;

if (!user) {
  const { data, error } = await supabase.auth.admin.inviteUserByEmail(
    adminEmail,
    { redirectTo: 'http://localhost:3000/auth/confirm' },
  );

  if (error || !data.user) {
    throw error ?? new Error('Supabase did not return the invited admin user.');
  }

  user = data.user;
  inviteSent = true;
}

const { error: profileError } = await supabase
  .from('profiles')
  .update({ access_status: 'active', role: 'admin' })
  .eq('id', user.id);

if (profileError) {
  throw profileError;
}

const { data: existingInvitation } = await supabase
  .from('invitations')
  .select('send_count')
  .eq('email', adminEmail)
  .maybeSingle();

const { error: invitationError } = await supabase.from('invitations').upsert(
  {
    email: adminEmail,
    auth_user_id: user.id,
    invited_by: user.id,
    status: user.email_confirmed_at ? 'accepted' : 'pending',
    sent_at: inviteSent ? new Date().toISOString() : undefined,
    send_count: (existingInvitation?.send_count ?? 0) + (inviteSent ? 1 : 0),
  },
  { onConflict: 'email' },
);

if (invitationError) {
  throw invitationError;
}

console.log(`Local administrator ready: ${adminEmail}`);
console.log(
  inviteSent
    ? 'Open http://127.0.0.1:54324 to accept the invitation.'
    : 'The administrator already exists; request a sign-in link at /login.',
);
