import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test, type Request } from '@playwright/test';

import { installLocalMapStyle } from './map-fixture';

test('admin sections share navigation and return to the home page', async ({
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
  await page.getByRole('button', { name: 'Continue to Life in Japan' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  await expect(page.locator('.settings-panel .page-intro h1')).toHaveCSS(
    'font-style',
    'normal',
  );
  // Settings and authoring share the journal's upright typography.
  const authoringFont = await page
    .locator('.settings-panel .page-intro h1')
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        family: style.fontFamily,
        style: style.fontStyle,
        weight: style.fontWeight,
      };
    });
  await page.goto('/journal');
  await expect(page.locator('.page-intro')).toBeVisible();
  expect(
    await page
      .locator('.page-intro')
      .evaluate((element) => getComputedStyle(element, '::before').display),
  ).toBe('none');
  expect(
    (await page.locator('.page-intro').boundingBox())!.height,
  ).toBeLessThan(220);
  await expect(page.locator('.page-intro h1')).toHaveCSS(
    'font-style',
    'normal',
  );

  for (const origin of ['/', '/journal']) {
    await page.goto(origin);
    const accountMenu = page.getByRole('button', {
      name: 'Account menu',
      exact: true,
    });
    if (await accountMenu.isVisible()) await accountMenu.click();
    await page.getByRole('link', { name: 'Admin', exact: true }).click();
    await expect(page).toHaveURL('/admin/posts');
    const navigation = page.getByRole('navigation', {
      name: 'Admin navigation',
    });
    await expect(navigation.getByRole('link')).toHaveCount(5);
    await expect(navigation.getByRole('link')).toHaveText([
      'Stories',
      'Polls',
      'Invitations',
      'Email',
      'BACK',
    ]);
    await expect(page.locator('.admin-sidebar')).toHaveCount(0);
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.getByText('Private', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Administrator', { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByText('Admin home', { exact: true })).toHaveCount(0);
    await expect(page.getByText('View journal', { exact: true })).toHaveCount(
      0,
    );

    for (const section of [
      { name: 'Invitations', path: '/admin/invitations' },
      {
        name: 'Email',
        title: 'Publication email',
        path: '/admin/notifications',
      },
      { name: 'Polls', title: 'Destination polls', path: '/admin/polls' },
      { name: 'Stories', path: '/admin/posts' },
    ]) {
      await navigation
        .getByRole('link', { name: section.name, exact: true })
        .click();
      await expect(page).toHaveURL(section.path);
      const title = page.locator('.admin-page-heading h1');
      await expect(title).toHaveText(section.title ?? section.name);
      await expect(title).toBeVisible();
      if (section.name === 'Stories' || section.name === 'Polls') {
        // Archive visibility changes the loaded list without a server fetch,
        // keeps browser history useful and preserves an unsaved poll draft.
        await page.waitForLoadState('networkidle');
        const requests: Request[] = [];
        const collect = (request: Request) => {
          if (request.url().includes('_rsc=')) requests.push(request);
        };
        if (section.name === 'Polls')
          await page
            .getByLabel('Question', { exact: true })
            .fill('Keep this unsaved question');
        page.on('request', collect);
        await page
          .getByRole('link', { name: 'Show archives', exact: true })
          .click();
        await expect(
          page.getByRole('link', { name: 'Hide archives', exact: true }),
        ).toHaveAttribute('aria-expanded', 'true');
        await expect(page).toHaveURL(`${section.path}?archives=1`);
        await page.goBack();
        await expect(
          page.getByRole('link', { name: 'Show archives', exact: true }),
        ).toBeVisible();
        await page.goForward();
        await expect(
          page.getByRole('link', { name: 'Hide archives', exact: true }),
        ).toBeVisible();
        await page
          .getByRole('link', { name: 'Hide archives', exact: true })
          .click();
        await expect(page).toHaveURL(section.path);
        page.off('request', collect);
        expect(requests).toHaveLength(0);
        if (section.name === 'Polls') {
          await expect(
            page.getByLabel('Question', { exact: true }),
          ).toHaveValue('Keep this unsaved question');
          await page.getByLabel('Question', { exact: true }).fill('');
        }
      }
      await expect(title).toHaveCSS('text-transform', 'none');
      await expect(page.locator('.admin-page-heading')).toHaveCount(1);
      await expect(page.locator('main .eyebrow')).toHaveCount(0);
      await page.screenshot({
        path: testInfo.outputPath(
          `admin-${section.path.split('/').at(-1)}.png`,
        ),
        fullPage: true,
      });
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
        }).toEqual(authoringFont);
        expect(heading.size).toBeLessThanOrEqual(26);
        expect(heading.transform).toBe('none');
      }
      await expect(
        navigation.getByRole('link', { name: section.name, exact: true }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(
        navigation.getByRole('link', { name: section.name, exact: true }),
      ).toHaveCSS('text-decoration-line', 'none');
      await expect(
        page.getByText('Voting begins as soon as the poll is created.', {
          exact: true,
        }),
      ).toHaveCount(0);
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
    await expect(page.locator('.admin-page-heading h1')).toHaveText(
      'New story',
    );
    await expect(page.locator('.admin-page-heading h1')).toBeVisible();
    await expect(
      navigation.getByRole('link', { name: 'Stories', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page
      .getByLabel('Story title')
      .fill(`Admin navigation upload check ${Date.now()}`);
    await page.getByRole('button', { name: 'Create draft' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f-]+/);
    const postId = new URL(page.url()).pathname.split('/').at(-1)!;
    await expect(
      navigation.getByRole('link', { name: 'Photo intake' }),
    ).toHaveCount(0);
    const picker = page.locator('.photo-picker');
    await picker.hover();
    await expect(picker).toHaveCSS('background-color', 'rgb(41, 63, 64)');
    await expect(picker).toHaveCSS('border-top-color', 'rgb(225, 193, 139)');
    await picker.locator('input').focus();
    await expect(picker).toHaveCSS('outline-color', 'rgb(225, 193, 139)');
    const audit = await new AxeBuilder({ page })
      .include('.site-header')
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
    // Returning home works after refresh and section changes.
    await page.reload();
    const returnButton = page.getByRole('link', {
      name: 'BACK',
      exact: true,
    });
    await returnButton.hover();
    await expect(returnButton).toHaveCSS('color', 'rgb(242, 172, 124)');
    await expect(returnButton).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    );
    await expect(returnButton).toHaveCSS('opacity', '1');
    await page.getByRole('link', { name: 'BACK', exact: true }).click();
    await expect(page).toHaveURL('/');
    await admin.from('posts').delete().eq('id', postId);
  }

  await page.goto('/admin/invitations');
  await page.getByRole('link', { name: 'BACK', exact: true }).click();
  await expect(page).toHaveURL('/');
});
