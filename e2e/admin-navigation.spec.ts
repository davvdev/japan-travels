import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';

import { installLocalMapStyle } from './map-fixture';

test('admin sections share navigation and return to the original visitor page', async ({
  page,
  context,
}, testInfo) => {
  await installLocalMapStyle(context);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(supabaseUrl).hostname)) {
    throw new Error('Admin navigation checks must use local Supabase.');
  }
  const admin = createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY!, {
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
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  const settingsHeadingSize = await page
    .locator('.settings-page__intro h1')
    .evaluate((element) => getComputedStyle(element).fontSize);
  const settingsPanelBorder = await page
    .locator('.settings-panel')
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return { color: style.borderTopColor, width: style.borderTopWidth };
    });
  await page.goto('/journal');
  await expect(page.locator('.page-intro h1')).toHaveCSS(
    'font-size',
    settingsHeadingSize,
  );
  await expect(page.locator('.page-intro')).toHaveCSS(
    'border-top-color',
    settingsPanelBorder.color,
  );
  await expect(page.locator('.page-intro')).toHaveCSS(
    'border-top-width',
    settingsPanelBorder.width,
  );
  expect(
    await page
      .locator('.page-intro')
      .evaluate((element) => getComputedStyle(element, '::before').display),
  ).toBe('none');
  expect(
    (await page.locator('.page-intro').boundingBox())!.height,
  ).toBeLessThan(160);
  const journalFont = await page
    .locator('.page-intro h1')
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        family: style.fontFamily,
        style: style.fontStyle,
        weight: style.fontWeight,
      };
    });

  for (const origin of ['/', '/journal']) {
    await page.goto(origin);
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page).toHaveURL('/admin/posts');
    const navigation = page.getByRole('navigation', {
      name: 'Administrator sections',
    });
    await expect(navigation.getByRole('link')).toHaveCount(5);
    await expect(navigation.getByRole('link')).toHaveText([
      'Stories',
      'Photo intake',
      'Destination polls',
      'Invitations',
      'Publication email',
    ]);
    await expect(
      page.getByRole('heading', { name: 'ADMIN', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Private', { exact: true })).toBeVisible();
    await expect(page.getByText('Admin home', { exact: true })).toHaveCount(0);
    await expect(page.getByText('View journal', { exact: true })).toHaveCount(
      0,
    );

    for (const section of [
      { name: 'Invitations', path: '/admin/invitations' },
      { name: 'Photo intake', path: '/admin/media' },
      { name: 'Publication email', path: '/admin/notifications' },
      { name: 'Destination polls', path: '/admin/polls' },
      { name: 'Stories', path: '/admin/posts' },
    ]) {
      await navigation
        .getByRole('link', { name: section.name, exact: true })
        .click();
      await expect(page).toHaveURL(section.path);
      const accessibleTitle = page.locator('main > h1.sr-only');
      await expect(accessibleTitle).toHaveText(section.name);
      await expect(accessibleTitle).toHaveCSS('width', '1px');
      await expect(accessibleTitle).toHaveCSS('height', '1px');
      await expect(page.locator('.admin-header')).toHaveCount(0);
      await expect(page.locator('.admin-page-heading')).toHaveCount(0);
      if (section.path === '/admin/invitations') {
        await expect(page.locator('.invite-panel .eyebrow')).toHaveText(
          'Invitations',
        );
        await expect(
          page.getByRole('heading', {
            name: 'Send an invitation',
            exact: true,
          }),
        ).toBeVisible();
      } else if (section.path === '/admin/media') {
        await expect(page.locator('.media-upload-copy .eyebrow')).toHaveText(
          'PHOTO INTAKE',
        );
        await expect(
          page.getByRole('heading', { name: 'Add photos', exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', {
            name: 'Photo intake',
            exact: true,
            level: 2,
          }),
        ).toBeVisible();
      } else if (section.path === '/admin/notifications') {
        await expect(page.locator('.notification-toolbar .eyebrow')).toHaveText(
          'Publication email',
        );
      } else if (section.path === '/admin/polls') {
        await expect(page.locator('.poll-create-panel .eyebrow')).toHaveText(
          'Destination poll',
        );
      }
      const headings = await page.locator('main h2').evaluateAll((elements) =>
        elements.map((element) => {
          const style = getComputedStyle(element);
          return {
            family: style.fontFamily,
            style: style.fontStyle,
            weight: style.fontWeight,
            size: Number.parseFloat(style.fontSize),
            transform: style.textTransform,
          };
        }),
      );
      for (const heading of headings) {
        expect({
          family: heading.family,
          style: heading.style,
          weight: heading.weight,
        }).toEqual(journalFont);
        expect(heading.size).toBeLessThanOrEqual(26);
        expect(heading.transform).toBe('uppercase');
      }
      await expect(
        navigation.getByRole('link', { name: section.name, exact: true }),
      ).toHaveAttribute('aria-current', 'page');
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }

    await expect(page.locator('.admin-page-count')).toContainText(
      /\d+ stor(y|ies)/,
    );
    await expect(page.locator('.admin-page-actions')).toHaveCount(1);
    await page.getByRole('link', { name: 'New story', exact: true }).click();
    await expect(page).toHaveURL('/admin/posts/new');
    await expect(page.locator('main > h1.sr-only')).toHaveText('New story');
    await expect(page.locator('.admin-page-heading')).toHaveCount(0);
    await expect(
      navigation.getByRole('link', { name: 'Stories', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await navigation
      .getByRole('link', { name: 'Photo intake', exact: true })
      .click();
    const picker = page.locator('.photo-picker');
    await picker.hover();
    await expect(picker).toHaveCSS('background-color', 'rgb(43, 44, 48)');
    await expect(picker).toHaveCSS('border-top-color', 'rgb(182, 154, 105)');
    await picker.locator('input').focus();
    await expect(picker).toHaveCSS('outline-color', 'rgb(215, 201, 179)');
    const audit = await new AxeBuilder({ page })
      .include('.admin-sidebar')
      .include('.photo-picker')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(audit.violations).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(
        `admin-photo-intake-${origin === '/' ? 'map' : 'journal'}.png`,
      ),
      fullPage: true,
    });
    // Return still remembers the visitor page after refresh and section changes.
    await page.reload();
    const returnButton = page.getByRole('button', {
      name: 'Back to site',
      exact: true,
    });
    await returnButton.hover();
    await expect(returnButton).toHaveCSS(
      'border-top-color',
      'rgb(239, 99, 88)',
    );
    await expect(returnButton).toHaveCSS('background-color', 'rgb(42, 34, 35)');
    await page
      .getByRole('button', { name: 'Back to site', exact: true })
      .click();
    await expect(page).toHaveURL(origin);
  }

  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/admin/invitations');
  await page.getByRole('button', { name: 'Back to site', exact: true }).click();
  await expect(page).toHaveURL('/');
});
