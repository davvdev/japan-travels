import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test('crowded phone maps keep individual labels on screen through trips, pan, zoom and resizing', async ({
  page,
  context,
  isMobile,
}, testInfo) => {
  test.skip(!isMobile, 'Crowded phone geometry is checked with touch input.');
  test.setTimeout(90_000);
  await installLocalMapStyle(context);
  // Hold the first map load until a popup and search are already active.
  // Finishing tile initialization must not steal keyboard focus from search.
  const worldReady = Promise.withResolvers<void>();
  await context.route('**/maps/world.geojson', async (route) => {
    await worldReady.promise;
    await route.continue();
  });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Map fixtures must remain local.');
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: link, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: process.env.ADMIN_EMAIL ?? 'admin@example.test',
  });
  expect(error).toBeNull();
  const actor = link.user!.id;
  const suffix = Date.now();
  const cities = [
    ['Tokyo', 35.6762, 139.6503],
    ['Yokohama', 35.4437, 139.638],
    ['Kamakura', 35.3192, 139.5467],
    ['Kanazawa', 36.5613, 136.6562],
    ['Shirakawago', 36.2709, 136.8986],
    ['Takayama', 36.1461, 137.2522],
    ['Kyoto', 35.0116, 135.7681],
    ['Nara', 34.6851, 135.8048],
    ['Osaka', 34.6937, 135.5023],
    ['Himeji', 34.8151, 134.6853],
    ['Kurashiki', 34.585, 133.772],
    ['Onomichi', 34.4089, 133.2049],
    ['Hiroshima', 34.3853, 132.4553],
    ['Miyajima', 34.296, 132.32],
    ['Fukuoka', 33.5902, 130.4017],
  ] as const;
  let postId: string | undefined;
  const placeIds: string[] = [];
  try {
    const { data: places, error: placesError } = await admin
      .from('places')
      .insert(
        cities.map(([name, latitude, longitude]) => ({
          name,
          slug: `mobile-${name.toLowerCase()}-${suffix}`,
          country_code: 'JP',
          representative_latitude: latitude,
          representative_longitude: longitude,
          created_by: actor,
        })),
      )
      .select('id, name');
    expect(placesError).toBeNull();
    placeIds.push(...places!.map((place) => place.id));
    const { data: post, error: postError } = await admin
      .from('posts')
      .insert({
        title: `Phone journey ${suffix}`,
        slug: `phone-journey-${suffix}`,
        state: 'published',
        first_published_at: new Date().toISOString(),
        created_by: actor,
        updated_by: actor,
      })
      .select('id')
      .single();
    expect(postError).toBeNull();
    postId = post!.id;
    expect(
      (
        await admin.from('post_sections').insert(
          cities.map(([name], position) => ({
            post_id: postId!,
            place_id: places!.find((place) => place.name === name)!.id,
            heading: name,
            anchor: `stop-${position}`,
            position,
          })),
        )
      ).error,
    ).toBeNull();
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    const tokyo = page
      .locator('.travel-area-marker[data-latest-location="true"]')
      .filter({ hasText: 'Tokyo' });
    await tokyo.focus();
    await tokyo.press('Enter');
    await expect(page.locator('.map-place-popup > strong')).toHaveText('Tokyo');
    const search = page.locator('.map-search input');
    await search.fill('Tokyo');
    worldReady.resolve();
    await page.waitForLoadState('networkidle');
    await expect(search).toBeFocused();
    await expect(page.locator('.map-search__results')).toBeVisible();
    await page.locator('.map-search__results button').first().click();
    await expect(page.locator('.map-place-popup > strong')).toHaveText('Tokyo');
    const map = page.locator('.travel-map__canvas');
    const visibleLabels = page.locator(
      '.travel-area-marker[data-latest-location="true"]:visible',
    );
    const inspectLabels = async () => {
      const geometry = await visibleLabels.evaluateAll((nodes) =>
        nodes.map((node) => {
          const box = node.getBoundingClientRect();
          return {
            name: node.textContent,
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            leader: parseFloat(
              (node.querySelector('.travel-area-marker__leader') as HTMLElement)
                .style.width,
            ),
          };
        }),
      );
      const viewport = page.viewportSize()!;
      for (const box of geometry) {
        expect(box.x).toBeGreaterThanOrEqual(6);
        expect(box.y).toBeGreaterThanOrEqual(6);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 6);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 6);
      }
      return geometry;
    };
    for (const viewport of [
      { width: 320, height: 740 },
      { width: 390, height: 844 },
      { width: 412, height: 915 },
      { width: 740, height: 360 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(map).toHaveAttribute('data-center', '139.7671,35.6812');
      await expect(page.locator('.map-trip-picker')).toBeHidden();
      await page.locator('.map-trip-toggle').click();
      await expect(page.locator('.map-trip-picker')).toBeVisible();
      await page.locator('.map-trip-picker select').selectOption(postId!);
      await expect(page.locator('.map-trip-picker')).toBeHidden();
      await expect(map).toHaveAttribute('data-selected-trip', postId!);
      await expect(map).toHaveAttribute('data-trip-stop-count', '15');
      await expect
        .poll(async () => visibleLabels.count())
        .toBeGreaterThanOrEqual(3);
      await expect.poll(async () => visibleLabels.count()).toBeLessThan(15);
      await expect(page.locator('.travel-marker--related')).toHaveCount(15);
      await expect
        .poll(async () => Number(await map.getAttribute('data-area-count')))
        .toBeGreaterThanOrEqual(15);
      await page.waitForTimeout(500);
      const labels = await inspectLabels();
      await page.screenshot({
        path: testInfo.outputPath(`crowded-map-${viewport.width}.png`),
      });
      // Visible names stay separate; all fifteen filled areas remain tappable.
      if (viewport.height > 620) {
        for (const [index, a] of labels.entries())
          for (const b of labels.slice(index + 1))
            expect(
              a.x + a.width <= b.x + 1 ||
                b.x + b.width <= a.x + 1 ||
                a.y + a.height <= b.y + 1 ||
                b.y + b.height <= a.y + 1,
            ).toBe(true);
        // Even when every city has a NEW badge, leaders should not stretch
        // across the full usable width of the phone.
        expect(Math.max(...labels.map((label) => label.leader))).toBeLessThan(
          viewport.width - 24,
        );
      }
      await page.locator('.maplibregl-ctrl-zoom-in').click();
      await page.waitForTimeout(500);
      await inspectLabels();
      // Drag and resize without rebuilding the map or creating label piles.
      await page
        .locator('.travel-map__canvas canvas')
        .evaluate((node) => node.setAttribute('data-preserved', 'true'));
      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      await page.mouse.down();
      await page.mouse.move(viewport.width / 2 + 45, viewport.height / 2 + 30, {
        steps: 8,
      });
      await page.mouse.up();
      await page.waitForTimeout(500);
      await inspectLabels();
      await expect(page.locator('.travel-map__canvas canvas')).toHaveAttribute(
        'data-preserved',
        'true',
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBeLessThanOrEqual(viewport.height + 1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(viewport.width);
    }
  } finally {
    worldReady.resolve();
    if (postId)
      expect(
        (await admin.from('posts').delete().eq('id', postId)).error,
      ).toBeNull();
    if (placeIds.length)
      expect(
        (await admin.from('places').delete().in('id', placeIds)).error,
      ).toBeNull();
  }
});
