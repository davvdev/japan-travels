import { expect, test } from '@playwright/test';

test('shows the Phase 0 travel-journal shell', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/Japan Travels/);
  await expect(
    page.getByRole('heading', { name: 'Stories from the road, kept close.' }),
  ).toBeVisible();
  await expect(page.getByText('Private journal')).toBeVisible();
  await expect(page.getByText('Foundation in progress')).toBeVisible();
});
