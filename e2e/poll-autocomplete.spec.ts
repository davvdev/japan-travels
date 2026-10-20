import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test('poll destinations use native browser suggestions and retain existing-place links', async ({
  page,
  context,
}) => {
  await installLocalMapStyle(context);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Autocomplete fixtures must use local Supabase.');
  }
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: process.env.ADMIN_EMAIL ?? 'admin@example.test',
  });
  expect(linkError).toBeNull();
  const suffix = Date.now();
  const name = `Nara autocomplete ${suffix}`;
  const { data: places, error } = await admin
    .from('places')
    .insert([
      {
        name,
        slug: `autocomplete-a-${suffix}`,
        region: 'Fixture A',
        country_code: 'JP',
        created_by: link.user!.id,
      },
      {
        name,
        slug: `autocomplete-b-${suffix}`,
        region: 'Fixture B',
        country_code: 'JP',
        created_by: link.user!.id,
      },
    ])
    .select('id, region');
  expect(error).toBeNull();
  try {
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    await page.goto('/admin/polls');
    const input = page.getByRole('combobox', { name: 'Option 1', exact: true });
    await expect(input).toHaveAttribute('list', 'poll-option-0-places');
    await expect(
      page.locator(
        `#poll-option-0-places option[value="${name} (Fixture A, JP)"]`,
      ),
    ).toHaveCount(1);
    await expect(page.locator('.poll-destination-list')).toHaveCount(0);

    // The popup belongs to the browser, outside the page DOM. Verify its native
    // wiring and the same input event emitted when a native value is chosen.
    await input.fill(`${name} (Fixture A, JP)`);
    await expect(input).toHaveValue(name);
    await expect(
      page.locator('input[name="optionPlaceId"]').first(),
    ).toHaveValue(places!.find((place) => place.region === 'Fixture A')!.id);
    await input.fill(`${name} (Fixture B, JP)`);
    await expect(input).toHaveValue(name);
    await expect(
      page.locator('input[name="optionPlaceId"]').first(),
    ).toHaveValue(places!.find((place) => place.region === 'Fixture B')!.id);
    await input.fill('A completely new destination');
    await expect(input).toHaveValue('A completely new destination');
    await expect(
      page.locator('input[name="optionPlaceId"]').first(),
    ).toHaveValue('');
    await input.press('Tab');
    await expect(
      page.getByRole('combobox', { name: 'Option 2', exact: true }),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const audit = await new AxeBuilder({ page })
      .include('.poll-builder')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(audit.violations).toEqual([]);
  } finally {
    // Only these synthetic locations are removed. No polls are created.
    const { error: cleanupError } = await admin
      .from('places')
      .delete()
      .in(
        'id',
        places!.map(({ id }) => id),
      );
    expect(cleanupError).toBeNull();
  }
});
