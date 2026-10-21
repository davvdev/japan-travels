import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installLocalMapStyle } from './map-fixture';

test('invited accounts can choose a password without losing email-link access; revoked accounts cannot sign in', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Password checks require local Supabase.');
  }
  await installLocalMapStyle(context);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `password-check-${testInfo.project.name}-${Date.now()}@example.test`;
  const password = `aB7!${crypto.randomUUID().slice(0, 2)}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  expect(error).toBeNull();
  const id = data.user!.id;
  const signInByLink = async () => {
    const { data: link, error } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });
    expect(error).toBeNull();
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
  };
  const passwordLogin = async (value: string) => {
    await page.goto('/login');
    await page.locator('.password-login summary').click();
    await page.locator('#password-email').fill(email);
    await page.locator('#password-login').fill(value);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  };
  try {
    await signInByLink();
    await page.goto('/settings');
    await page.locator('.settings-password summary').click();
    await expect(page.locator('#new-password')).toHaveAttribute(
      'minlength',
      '6',
    );
    await expect(page.locator('#confirm-password')).toHaveAttribute(
      'minlength',
      '6',
    );
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page
      .getByLabel('Confirm password', { exact: true })
      .fill('a different long password');
    await page
      .getByRole('button', { name: 'Save password', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText(
      'enter the same password twice',
    );
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password', { exact: true }).fill(password);
    await page
      .getByRole('button', { name: 'Save password', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText('Password saved.');
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
        .violations,
    ).toEqual([]);
    if (await page.locator('.header-account__toggle').isVisible())
      await page.locator('.header-account__toggle').click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login\?signed-out=1/);
    await passwordLogin('not the correct password');
    await expect(page.locator('.notice[role="alert"]')).toContainText(
      'Could not sign in.',
    );
    await passwordLogin(password);
    await expect(page).toHaveURL('/');
    if (await page.locator('.header-account__toggle').isVisible())
      await page.locator('.header-account__toggle').click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login\?signed-out=1/);
    await signInByLink();
    if (await page.locator('.header-account__toggle').isVisible())
      await page.locator('.header-account__toggle').click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/login\?signed-out=1/);
    const { error: revokeError } = await admin
      .from('profiles')
      .update({ access_status: 'revoked' })
      .eq('id', id);
    expect(revokeError).toBeNull();
    await passwordLogin(password);
    await expect(page.locator('.notice[role="alert"]')).toContainText(
      'Could not sign in.',
    );
    await page.goto('/journal');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('.story-record-card')).toHaveCount(0);
  } finally {
    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    expect(deleteError).toBeNull();
  }
});
