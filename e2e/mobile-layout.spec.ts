import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';

import { installLocalMapStyle } from './map-fixture';
import { preserveCurrentPoll } from './poll-state';

async function expectNoPageOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test('phone layouts keep navigation, map controls and admin forms usable', async ({
  page,
  context,
  isMobile,
}, testInfo) => {
  test.skip(!isMobile, 'Phone-specific spacing is checked on Android Chrome.');
  test.setTimeout(90_000);
  await installLocalMapStyle(context);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Responsive checks must use local Supabase.');
  }
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: process.env.ADMIN_EMAIL ?? 'admin@example.test',
  });
  expect(error).toBeNull();
  await page.goto(
    `/auth/confirm?type=magiclink&token_hash=${data.properties!.hashed_token}`,
  );
  await page.getByRole('button', { name: 'Continue to Life in Japan' }).click();
  await expect(page).toHaveURL('/');

  for (const width of [320, 360, 412]) {
    await page.setViewportSize({ width, height: 850 });
    for (const locale of ['en', 'fr-CA', 'ja']) {
      await page.goto('/');
      await page.locator('.language-picker').selectOption(locale);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      // Verify the saved preference and measure a settled page rather than
      // both Suspense trees during the server-action/router refresh transition.
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('.travel-map__canvas')).toHaveAttribute(
        'data-center',
        '139.7671,35.6812',
      );
      await expectNoPageOverflow(page);
      const map = await page.locator('.travel-map').boundingBox();
      expect(map!.height).toBeGreaterThanOrEqual(260);
      const search = await page.locator('.map-search input').boundingBox();
      const header = await page.locator('.site-header').boundingBox();
      expect(search!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
      const counter = await page.locator('.travel-map__counter').boundingBox();
      expect(search!.width).toBeGreaterThanOrEqual(width - 54);
      expect(counter!.y).toBeGreaterThanOrEqual(search!.y + search!.height);
      const zoom = await page
        .locator('.maplibregl-ctrl-group:not(.map-reset-control)')
        .boundingBox();
      expect(zoom!.height).toBeLessThanOrEqual(48);
      expect(counter!.x).toBeGreaterThanOrEqual(zoom!.x + zoom!.width);
      for (const selector of [
        '.account-nav > a',
        '.account-nav button',
        '.language-picker',
        '.maplibregl-ctrl-group button',
      ]) {
        for (const target of await page.locator(selector).all()) {
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(
            44,
          );
        }
      }
      await page.goto('/journal');
      await expect(page.locator('.page-intro')).toBeVisible();
      await expectNoPageOverflow(page);
      expect(
        (await page.locator('.page-intro').boundingBox())!.height,
      ).toBeLessThan(220);
      await page.goto('/settings');
      await expect(
        page.locator('.settings-panel__preference button'),
      ).toBeVisible();
      await expectNoPageOverflow(page);
      const button = await page
        .locator('.settings-panel__preference button')
        .boundingBox();
      expect(button!.height).toBeGreaterThanOrEqual(44);
      const preferenceForm = await page
        .locator('.settings-panel__preference')
        .boundingBox();
      expect(button!.width).toBeGreaterThanOrEqual(preferenceForm!.width - 2);
      if (width === 320 && locale === 'en') {
        await page.screenshot({
          path: testInfo.outputPath('phone-settings.png'),
          fullPage: true,
        });
        await page.goto('/journal');
        await expect(page.locator('.page-intro')).toBeVisible();
        await page.screenshot({
          path: testInfo.outputPath('phone-journal.png'),
          fullPage: true,
        });
        await page.goto('/');
        await expect(page.locator('.travel-map__canvas')).toHaveAttribute(
          'data-center',
          '139.7671,35.6812',
        );
        await page.screenshot({
          path: testInfo.outputPath('phone-map.png'),
          fullPage: true,
        });
      }
    }
    for (const route of [
      '/admin/posts',
      '/admin/polls',
      '/admin/invitations',
      '/admin/notifications',
      '/admin/posts/new',
    ]) {
      await page.goto(route);
      await expect(page.locator('.admin-page-heading h1')).toBeAttached();
      await expectNoPageOverflow(page);
      expect(
        (await page.locator('.site-header').boundingBox())!.height,
      ).toBeLessThan(300);
      for (const target of await page
        .locator(
          'main input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]), main select',
        )
        .all()) {
        const bounds = await target.boundingBox();
        expect(bounds!.height).toBeGreaterThanOrEqual(44);
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      }
      if (width === 320) {
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
              .analyze()
          ).violations,
        ).toEqual([]);
        await page.screenshot({
          path: testInfo.outputPath(`phone-${route.replaceAll('/', '-')}.png`),
          fullPage: true,
        });
      }
    }
  }
  await page.goto('/');
  await page.locator('.language-picker').selectOption('en');
  await page.setViewportSize({ width: 740, height: 360 });
  await page.reload();
  await expect(page.locator('.travel-map__canvas')).toHaveAttribute(
    'data-center',
    '139.7671,35.6812',
  );
  await expectNoPageOverflow(page);
  expect(
    (await page.locator('.travel-map').boundingBox())!.height,
  ).toBeGreaterThanOrEqual(260);
  await expect(page.locator('.site-footer')).toHaveCount(0);

  // A long, eight-choice poll must remain usable without covering the map.
  const restorePoll = await preserveCurrentPoll();
  const { data: poll, error: pollError } = await admin
    .from('polls')
    .insert({
      created_by: data.user!.id,
      question: `Mobile layout check ${Date.now()}`,
      state: 'open',
    })
    .select('id')
    .single();
  expect(pollError).toBeNull();
  try {
    const { error: optionsError } = await admin.from('poll_options').insert(
      Array.from({ length: 8 }, (_, index) => ({
        poll_id: poll!.id,
        position: index,
        label: `Destination ${index + 1}: a quiet day exploring temples, city streets and the surrounding countryside`,
      })),
    );
    expect(optionsError).toBeNull();
    await page.setViewportSize({ width: 320, height: 850 });
    await page.goto('/');
    const card = page.locator(`#poll-${poll!.id}`);
    const dock = page.locator('.home-polls');
    await expect(dock).toHaveAttribute('data-ready', 'true');
    await expect(dock).not.toHaveAttribute('open', '');
    const compact = (await dock.boundingBox())!;
    const frame = (await page.locator('.travel-map').boundingBox())!;
    expect(compact.height).toBeLessThanOrEqual(64);
    expect(frame.x + frame.width - compact.x - compact.width).toBeCloseTo(
      20,
      0,
    );
    expect(
      frame.y + frame.height - compact.y - compact.height,
    ).toBeGreaterThanOrEqual(48);
    await dock.locator('summary').click();
    await expect(card).toBeVisible();
    await expectNoPageOverflow(page);
    await card.getByRole('radio').last().check();
    await expect(card.getByRole('radio').last()).toBeChecked();
    const submit = card.getByRole('button');
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeVisible();
    expect((await submit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(
      (await page.locator('.travel-map').boundingBox())!.height,
    ).toBeGreaterThanOrEqual(260);
    await page.screenshot({
      path: testInfo.outputPath('phone-active-poll.png'),
      fullPage: true,
    });
  } finally {
    const { error: cleanupError } = await admin
      .from('polls')
      .delete()
      .eq('id', poll!.id);
    expect(cleanupError).toBeNull();
    await restorePoll();
  }
});
