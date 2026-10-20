import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { installLocalMapStyle } from './map-fixture';

test('pending invites can be resent with public signup disabled; scanners cannot consume links', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(90000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Invitation fixtures must remain local.');
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const owner = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: process.env.ADMIN_EMAIL ?? 'admin@example.test',
  });
  expect(owner.error).toBeNull();
  await installLocalMapStyle(page.context());
  await page.goto(
    `/auth/confirm?type=magiclink&token_hash=${owner.data.properties!.hashed_token}`,
  );
  await page.getByRole('button', { name: 'Continue to Life in Japan' }).click();
  await expect(page).toHaveURL('/');
  const email = `invitation-link-${Date.now()}@example.test`;
  let userId: string | undefined;
  const visitorContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
  });
  await installLocalMapStyle(visitorContext);
  try {
    await page.goto('/admin/invitations');
    await page.getByLabel('Email address').fill(email);
    await page
      .getByRole('button', { name: 'Send invitation', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText('Invitation sent.');
    const profile = await admin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .single();
    expect(profile.error).toBeNull();
    const accountId = String(profile.data!.id);
    userId = accountId;
    expect(
      (await admin.auth.admin.getUserById(accountId)).data.user
        ?.email_confirmed_at,
    ).toBeFalsy();

    const inbox = async () => {
      const response = await request.get(
        'http://127.0.0.1:54324/api/v1/messages',
      );
      const data = (await response.json()) as {
        messages: Array<{ ID: string; To: Array<{ Address: string }> }>;
      };
      return data.messages.filter((m) =>
        m.To.some((to) => to.Address === email),
      );
    };
    const firstIds = new Set((await inbox()).map((m) => m.ID));
    await page
      .getByRole('row')
      .filter({ hasText: email })
      .getByRole('button', { name: 'Send link', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText(
      'A fresh sign-in link was sent.',
    );
    let freshId: string | undefined;
    await expect
      .poll(async () => {
        freshId = (await inbox()).find((m) => !firstIds.has(m.ID))?.ID;
        return Boolean(freshId);
      })
      .toBe(true);
    const response = await request.get(
      `http://127.0.0.1:54324/api/v1/message/${freshId}`,
    );
    const message = (await response.json()) as { HTML: string };
    const link = message.HTML.match(/href="([^"]+)"/)![1].replaceAll(
      '&amp;',
      '&',
    );
    const baseURL = new URL(page.url()).origin;
    const scanner = await request.get(link);
    expect(scanner.status()).toBe(200);
    expect(scanner.headers()['cache-control']).toContain('no-store');
    expect((await request.head(link)).status()).toBe(200);
    expect(
      (await admin.auth.admin.getUserById(accountId)).data.user
        ?.email_confirmed_at,
    ).toBeFalsy();

    const visitor = await visitorContext.newPage();
    await visitor.goto(link);
    await visitor.reload();
    expect(
      (await admin.auth.admin.getUserById(accountId)).data.user
        ?.email_confirmed_at,
    ).toBeFalsy();
    await visitor
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(visitor).toHaveURL(`${baseURL}/`);
    expect(
      (await admin.auth.admin.getUserById(accountId)).data.user
        ?.email_confirmed_at,
    ).toBeTruthy();
    expect(
      (
        await admin
          .from('subscriptions')
          .select('enabled')
          .eq('user_id', userId)
          .single()
      ).data?.enabled,
    ).toBe(false);
    const reusedContext = await browser.newContext({ baseURL });
    try {
      const reused = await reusedContext.newPage();
      await reused.goto(link);
      await reused
        .getByRole('button', { name: 'Continue to Life in Japan' })
        .click();
      await expect(reused).toHaveURL(/\/login\?error=expired-link$/);
    } finally {
      await reusedContext.close();
    }

    // No account-creation setting was relaxed to make the resend work.
    const publicAuth = createClient(
      url,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    const signup = await publicAuth.auth.signUp({
      email: `uninvited-${Date.now()}@example.test`,
      password: 'Never-a-real-account-123!',
    });
    expect(signup.error?.code).toBe('signup_disabled');
  } finally {
    await visitorContext.close();
    if (userId)
      expect((await admin.auth.admin.deleteUser(userId)).error).toBeNull();
    expect(
      (await admin.from('invitations').delete().eq('email', email)).error,
    ).toBeNull();
  }
});
