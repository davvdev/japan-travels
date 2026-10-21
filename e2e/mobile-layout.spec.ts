import { selectLanguage } from './language';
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
      await selectLanguage(page, locale);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      // Verify the saved preference and measure the settled responsive page.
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
      expect(header!.height).toBeLessThanOrEqual(106);
      expect(search!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
      const counter = await page.locator('.travel-map__counter').boundingBox();
      const language = (await page.locator('.language-picker').boundingBox())!;
      expect(language.y).toBeLessThan(12);
      expect(language.x + language.width).toBeGreaterThanOrEqual(width - 14);
      const navText = await page
        .locator('.account-nav > a')
        .evaluateAll((links) =>
          links.map((link) => {
            const range = document.createRange();
            range.selectNodeContents(link);
            const box = range.getBoundingClientRect();
            return { left: box.left, right: box.right };
          }),
        );
      for (let index = 1; index < navText.length; index++)
        expect(
          navText[index].left - navText[index - 1].right,
        ).toBeGreaterThanOrEqual(6);
      expect(search!.width).toBeGreaterThanOrEqual(width - 82);
      expect(counter!.y).toBeGreaterThan(850 * 0.8);
      expect(counter!.x).toBeLessThanOrEqual(14);
      await expect
        .poll(async () => {
          const visitCount = (await page
            .locator('.travel-map__counter')
            .boundingBox())!;
          const attribution = (await page
            .locator('.maplibregl-ctrl-attrib')
            .boundingBox())!;
          return (
            visitCount.y + visitCount.height <= attribution.y - 6 ||
            visitCount.x + visitCount.width <= attribution.x
          );
        })
        .toBe(true);
      const zoom = await page
        .locator('.maplibregl-ctrl-group:not(.map-reset-control)')
        .boundingBox();
      expect(zoom!.height).toBeLessThanOrEqual(92);
      expect(zoom!.x).toBeGreaterThanOrEqual(width - 60);
      expect(zoom!.y).toBeGreaterThanOrEqual(search!.y + search!.height);
      for (const selector of [
        '.account-nav > a',
        '.account-nav button',
        '.language-picker',
        '.maplibregl-ctrl-group button',
      ]) {
        for (const target of await page.locator(selector).all()) {
          if (!(await target.isVisible())) continue;
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(
            44,
          );
        }
      }
      const accountMenu = page.locator('.header-account__toggle');
      await accountMenu.click();
      await expect(page.locator('.header-account__items')).toBeVisible();
      await expect(accountMenu).toHaveAttribute('aria-expanded', 'true');
      await accountMenu.press('Escape');
      await expect(page.locator('.header-account__items')).toBeHidden();
      await expect(accountMenu).toBeFocused();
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
  await selectLanguage(page, 'en');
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
      12,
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
    await page.setViewportSize({ width: 740, height: 360 });
    await page.reload();
    await expect(dock).toHaveAttribute('data-ready', 'true');
    await dock.locator('summary').click();
    await expect(card).toBeVisible();
    await expect
      .poll(async () => {
        const pollBox = (await dock.boundingBox())!;
        const searchBox = (await page
          .locator('.map-search input')
          .boundingBox())!;
        return pollBox.y >= searchBox.y + searchBox.height + 6;
      })
      .toBe(true);
    await card.getByRole('button').scrollIntoViewIfNeeded();
    await expect(card.getByRole('button')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(361);
  } finally {
    const { error: cleanupError } = await admin
      .from('polls')
      .delete()
      .eq('id', poll!.id);
    expect(cleanupError).toBeNull();
    await restorePoll();
  }
});
