import { selectLanguage } from './language';
import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test('story and poll settings save independently and Journal filters include entries without destinations', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  await installLocalMapStyle(context);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Notification and story fixtures must remain local.');
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const suffix = `${testInfo.project.name}-${Date.now()}`;
  const email = `preferences-${suffix}@example.test`;
  const { data: account, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  expect(error).toBeNull();
  const userId = account.user!.id;
  let placeId: string | undefined;
  const postIds: string[] = [];
  try {
    const { data: owner } = await admin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .single();
    const actor = owner!.id;
    const { data: place, error: placeError } = await admin
      .from('places')
      .insert({
        name: `Filter Kyoto ${suffix}`,
        slug: `filter-kyoto-${suffix}`,
        country_code: 'JP',
        created_by: actor,
      })
      .select('id')
      .single();
    expect(placeError).toBeNull();
    placeId = place!.id;
    for (const [index, kind] of ['travel', 'entry'].entries()) {
      const { data: post, error: postError } = await admin
        .from('posts')
        .insert({
          title: `Filter ${kind} ${suffix}`,
          slug: `filter-${kind}-${suffix}`,
          state: 'published',
          first_published_at: new Date().toISOString(),
          created_by: actor,
          updated_by: actor,
        })
        .select('id')
        .single();
      expect(postError).toBeNull();
      postIds.push(post!.id);
      expect(
        (
          await admin.from('post_sections').insert({
            post_id: post!.id,
            place_id: index === 0 ? placeId : null,
            heading: kind,
            anchor: kind,
            position: 0,
            body: 'A local filter fixture.',
          })
        ).error,
      ).toBeNull();
    }
    const { data: link, error: linkError } =
      await admin.auth.admin.generateLink({ type: 'magiclink', email });
    expect(linkError).toBeNull();
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Settings', exact: true }),
    ).toBeVisible();
    await expect(page.locator('.settings-panel .page-intro h1')).toHaveCSS(
      'text-transform',
      'none',
    );
    await expect(
      page.getByRole('group', { name: 'Choose your email updates' }),
    ).toBeVisible();
    await expect(page.locator('.notification-preference')).toHaveText([
      'New journal entries',
      'New destination polls',
    ]);
    await expect(page.locator('.notification-preferences__help')).toHaveCount(
      0,
    );
    await expect(
      page.locator(
        '.settings-panel .page-intro .eyebrow, .settings-panel .page-intro p',
      ),
    ).toHaveCount(0);
    const settingsBounds = (await page
      .locator('.settings-panel .page-intro')
      .boundingBox())!;

    const stories = page.getByRole('switch', {
      name: 'New journal entries',
      exact: false,
    });
    const polls = page.getByRole('switch', {
      name: 'New destination polls',
      exact: false,
    });
    await expect(stories).not.toBeChecked();
    await expect(polls).not.toBeChecked();
    // Changing languages must not reset unsaved settings or password fields.
    await stories.check();
    await page.locator('.settings-password summary').click();
    await page.locator('#new-password').fill('Unsent local draft');
    for (const [locale, title] of [
      ['ja', '設定'],
      ['fr-CA', 'Paramètres'],
      ['en', 'Settings'],
    ]) {
      await selectLanguage(page, locale);
      await expect(page.locator('h1')).toHaveText(title);
      await expect(page.locator('input[name="stories"]')).toBeChecked();
      await expect(page.locator('#new-password')).toHaveValue(
        'Unsent local draft',
      );
      await expect(page.locator('.settings-password')).toHaveAttribute(
        'open',
        '',
      );
    }
    await stories.uncheck();
    await page.locator('#new-password').clear();
    await page.locator('.settings-password summary').click();
    for (const preference of [
      { stories: true, polls: false },
      { stories: false, polls: true },
      { stories: true, polls: true },
      { stories: false, polls: false },
    ]) {
      await stories.setChecked(preference.stories);
      await polls.setChecked(preference.polls);
      await page
        .getByRole('button', { name: 'Save preferences', exact: true })
        .click();
      await expect(page.getByRole('status')).toHaveText(
        'Your notification preferences have been saved.',
      );
      await expect
        .poll(async () => {
          const { data } = await admin
            .from('subscriptions')
            .select('stories_enabled, polls_enabled')
            .eq('user_id', userId)
            .single();
          return data;
        })
        .toEqual({
          stories_enabled: preference.stories,
          polls_enabled: preference.polls,
        });
      await page.reload();
      await expect(stories).toBeChecked({ checked: preference.stories });
      await expect(polls).toBeChecked({ checked: preference.polls });
      const stored = await admin
        .from('subscriptions')
        .select('enabled, stories_enabled, polls_enabled')
        .eq('user_id', userId)
        .single();
      expect(stored.error).toBeNull();
      expect(stored.data).toEqual({
        enabled: preference.stories || preference.polls,
        stories_enabled: preference.stories,
        polls_enabled: preference.polls,
      });
    }
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath('notification-preferences.png'),
      fullPage: true,
    });
    await page.goto('/journal');
    await expect(page.locator('h1')).toHaveText('Journal');
    await expect(page.locator('.page-intro')).toBeVisible();
    const journalBounds = (await page.locator('.page-intro').boundingBox())!;
    expect(settingsBounds.x).toBeCloseTo(journalBounds.x, 0);
    expect(settingsBounds.width).toBeCloseTo(journalBounds.width, 0);

    await expect(
      page.getByText('Stories in travel order.', { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText('Journal / Published records', { exact: true }),
    ).toHaveCount(0);
    const filters = page.getByRole('navigation', {
      name: 'Filter journal entries',
    });
    const travel = page.getByRole('heading', {
      name: `Filter travel ${suffix}`,
      exact: true,
    });
    const entry = page.getByRole('heading', {
      name: `Filter entry ${suffix}`,
      exact: true,
    });
    await expect(travel).toBeVisible();
    await expect(entry).toBeVisible();
    await page.waitForLoadState('networkidle');
    const filterRequests: string[] = [];
    const trackFilterRequest = (
      request: import('@playwright/test').Request,
    ) => {
      const url = new URL(request.url());
      if (url.pathname === '/journal' && request.headers().rsc === '1')
        filterRequests.push(url.search);
    };
    page.on('request', trackFilterRequest);
    await filters.getByRole('link', { name: 'Travels', exact: true }).click();
    await expect(page).toHaveURL('/journal?filter=travels');
    await expect(travel).toBeVisible();
    await expect(entry).toHaveCount(0);
    await filters.getByRole('link', { name: 'Thoughts', exact: true }).click();
    await expect(page).toHaveURL('/journal?filter=entries');
    await expect(entry).toBeVisible();
    await expect(travel).toHaveCount(0);
    expect(filterRequests).toEqual([]);
    page.off('request', trackFilterRequest);
    await page.reload();
    await expect(
      filters.getByRole('link', { name: 'Thoughts', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page.screenshot({
      path: testInfo.outputPath('journal-entry-filter.png'),
      fullPage: true,
    });
    await page.goBack();
    await expect(page).toHaveURL('/journal?filter=travels');
    await expect(travel).toBeVisible();
    await filters.getByRole('link', { name: 'All', exact: true }).click();
    await expect(travel).toBeVisible();
    await expect(entry).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.goto('/journal?filter=unexpected');
    await expect(travel).toBeVisible();
    await expect(entry).toBeVisible();
    await expect(
      filters.getByRole('link', { name: 'All', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
  } finally {
    if (postIds.length)
      expect(
        (await admin.from('posts').delete().in('id', postIds)).error,
      ).toBeNull();
    if (placeId)
      expect(
        (await admin.from('places').delete().eq('id', placeId)).error,
      ).toBeNull();
    expect((await admin.auth.admin.deleteUser(userId)).error).toBeNull();
  }
});
