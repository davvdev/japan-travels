import { expect, test } from '@playwright/test';

test('backup disclosures are public while journal and admin remain protected', async ({
  page,
  request,
}) => {
  await page.goto('/backup-info');
  await expect(page).toHaveURL('/backup-info');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Life in Japan Backups' }),
  ).toBeVisible();
  await expect(page.getByText(/backups are scheduled weekly/)).toBeVisible();
  await page.getByRole('link', { name: 'backup privacy policy' }).click();
  await expect(page).toHaveURL('/privacy');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Backup privacy policy' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  for (const path of [
    '/',
    '/journal',
    '/admin/posts',
    '/api/media/synthetic',
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain('/login');
  }
});
