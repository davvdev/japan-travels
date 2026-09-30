'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import { emailAddressSchema, invitationIdSchema } from '@/lib/auth/schemas';
import { consumeRequestLimit } from '@/lib/operations/rate-limit';
import { logOperationalEvent } from '@/lib/operations/log';
import {
  createAdminSupabaseClient,
  createStatelessAuthClient,
} from '@/lib/supabase/admin';
import { getAppUrl } from '@/lib/supabase/config';

function invitationsRedirect(result: string): never {
  if (result.endsWith('failed'))
    logOperationalEvent('invitation_failed', {
      scope: 'invitation',
      code: result,
    });
  revalidatePath('/admin/invitations');
  redirect(`/admin/invitations?result=${result}`);
}

export async function inviteVisitor(formData: FormData) {
  const administrator = await requireAdmin();
  const emailResult = emailAddressSchema.safeParse(formData.get('email'));

  if (!emailResult.success) {
    invitationsRedirect('invalid-email');
  }

  const email = emailResult.data;
  if (!(await consumeRequestLimit('invitation', administrator.id))) {
    invitationsRedirect('limited');
  }
  const admin = createAdminSupabaseClient();
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id, role, access_status')
    .eq('email', email)
    .maybeSingle();

  if (existingProfile?.role === 'admin') {
    invitationsRedirect('already-admin');
  }

  const now = new Date().toISOString();

  const { error: invitationUpsertError } = await admin
    .from('invitations')
    .upsert(
      {
        email,
        auth_user_id: existingProfile?.id ?? null,
        invited_by: administrator.id,
        status: 'pending',
        accepted_at: null,
        revoked_at: null,
      },
      { onConflict: 'email' },
    );

  if (invitationUpsertError) {
    invitationsRedirect('send-failed');
  }

  let authUserId = existingProfile?.id;

  if (existingProfile) {
    const auth = createStatelessAuthClient();
    const { error: linkError } = await auth.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });

    if (linkError) {
      invitationsRedirect('send-failed');
    }

    const { error: profileError } = await admin
      .from('profiles')
      .update({ access_status: 'active', role: 'visitor' })
      .eq('id', existingProfile.id);

    if (profileError) {
      invitationsRedirect('send-failed');
    }
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${getAppUrl()}/auth/confirm`,
    });

    if (error || !data.user) {
      invitationsRedirect('send-failed');
    }

    authUserId = data.user.id;
  }

  const { data: invitation, error: invitationReadError } = await admin
    .from('invitations')
    .select('send_count')
    .eq('email', email)
    .single();

  if (invitationReadError) {
    invitationsRedirect('send-failed');
  }

  const { error: invitationUpdateError } = await admin
    .from('invitations')
    .update({
      auth_user_id: authUserId,
      send_count: (invitation?.send_count ?? 0) + 1,
      sent_at: now,
    })
    .eq('email', email);

  if (invitationUpdateError) {
    invitationsRedirect('send-failed');
  }

  invitationsRedirect('invited');
}

export async function resendInvitation(formData: FormData) {
  const administrator = await requireAdmin();
  if (!(await consumeRequestLimit('invitation', administrator.id))) {
    invitationsRedirect('limited');
  }
  const idResult = invitationIdSchema.safeParse(formData.get('invitationId'));

  if (!idResult.success) {
    invitationsRedirect('invalid-invitation');
  }

  const admin = createAdminSupabaseClient();
  const { data: invitation } = await admin
    .from('invitations')
    .select('id, email, status, auth_user_id, send_count')
    .eq('id', idResult.data)
    .maybeSingle();

  if (!invitation || invitation.status === 'revoked') {
    invitationsRedirect('not-active');
  }

  const auth = createStatelessAuthClient();
  const { error } = await auth.auth.signInWithOtp({
    email: invitation.email,
    options: { shouldCreateUser: false },
  });

  if (error) {
    invitationsRedirect('send-failed');
  }

  if (invitation.auth_user_id) {
    const { error: profileError } = await admin
      .from('profiles')
      .update({ access_status: 'active', role: 'visitor' })
      .eq('id', invitation.auth_user_id);

    if (profileError) {
      invitationsRedirect('send-failed');
    }
  }

  const { error: invitationUpdateError } = await admin
    .from('invitations')
    .update({
      send_count: invitation.send_count + 1,
      sent_at: new Date().toISOString(),
    })
    .eq('id', invitation.id);

  if (invitationUpdateError) {
    invitationsRedirect('send-failed');
  }

  invitationsRedirect('resent');
}

export async function revokeInvitation(formData: FormData) {
  const administrator = await requireAdmin();
  const idResult = invitationIdSchema.safeParse(formData.get('invitationId'));

  if (!idResult.success) {
    invitationsRedirect('invalid-invitation');
  }

  const admin = createAdminSupabaseClient();
  const { data: invitation } = await admin
    .from('invitations')
    .select('id, auth_user_id')
    .eq('id', idResult.data)
    .maybeSingle();

  if (!invitation || invitation.auth_user_id === administrator.id) {
    invitationsRedirect('not-revocable');
  }

  if (invitation.auth_user_id) {
    const { error: profileError } = await admin
      .from('profiles')
      .update({ access_status: 'revoked' })
      .eq('id', invitation.auth_user_id);

    if (profileError) {
      invitationsRedirect('revoke-failed');
    }
  }

  const { error: invitationUpdateError } = await admin
    .from('invitations')
    .update({
      revoked_at: new Date().toISOString(),
      status: 'revoked',
    })
    .eq('id', invitation.id);

  if (invitationUpdateError) {
    invitationsRedirect('revoke-failed');
  }

  invitationsRedirect('revoked');
}
