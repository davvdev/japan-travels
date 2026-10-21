import { selectLanguage } from './language';
import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';
import { translate } from '../src/lib/i18n/messages';

// This exercises three close, real cities against the actual bundled boundaries.
test('Kyoto, Nara and Osaka have separate filled areas and usable labels at every zoom', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90000);
  await installLocalMapStyle(context);
  const geography = await context.request.get('/maps/japan-areas/index.json');
  expect(geography.status()).toBe(200);
  expect(geography.headers()['content-type']).toContain('application/json');
  const journal = await context.request.get('/journal', { maxRedirects: 0 });
  expect(journal.status()).toBe(307);
  expect(journal.headers().location).toContain('/login');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('City area checks require local Supabase.');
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
    { name: 'Kyoto', latitude: 35.0116, longitude: 135.7681 },
    { name: 'Nara', latitude: 34.6851, longitude: 135.8048 },
    { name: 'Osaka', latitude: 34.6937, longitude: 135.5023 },
  ];
  let postId: string | undefined;
  const placeIds: string[] = [];
  try {
    for (const city of cities) {
      const { data, error } = await admin
        .from('places')
        .insert({
          name: city.name,
          slug: `area-check-${city.name.toLowerCase()}-${suffix}`,
          region: `Area check ${suffix}`,
          country_code: 'JP',
          representative_latitude: city.latitude,
          representative_longitude: city.longitude,
          created_by: actor,
        })
        .select('id')
        .single();
      expect(error).toBeNull();
      placeIds.push(data!.id);
    }
    const { data: post, error: postError } = await admin
      .from('posts')
      .insert({
        title: `City area check ${suffix}`,
        slug: `city-area-check-${suffix}`,
        state: 'published',
        first_published_at: new Date().toISOString(),
        created_by: actor,
        updated_by: actor,
      })
      .select('id')
      .single();
    expect(postError).toBeNull();
    postId = post!.id;
    const { error: sectionsError } = await admin.from('post_sections').insert(
      cities.map((city, position) => ({
        post_id: postId!,
        place_id: placeIds[position],
        heading: city.name,
        position,
        anchor: city.name.toLowerCase(),
      })),
    );
    expect(sectionsError).toBeNull();
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    const map = page.locator('.travel-map__canvas');
    await expect
      .poll(async () => Number(await map.getAttribute('data-area-count')))
      .toBeGreaterThanOrEqual(3);
    await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText(
      'geoBoundaries',
    );
    const labels = page.locator(
      '.travel-area-marker[data-latest-location="true"]',
    );
    await expect(labels).toHaveCount(3);
    const initialCenter = (await map.getAttribute('data-center'))!
      .split(',')
      .map(Number);
    const counter = page.locator('.travel-map__counter');
    await expect(counter).toHaveAttribute('data-unread', 'true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(
      await counter.evaluate(
        (node) => getComputedStyle(node, '::after').animationName,
      ),
    ).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await counter.click();
    await expect(counter).toHaveAttribute('data-unread', 'false');
    await expect(
      page.locator('.travel-marker--new, .map-new-badge'),
    ).toHaveCount(0);
    await expect(map).toHaveAttribute('data-selected-trip', postId!);
    await expect(map).toHaveAttribute('data-trip-stop-count', '3');
    await page.reload();
    await expect(counter).toHaveAttribute('data-unread', 'false');
    await expect(
      page.locator('.travel-marker--new, .map-new-badge'),
    ).toHaveCount(0);
    await expect(counter).toBeEnabled();
    const tripPicker = page.locator('.map-trip-picker select');
    if (await page.locator('.map-trip-toggle').isVisible())
      await page.locator('.map-trip-toggle').click();
    await tripPicker.selectOption(postId!);
    await expect(map).toHaveAttribute('data-selected-trip', postId!);
    await expect(map).toHaveAttribute('data-trip-stop-count', '3');
    await expect(page.locator('.travel-marker--related')).toHaveCount(3);
    await page
      .getByRole('button', { name: 'Reset map view', exact: true })
      .click();
    await expect(map).toHaveAttribute('data-selected-trip', '');
    await expect(page.locator('.travel-marker--related')).toHaveCount(0);
    await expect
      .poll(async () => {
        const center = (await map.getAttribute('data-center'))!
          .split(',')
          .map(Number);
        return center.every(
          (value, index) => Math.abs(value - initialCenter[index]) < 0.0001,
        );
      })
      .toBe(true);
    await expect(
      page.locator('.travel-marker__pin, .map-cluster-explore'),
    ).toHaveCount(0);
    const search = page.locator('.map-search input');
    await search.fill('Kyoto');
    await search.press('Enter');
    await expect(map).toHaveAttribute('data-moving', 'true');
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeGreaterThanOrEqual(9);
    await expect(map).toHaveAttribute('data-moving', 'false');
    // Search must respect the label's collision offset, just like a label click.
    await expect
      .poll(async () => {
        const a = await labels.filter({ hasText: 'Kyoto' }).boundingBox();
        const b = await page.locator('.maplibregl-popup').boundingBox();
        return Boolean(
          a &&
          b &&
          (a.x + a.width + 8 <= b.x ||
            b.x + b.width + 8 <= a.x ||
            a.y + a.height + 8 <= b.y ||
            b.y + b.height + 8 <= a.y),
        );
      })
      .toBe(true);
    // Translation must work without an application request, preserve the
    // actual map engine, and keep the current camera, popup and trip selection.
    await page.waitForLoadState('networkidle');
    const languageCanvas = page.locator('.travel-map__canvas canvas');
    await languageCanvas.evaluate((node) =>
      node.setAttribute('data-instance', 'original'),
    );
    const camera = await map.getAttribute('data-center');
    const requests: string[] = [];
    const blockApplicationRequest = async (
      route: import('@playwright/test').Route,
    ) => {
      if (
        route.request().method() === 'POST' ||
        route.request().headers().rsc === '1'
      ) {
        requests.push(route.request().method());
        await route.abort();
      } else await route.continue();
    };
    await page.route('**/*', blockApplicationRequest);
    try {
      for (const locale of ['ja', 'fr-CA', 'en'] as const) {
        await selectLanguage(page, locale);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.locator('.map-place-popup > a').last()).toHaveText(
          translate(locale, 'viewStories', { place: 'Kyoto' }),
        );
        await expect(
          page.getByRole('button', {
            name: translate(locale, 'resetMapView'),
            exact: true,
          }),
        ).toBeVisible();
        await expect(languageCanvas).toHaveAttribute(
          'data-instance',
          'original',
        );
        await expect(map).toHaveAttribute('data-center', camera!);
        await expect(map).toHaveAttribute('data-selected-trip', postId!);
        await expect(page.locator('.travel-marker--related')).toHaveCount(3);
        await expect(search).toHaveValue('Kyoto');
      }
      expect(requests).toEqual([]);
    } finally {
      await page.unroute('**/*', blockApplicationRequest);
    }
    await page.locator('.maplibregl-popup-close-button').click();
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
      await expect
        .poll(async () => Number(await map.getAttribute('data-zoom')))
        .toBeLessThanOrEqual(8.1 - i);
    }
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeLessThanOrEqual(6.1);
    await expect(labels).toHaveCount(3);
    const boxes = [];
    for (const city of cities) {
      const label = labels.filter({ hasText: city.name });
      await expect(label).toBeVisible();
      boxes.push((await label.boundingBox())!);
    }
    for (const city of cities) {
      const label = labels.filter({ hasText: city.name });
      await label.focus();
      await label.press('Enter');
      await expect(page.locator('.map-place-popup > strong')).toHaveText(
        city.name,
      );
      await expect(map).toHaveAttribute('data-trip-stop-count', '3');
      await expect(page.locator('.travel-marker--related')).toHaveCount(3);
      await expect(page.locator('.travel-marker--selected')).toHaveCount(1);
      const expectPopupClearOfLabel = async () => {
        await expect
          .poll(async () => {
            const a = await label.boundingBox();
            const b = await page.locator('.maplibregl-popup').boundingBox();
            const header = await page.locator('.site-header').boundingBox();
            return Boolean(
              a &&
              b &&
              header &&
              b.y >= header.y + header.height + 8 &&
              (a.x + a.width + 8 <= b.x ||
                b.x + b.width + 8 <= a.x ||
                a.y + a.height + 8 <= b.y ||
                b.y + b.height + 8 <= a.y),
            );
          })
          .toBe(true);
      };
      await expectPopupClearOfLabel();
      if (city.name === 'Kyoto') {
        const viewport = page.viewportSize()!;
        await page.setViewportSize({ ...viewport, width: viewport.width - 40 });
        await expectPopupClearOfLabel();
        await page
          .getByRole('button', { name: 'Zoom in', exact: true })
          .click();
        await expect
          .poll(async () => Number(await map.getAttribute('data-zoom')))
          .toBeGreaterThanOrEqual(6.9);
        await expectPopupClearOfLabel();
        await page.setViewportSize(viewport);
        await expectPopupClearOfLabel();
        await page.screenshot({
          path: testInfo.outputPath('city-label-popup.png'),
        });
      }
      await page.locator('.maplibregl-popup-close-button').click();
    }
    for (const [index, a] of boxes.entries())
      for (const b of boxes.slice(index + 1))
        expect(
          a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y,
        ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include('.travel-map')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath('separate-city-areas.png'),
      fullPage: true,
    });
    await search.fill('Kyoto');
    await search.press('Enter');
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeGreaterThanOrEqual(9);
    await page.locator('.maplibregl-popup-close-button').click();
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
      await expect
        .poll(async () => Number(await map.getAttribute('data-zoom')))
        .toBeGreaterThanOrEqual(9.9 + i);
    }
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeGreaterThanOrEqual(11.9);
    const canvas = map.locator('canvas');
    const bounds = (await canvas.boundingBox())!;
    await canvas.click({
      position: { x: bounds.width / 2 + 80, y: bounds.height / 2 },
    });
    await expect(page.locator('.map-place-popup > strong')).toHaveText('Kyoto');
    // Reading through Journal must dismiss the hint without using its shortcut.
    await page.evaluate((viewer) => {
      localStorage.removeItem(`life-in-japan:seen-stories:${viewer}`);
    }, actor);
    await page.goto('/');
    await expect(counter).toHaveAttribute('data-unread', 'true');
    await expect(page.locator('.travel-marker--new')).toHaveCount(3);
    await search.fill('Kyoto');
    await search.press('Enter');
    await expect(page.locator('.map-place-popup > strong')).toHaveText('Kyoto');
    await expect(counter).toHaveAttribute('data-unread', 'false');
    await expect(
      page.locator('.travel-marker--new, .map-new-badge'),
    ).toHaveCount(0);
    await page.reload();
    await expect(counter).toHaveAttribute('data-unread', 'false');
    await expect(page.locator('.travel-marker--new')).toHaveCount(0);
    await page.evaluate(
      (viewer) =>
        localStorage.removeItem(`life-in-japan:seen-stories:${viewer}`),
      actor,
    );
    await page.goto('/');
    await page.goto(`/journal/city-area-check-${suffix}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `City area check ${suffix}`,
    );
    await page.goto('/');
    await expect(counter).toHaveAttribute('data-unread', 'false');
    await expect(
      page.locator('.travel-marker--new, .map-new-badge'),
    ).toHaveCount(0);
  } finally {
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
