import { expect, test } from '@playwright/test';

test('requires an invitation before showing the journal', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/Life in Japan/);
  await expect(
    page.getByRole('heading', { name: 'LIFE IN JAPAN' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('There is no public registration.')).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('textbox', { name: 'Email address', exact: true }),
  ).toBeVisible();
});

test('rejects direct public account creation', async ({
  request,
  isMobile,
}) => {
  test.skip(Boolean(isMobile), 'The auth API boundary only needs one request.');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    throw new Error('The local Supabase URL and publishable key are required.');
  }

  const response = await request.post(`${supabaseUrl}/auth/v1/otp`, {
    data: { email: 'uninvited@example.test' },
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
    },
  });

  expect(response.status()).toBe(422);
  await expect(response.json()).resolves.toMatchObject({
    msg: 'Signups not allowed for this instance',
  });

  const privateMediaResponse = await request.get(
    '/api/media/00000000-0000-4000-8000-000000000000?size=display',
    { maxRedirects: 0 },
  );
  expect(privateMediaResponse.status()).toBe(307);
  expect(privateMediaResponse.headers().location).toBe('/login');
});
