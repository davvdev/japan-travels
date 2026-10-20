import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test('custom worldwide cities can be placed and reused directly in a story', async ({
  page,
  context,
}, testInfo) => {
  await installLocalMapStyle(context);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Custom-location tests require local Supabase.');
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: link, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: process.env.ADMIN_EMAIL ?? 'admin@example.test',
  });
  expect(error).toBeNull();
  const postId = randomUUID();
  const sectionId = randomUUID();
  const name = `Île-Bizard fixture ${randomUUID().slice(0, 8)}`;
  let placeId: string | undefined;
  try {
    expect(
      (
        await admin.from('posts').insert({
          id: postId,
          title: 'Custom place fixture',
          slug: `custom-place-${postId}`,
          created_by: link.user!.id,
          updated_by: link.user!.id,
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await admin.from('post_sections').insert({
          id: sectionId,
          post_id: postId,
          heading: 'Test section',
          anchor: 'test-section',
          body: '',
          position: 0,
        })
      ).error,
    ).toBeNull();
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    await page.goto(`/admin/posts/${postId}`);
    const picker = page.locator('.section-location-picker');
    await picker.getByRole('button', { name: 'Add a custom place' }).click();
    await picker.getByLabel('Place name').fill(name);
    await picker.getByLabel('Region', { exact: false }).fill('Québec');
    await picker.getByLabel('Country (2-letter code)').fill('ca');
    await expect(
      picker.getByRole('button', { name: 'Save place' }),
    ).toBeDisabled();
    // Genuine WebGL map clicks create an explicit pin. Keyboard coordinates
    // remain available when a browser cannot initialize WebGL.
    const canvas = picker.locator('.maplibregl-canvas');
    await expect(canvas).toBeVisible();
    await canvas.click({ position: { x: 110, y: 140 } });
    await expect(
      picker.getByRole('button', { name: 'Save place' }),
    ).toBeEnabled();
    await picker.getByLabel('Latitude').fill('45.5');
    await picker.getByLabel('Longitude').fill('-73.9');
    await expect(picker.locator('.maplibregl-marker')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include('.custom-location-form')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await picker.screenshot({
      path: testInfo.outputPath('custom-place-picker.png'),
    });
    await picker.getByRole('button', { name: 'Save place' }).click();
    await expect(page).toHaveURL(
      `/admin/posts/${postId}?result=section-location-saved`,
    );
    await expect(
      picker.locator('.section-location-picker__current strong'),
    ).toContainText(name);
    const result = await admin
      .from('places')
      .select(
        'id,country_code,representative_latitude,representative_longitude',
      )
      .eq('name', name)
      .single();
    expect(result.error).toBeNull();
    placeId = result.data!.id;
    expect(result.data).toMatchObject({
      country_code: 'CA',
      representative_latitude: 45.5,
      representative_longitude: -73.9,
    });
    expect(
      (
        await admin
          .from('post_sections')
          .select('place_id')
          .eq('id', sectionId)
          .single()
      ).data?.place_id,
    ).toBe(placeId);
    // Repeat the same location: do not create duplicate destinations.
    await picker.getByRole('button', { name: 'Add a custom place' }).click();
    await picker.getByLabel('Place name').fill(name);
    await picker.getByLabel('Region', { exact: false }).fill('Québec');
    await picker.getByLabel('Country (2-letter code)').fill('CA');
    await picker.getByLabel('Latitude').fill('45.5');
    await picker.getByLabel('Longitude').fill('-73.9');
    await picker.getByRole('button', { name: 'Save place' }).click();
    await expect(page).toHaveURL(
      `/admin/posts/${postId}?result=section-location-saved`,
    );
    await expect(picker.locator('.custom-location-form')).toHaveCount(0);
    expect(
      (await admin.from('places').select('id').eq('name', name)).data,
    ).toHaveLength(1);
    await picker.getByLabel('Search any city').fill(name);
    await expect(
      picker.getByRole('button', { name: new RegExp(name) }),
    ).toBeVisible();
    const response = await context.request.post('/api/operations/run');
    expect(response.status()).toBe(401);
  } finally {
    // Exact test-generated identifiers only; no user story/location is removed.
    expect(
      (
        await admin.rpc('delete_post', {
          p_actor_id: link.user!.id,
          p_post_id: postId,
        })
      ).error,
    ).toBeNull();
    if (placeId)
      expect(
        (await admin.from('places').delete().eq('id', placeId)).error,
      ).toBeNull();
  }
});
