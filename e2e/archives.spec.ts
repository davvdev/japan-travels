import { selectLanguage } from './language';
import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';
import { preserveCurrentPoll, expandHomePoll } from './poll-state';

test('admin can delete drafts and archives, while current polls stay visible after closing', async ({
  page,
  context,
  browser,
  isMobile,
}, testInfo) => {
  await installLocalMapStyle(context);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Archive tests require local Supabase.');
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
  const draftTitle = `Archive test draft ${suffix}`;
  const publishedTitle = `Archive test published ${suffix}`;
  const placeName = `Tokyo archive test ${suffix}`;
  const question = `Archive test poll ${suffix}`;
  const newerQuestion = `${question} newer`;
  const restorePoll = await preserveCurrentPoll();
  let placeId: string | undefined;
  let draftId: string | undefined;
  let publishedId: string | undefined;
  let observerId: string | undefined;
  try {
    await page.goto(
      `/auth/confirm?type=magiclink&token_hash=${link.properties!.hashed_token}`,
    );
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(page).toHaveURL('/');
    await page.goto('/admin/posts/new');
    await page.getByLabel('Story title').fill(draftTitle);
    await page.getByRole('button', { name: 'Create draft' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f-]+/);
    draftId = new URL(page.url()).pathname.split('/').at(-1)!;
    await page.goto('/admin/posts');
    await expect(page.getByRole('heading', { name: draftTitle })).toBeVisible();
    const draftCard = page
      .locator('.story-list-record')
      .filter({ hasText: draftTitle });
    await expect(
      draftCard.getByRole('button', { name: 'Publish', exact: true }),
    ).toBeVisible();
    await draftCard.getByRole('link', { name: 'Preview', exact: true }).click();
    await expect(page).toHaveURL(`/admin/posts/${draftId}/preview`);
    const previewToolbar = page.locator('.preview-toolbar');
    await expect(previewToolbar).toBeVisible();
    await expect(previewToolbar.locator('strong')).toBeVisible();
    const editLink = previewToolbar.getByRole('link', { name: 'Edit story' });
    await expect(editLink).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .include('.preview-toolbar')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    if (!isMobile) {
      await editLink.hover();
      await expect(editLink).toHaveCSS('color', 'rgb(255, 255, 255)');
    }
    await previewToolbar.screenshot({
      path: testInfo.outputPath('preview-toolbar.png'),
    });
    await editLink.click();
    await expect(page).toHaveURL(`/admin/posts/${draftId}`);
    await page.goto('/admin/posts');
    await draftCard.scrollIntoViewIfNeeded();
    const draftBox = await draftCard.boundingBox();
    // The space underneath/right of the controls is also part of the editor link.
    await draftCard.click({
      position: { x: draftBox!.width - 14, y: draftBox!.height - 14 },
    });
    await expect(page).toHaveURL(`/admin/posts/${draftId}`);
    await page.goto('/admin/posts');
    if (!isMobile) {
      await page.mouse.move(0, 0);
      const restingColour = await draftCard.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      await draftCard.hover({
        position: { x: draftBox!.width - 14, y: draftBox!.height - 14 },
      });
      await expect
        .poll(() =>
          draftCard.evaluate(
            (element) => getComputedStyle(element).backgroundColor,
          ),
        )
        .not.toBe(restingColour);
      await expect(draftCard.locator('.story-list-item')).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      );
      await expect(draftCard.locator('.story-list-item')).toHaveCSS(
        'box-shadow',
        'none',
      );
      await draftCard.screenshot({
        path: testInfo.outputPath('story-card-hover.png'),
      });
    }
    await draftCard.screenshot({ path: testInfo.outputPath('story-card.png') });
    expect(
      (
        await new AxeBuilder({ page })
          .include('.story-list-record')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    page.once('dialog', (dialog) => dialog.dismiss());
    await draftCard
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(page).toHaveURL('/admin/posts');
    page.once('dialog', (dialog) => dialog.accept());
    await draftCard
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(page).toHaveURL('/admin/posts?result=deleted');
    const noticeBox = await page.getByRole('status').boundingBox();
    const toolbarBox = await page.locator('.admin-page-actions').boundingBox();
    expect(
      toolbarBox!.y - noticeBox!.y - noticeBox!.height,
    ).toBeGreaterThanOrEqual(24);
    expect(
      (await admin.from('posts').select('id').eq('id', draftId)).data,
    ).toEqual([]);

    // Complete synthetic published story, without creating notification events
    // or sending fixture announcements to existing subscriptions.
    const place = await admin
      .from('places')
      .insert({
        name: placeName,
        slug: `archive-test-tokyo-${suffix}`,
        country_code: 'JP',
        region: 'Tokyo',
        created_by: actor,
        representative_latitude: 35.68,
        representative_longitude: 139.76,
      })
      .select('id')
      .single();
    expect(place.error).toBeNull();
    placeId = place.data!.id;
    const post = await admin
      .from('posts')
      .insert({
        title: publishedTitle,
        slug: `archive-test-story-${suffix}`,
        created_by: actor,
        updated_by: actor,
      })
      .select('id')
      .single();
    expect(post.error).toBeNull();
    publishedId = post.data!.id;
    const section = await admin
      .from('post_sections')
      .insert({
        post_id: publishedId,
        place_id: placeId,
        heading: 'Tokyo',
        anchor: 'tokyo',
        position: 0,
      })
      .select('id')
      .single();
    expect(section.error).toBeNull();
    const video = await admin.rpc('add_youtube_media', {
      p_actor_id: actor,
      p_section_id: section.data!.id,
      p_external_id: 'dQw4w9WgXcQ',
      p_start_seconds: 0,
      p_caption: '',
      p_alt_text: 'Synthetic archive test video',
    });
    expect(video.error).toBeNull();
    expect(
      (
        await admin
          .from('posts')
          .update({
            state: 'published',
            first_published_at: new Date().toISOString(),
          })
          .eq('id', publishedId)
      ).error,
    ).toBeNull();

    await page.goto(`/admin/posts/${publishedId}`);
    await expect(
      page.getByRole('button', { name: 'Delete', exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Archive', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Each city gets its own anchored section', {
        exact: false,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByText('Grouped by city suggestion', { exact: false }),
    ).toHaveCount(0);
    await page
      .getByText('Add an unlisted YouTube video', { exact: true })
      .click();
    const videoPanel = page.locator('.video-adder');
    const panelColour = await videoPanel.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(panelColour).toBe(
      await page
        .locator('.story-section-editor')
        .first()
        .evaluate((element) => getComputedStyle(element).backgroundColor),
    );
    await videoPanel.screenshot({
      path: testInfo.outputPath('youtube-panel.png'),
    });
    await page.goto('/admin/polls');
    await expect(page.getByLabel('Question')).not.toHaveAttribute(
      'placeholder',
    );
    await expect(
      page.getByLabel('A little context (optional)'),
    ).not.toHaveAttribute('placeholder');
    await page.getByLabel('Question').fill(question);
    await page.getByLabel('Option 1', { exact: true }).fill(placeName);
    await page
      .getByLabel('Option 2', { exact: true })
      .fill('A new destination');
    await expect(page.getByLabel('Close voting (optional)')).toHaveAttribute(
      'type',
      'date',
    );
    await page.getByLabel('Close voting (optional)').fill('2027-07-15');
    await page.getByRole('button', { name: 'Open poll', exact: true }).click();
    await expect(page.getByText('The destination poll is open.')).toBeVisible();
    const poll = await admin
      .from('polls')
      .select('id, closes_at')
      .eq('question', question)
      .single();
    expect(poll.error).toBeNull();
    expect(new Date(poll.data!.closes_at!).toISOString()).toBe(
      '2027-07-16T03:59:00.000Z',
    );
    expect(
      (
        await admin
          .from('poll_options')
          .select('place_id')
          .eq('poll_id', poll.data!.id)
          .eq('label', placeName)
          .single()
      ).data?.place_id,
    ).toBe(placeId);
    // Selecting an existing city preserves its ID, but a draft-only place
    // deliberately has no visitor link until a story is published.
    expect(
      (
        await admin
          .from('posts')
          .update({ state: 'draft' })
          .eq('id', publishedId)
      ).error,
    ).toBeNull();
    await page.goto('/');
    await expandHomePoll(page);
    const homePoll = page.locator('.home-poll').filter({ hasText: question });
    await expect(homePoll.getByRole('link', { name: placeName })).toHaveCount(
      0,
    );
    expect(
      (
        await admin
          .from('posts')
          .update({ state: 'published' })
          .eq('id', publishedId)
      ).error,
    ).toBeNull();
    await page.reload();
    await expandHomePoll(page);
    await expect(
      homePoll.getByRole('link', { name: placeName }),
    ).toHaveAttribute('href', `/places/archive-test-tokyo-${suffix}`);
    for (const [locale, badge] of [
      ['fr-CA', 'NOUVEAU'],
      ['ja', '新着'],
      ['en', 'NEW'],
    ]) {
      await selectLanguage(page, locale);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      const latestMarker = page
        .locator('.travel-marker--new')
        .filter({ hasText: placeName })
        .first();
      await expect(latestMarker.locator('.travel-marker__new')).toHaveText(
        badge,
      );
    }
    const latestMarker = page
      .locator('.travel-marker--new')
      .filter({ hasText: placeName })
      .first();
    await latestMarker.focus();
    await latestMarker.press('Enter');
    await expect(page.locator('.map-place-popup__new')).toBeVisible();
    await expect(
      page.locator('.travel-marker__new, .map-new-badge'),
    ).toHaveCount(0);
    await page.locator('.maplibregl-popup-close-button').click();
    await expandHomePoll(page);
    await homePoll.getByRole('link', { name: placeName }).click();
    await expect(page.locator('h1')).toHaveText(placeName);

    await page.goto('/admin/polls');
    const card = page.locator('.poll-admin-card').filter({
      has: page.getByRole('heading', { name: question, exact: true }),
    });
    await expect(card.getByRole('button', { name: 'Delete poll' })).toHaveCount(
      0,
    );
    await card.getByRole('button', { name: 'Close voting' }).click();
    await expect(page.getByText('Voting is now closed.')).toBeVisible();
    await page.goto('/');
    await expandHomePoll(page);
    await expect(homePoll).toBeVisible();
    await expect(homePoll.getByRole('radio').first()).toBeDisabled();
    await expect(homePoll.getByRole('button')).toHaveCount(0);
    const observerEmail = `archive-observer-${suffix}@example.test`;
    const observer = await admin.auth.admin.createUser({
      email: observerEmail,
      email_confirm: true,
    });
    expect(observer.error).toBeNull();
    observerId = observer.data.user!.id;
    const observerLink = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: observerEmail,
    });
    expect(observerLink.error).toBeNull();
    const observerContext = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      viewport: page.viewportSize()!,
      isMobile,
      hasTouch: isMobile,
    });
    try {
      await installLocalMapStyle(observerContext);
      const observerPage = await observerContext.newPage();
      await observerPage.goto(
        `/auth/confirm?type=magiclink&token_hash=${observerLink.data.properties!.hashed_token}`,
      );
      await observerPage
        .getByRole('button', { name: 'Continue to Life in Japan' })
        .click();
      await expect(observerPage).toHaveURL('/');
      await expandHomePoll(observerPage);
      const closed = observerPage
        .locator('.home-poll')
        .filter({ hasText: question });
      await expect(closed).toBeVisible();
      await expect(closed.getByText('0 votes · 0%')).toHaveCount(2);
      await expect(closed.getByRole('radio').first()).toBeDisabled();
      await expect(closed.getByRole('button')).toHaveCount(0);
    } finally {
      await observerContext.close();
    }
    await page.goto('/admin/polls');
    await card.getByRole('button', { name: 'Archive poll' }).click();
    await expect(card).toHaveCount(0);
    await page.goto('/');
    await expect(homePoll).toHaveCount(0);
    await page.goto('/admin/polls');
    await page
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    await card.getByRole('button', { name: 'Unarchive poll' }).click();
    await expect(
      card.getByRole('button', { name: 'Close voting' }),
    ).toBeVisible();
    await page.getByLabel('Question').fill(newerQuestion);
    await page.getByLabel('Option 1', { exact: true }).fill('Osaka');
    await page.getByLabel('Option 2', { exact: true }).fill('Kyoto');
    await page.getByRole('button', { name: 'Open poll', exact: true }).click();
    await expect(card).toHaveCount(0);
    await page
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    await expect(card).toBeVisible();
    await expect(
      card.getByRole('button', { name: 'Unarchive poll' }),
    ).toHaveCount(0);
    page.once('dialog', (dialog) => dialog.accept());
    await card.getByRole('button', { name: 'Delete poll' }).click();
    await expect(
      page.getByText('The poll and its votes were permanently deleted.'),
    ).toBeVisible();
    await expect(card).toHaveCount(0);

    await page.goto('/admin/posts');
    const storyCard = page
      .locator('.story-list-record')
      .filter({ hasText: publishedTitle });
    await expect(
      storyCard.getByRole('button', { name: 'Delete', exact: true }),
    ).toHaveCount(0);
    const box = await storyCard.boundingBox();
    const buttons = await storyCard.locator('.story-actions').boundingBox();
    expect(box).not.toBeNull();
    expect(buttons!.y - box!.y).toBeLessThan(30);
    expect(box!.x + box!.width - buttons!.x - buttons!.width).toBeLessThan(25);
    await storyCard
      .getByRole('button', { name: 'Archive', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: publishedTitle }),
    ).toHaveCount(0);
    await page
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    await expect(
      storyCard.getByRole('button', { name: 'Publish', exact: true }),
    ).toHaveCount(0);
    await storyCard
      .getByRole('button', { name: 'Unarchive', exact: true })
      .click();
    await expect(
      page.getByText('The story was restored as a draft.'),
    ).toBeVisible();
    await expect(
      storyCard.getByRole('button', { name: 'Delete', exact: true }),
    ).toBeVisible();
    await storyCard
      .getByRole('button', { name: 'Publish', exact: true })
      .click();
    await expect(page).toHaveURL('/admin/posts?result=published-again');
    await expect(
      storyCard.getByRole('button', { name: 'Delete', exact: true }),
    ).toHaveCount(0);
    await storyCard
      .getByRole('button', { name: 'Archive', exact: true })
      .click();
    await page
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    page.once('dialog', (dialog) => dialog.accept());
    await storyCard
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(page).toHaveURL('/admin/posts?result=deleted');
    expect(
      (await admin.from('posts').select('id').eq('id', publishedId)).data,
    ).toEqual([]);
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(audit.violations).toEqual([]);
    await page.goto('/admin/invitations');
    await expect(
      page.getByLabel('Email address', { exact: true }),
    ).not.toHaveAttribute('placeholder');
  } finally {
    const cleanup = await admin
      .from('polls')
      .delete()
      .in('question', [question, newerQuestion]);
    expect(cleanup.error).toBeNull();
    await restorePoll();
    if (observerId)
      expect((await admin.auth.admin.deleteUser(observerId)).error).toBeNull();
    for (const id of [draftId, publishedId])
      if (id)
        expect(
          (await admin.from('posts').delete().eq('id', id)).error,
        ).toBeNull();
    if (placeId)
      expect(
        (await admin.from('places').delete().eq('id', placeId)).error,
      ).toBeNull();
  }
});
