import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
} from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import exifr from 'exifr';
import sharp from 'sharp';
import AxeBuilder from '@axe-core/playwright';

import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';
import { preserveCurrentPoll, expandHomePoll } from './poll-state';

type MailpitSummary = {
  ID: string;
  Subject: string;
  To: Array<{ Address: string }>;
};

type MailpitList = {
  messages: MailpitSummary[];
};

type MailpitMessage = {
  HTML: string;
  ListUnsubscribe?: {
    Header: string;
    HeaderPost: string;
    Links: string[];
  };
};

async function publicationMessages(
  request: APIRequestContext,
  recipient: string,
  subject: string,
  excludedIds = new Set<string>(),
) {
  const response = await request.get('http://127.0.0.1:54324/api/v1/messages');
  const list = (await response.json()) as MailpitList;

  return list.messages.filter(
    (message) =>
      !excludedIds.has(message.ID) &&
      message.Subject === subject &&
      message.To.some((address) => address.Address === recipient),
  );
}

async function emailMessageIds(request: APIRequestContext, recipient: string) {
  const response = await request.get('http://127.0.0.1:54324/api/v1/messages');
  const list = (await response.json()) as MailpitList;

  return new Set(
    list.messages
      .filter((message) =>
        message.To.some((address) => address.Address === recipient),
      )
      .map((message) => message.ID),
  );
}

async function latestEmailLink(
  request: APIRequestContext,
  recipient: string,
  excludedIds = new Set<string>(),
) {
  let link: string | undefined;
  let messageId: string | undefined;

  await expect
    .poll(
      async () => {
        const listResponse = await request.get(
          'http://127.0.0.1:54324/api/v1/messages',
        );
        const list = (await listResponse.json()) as MailpitList;
        const summary = list.messages.find(
          (message) =>
            !excludedIds.has(message.ID) &&
            message.To.some((address) => address.Address === recipient),
        );

        if (!summary) {
          return false;
        }

        const messageResponse = await request.get(
          `http://127.0.0.1:54324/api/v1/message/${summary.ID}`,
        );
        const message = (await messageResponse.json()) as MailpitMessage;
        // The browser decodes HTML entities in hrefs; the API returns raw HTML.
        link = message.HTML.match(/href="([^"]+)"/)?.[1].replaceAll(
          '&amp;',
          '&',
        );
        messageId = summary.ID;
        return Boolean(link);
      },
      { timeout: 10_000 },
    )
    .toBe(true);

  if (!link || !messageId) {
    throw new Error(`No invitation link was found for ${recipient}.`);
  }

  return { id: messageId, link };
}

async function acceptInvite(
  browser: Browser,
  request: APIRequestContext,
  email: string,
) {
  const context = await browser.newContext();
  await installLocalMapStyle(context);
  const page = await context.newPage();
  // Mailpit's inbox is ephemeral across local-stack restarts. Existing users
  // can request a fresh link even when their original invitation is gone.
  const initialMessageIds = await emailMessageIds(request, email);
  if (initialMessageIds.size > 0) {
    const initialMessage = await latestEmailLink(request, email);
    await page.goto(initialMessage.link);
    if (new URL(page.url()).pathname === '/auth/confirm') {
      await page
        .getByRole('button', { name: 'Continue to Life in Japan' })
        .click();
      await page.waitForURL((url) => url.pathname !== '/auth/confirm');
    }
  }

  if (new URL(page.url()).pathname !== '/') {
    const existingMessageIds = await emailMessageIds(request, email);
    await page.goto('/login');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    const freshMessage = await latestEmailLink(
      request,
      email,
      existingMessageIds,
    );
    await page.goto(freshMessage.link);
    await page
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
  }

  await expect(
    page.getByRole('region', {
      name: 'Travel map',
      exact: true,
    }),
  ).toBeVisible({ timeout: 10_000 });
  return { context, page };
}

async function cleanupPublishingFixtures() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error('The browser test needs local Supabase configuration.');
  }

  const admin = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: testPosts } = await admin
    .from('posts')
    .select('id')
    .like('title', 'A Browser-Test Day in Nara %');

  if (testPosts && testPosts.length > 0) {
    await admin
      .from('posts')
      .delete()
      .in(
        'id',
        testPosts.map((post) => post.id),
      );
  }

  const { data: testPhotos } = await admin
    .from('media_ingests')
    .select(
      'id, original_storage_path, display_storage_path, thumbnail_storage_path',
    )
    .like('original_filename', 'nara-day-trip-%.jpg');

  for (const photo of testPhotos ?? []) {
    await admin.storage
      .from('media-originals')
      .remove([photo.original_storage_path]);
    const derivativePaths = [
      photo.display_storage_path,
      photo.thumbnail_storage_path,
    ].filter((path): path is string => Boolean(path));

    if (derivativePaths.length > 0) {
      await admin.storage.from('media-display').remove(derivativePaths);
    }

    await admin.from('media_ingests').delete().eq('id', photo.id);
  }
}

async function cleanupPollFixtures() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error('The browser test needs local Supabase configuration.');
  }

  const admin = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await admin
    .from('polls')
    .delete()
    .like('question', 'Browser poll:%');

  expect(error).toBeNull();
}

async function verifyDestinationPoll(
  adminPage: Awaited<ReturnType<typeof acceptInvite>>['page'],
  visitorPage: Awaited<ReturnType<typeof acceptInvite>>['page'],
  notification: { request: APIRequestContext; recipient: string },
) {
  const question = `Browser poll: where next ${Date.now()}?`;
  await cleanupPollFixtures();
  const restorePoll = await preserveCurrentPoll();
  try {
    await adminPage.goto('/admin/polls');
    await adminPage.getByLabel('Question').fill(question);
    await adminPage
      .getByLabel('Option 1', { exact: true })
      .fill('Nara day trip');
    await adminPage.getByLabel('Option 2', { exact: true }).fill('Kobe harbor');
    await expect(
      adminPage.getByLabel('Option 1', { exact: true }),
    ).not.toHaveAttribute('placeholder');
    await expect(adminPage.locator('.poll-builder select')).toHaveCount(0);
    await expect(adminPage.locator('.poll-location-picker')).toHaveCount(0);
    await adminPage.getByRole('button', { name: 'Open poll' }).click();
    await expect(
      adminPage.getByText('The destination poll is open.'),
    ).toBeVisible();

    await expect
      .poll(
        async () =>
          (
            await publicationMessages(
              notification.request,
              notification.recipient,
              `New poll on Life in Japan: ${question}`,
            )
          ).length,
        { timeout: 10_000 },
      )
      .toBe(1);

    await visitorPage.goto('/');
    await expandHomePoll(visitorPage);
    const visitorPoll = visitorPage.locator('.poll-card').filter({
      hasText: question,
    });
    await expect(visitorPoll.getByRole('link')).toHaveCount(0);
    await expect(visitorPoll).toBeVisible();
    const pollBounds = await visitorPage.locator('.home-polls').boundingBox();
    const mapBounds = await visitorPage.locator('.travel-map').boundingBox();
    expect(pollBounds!.x).toBeGreaterThanOrEqual(mapBounds!.x + 16);
    expect(pollBounds!.x + pollBounds!.width).toBeLessThanOrEqual(
      mapBounds!.x + mapBounds!.width - 16,
    );
    expect(pollBounds!.y + pollBounds!.height).toBeLessThanOrEqual(
      mapBounds!.y + mapBounds!.height - 16,
    );
    expect(
      (
        await new AxeBuilder({ page: visitorPage })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await visitorPoll.getByRole('radio', { name: /Nara day trip/i }).check();
    await visitorPoll.getByRole('button', { name: 'Cast my vote' }).click();
    await expect(
      visitorPage.getByText(
        'Your choice is recorded. You can change it while voting is open.',
      ),
    ).toBeVisible();

    const updatedVisitorPoll = visitorPage.locator('.poll-card').filter({
      hasText: question,
    });
    await expect(updatedVisitorPoll.getByText('1 vote · 100%')).toBeVisible();
    await updatedVisitorPoll
      .getByRole('radio', { name: /Kobe harbor/i })
      .check();
    await updatedVisitorPoll
      .getByRole('button', { name: 'Change my vote' })
      .click();
    await expect(
      visitorPage
        .locator('.poll-card')
        .filter({ hasText: question })
        .getByRole('radio', { name: /Kobe harbor/i }),
    ).toBeChecked();

    await adminPage.goto('/admin/polls');
    const adminPoll = adminPage.locator('.poll-admin-card').filter({
      hasText: question,
    });
    await expect(adminPoll.getByText('1 total votes')).toBeVisible();
    await adminPoll.getByRole('button', { name: 'Close voting' }).click();
    await expect(adminPage.getByText('Voting is now closed')).toBeVisible();

    await visitorPage.goto('/');
    await expandHomePoll(visitorPage);
    const closedPoll = visitorPage.locator('.poll-card').filter({
      hasText: question,
    });
    await expect(closedPoll).toBeVisible();
    await expect(closedPoll.getByRole('radio').first()).toBeDisabled();
    await expect(closedPoll.getByRole('button')).toHaveCount(0);

    await adminPage.goto('/admin/polls');
    await adminPage
      .locator('.poll-admin-card')
      .filter({ hasText: question })
      .getByRole('button', { name: 'Archive poll' })
      .click();
    await expect(
      adminPage.getByText('The poll was moved into the archive.'),
    ).toBeVisible();
    await expect(
      adminPage.locator('.poll-admin-card').filter({ hasText: question }),
    ).toHaveCount(0);
    await adminPage
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    await adminPage
      .locator('.poll-admin-card')
      .filter({ hasText: question })
      .getByRole('button', { name: 'Unarchive poll', exact: true })
      .click();
    await expect(
      adminPage.getByText(
        'The poll is open again. The previous current poll was archived.',
      ),
    ).toBeVisible();
    expect(
      await publicationMessages(
        notification.request,
        notification.recipient,
        `New poll on Life in Japan: ${question}`,
      ),
    ).toHaveLength(1);
    const restoredPoll = adminPage
      .locator('.poll-admin-card')
      .filter({ hasText: question });
    await expect(restoredPoll.getByText('1 total votes')).toBeVisible();
    await expect(
      restoredPoll.getByRole('button', { name: 'Archive poll' }),
    ).toBeVisible();
    await visitorPage.goto('/');
    await expect(
      visitorPage.locator('.poll-card').filter({ hasText: question }),
    ).toBeVisible();

    const secondQuestion = `${question} second`;
    await adminPage.getByLabel('Question').fill(secondQuestion);
    await adminPage.getByLabel('Option 1', { exact: true }).fill('Tokyo');
    await adminPage.getByLabel('Option 2', { exact: true }).fill('Osaka');
    await adminPage
      .getByRole('button', { name: 'Open poll', exact: true })
      .click();
    await expect(
      adminPage.getByText('The destination poll is open.'),
    ).toBeVisible();
    const firstPoll = adminPage.locator('.poll-admin-card').filter({
      has: adminPage.getByRole('heading', { name: question, exact: true }),
    });
    await expect(firstPoll).toHaveCount(0);
    await adminPage
      .getByRole('link', { name: 'Show archives', exact: true })
      .click();
    await expect(
      firstPoll.getByRole('button', { name: 'Unarchive poll' }),
    ).toHaveCount(0);
    await expect(
      firstPoll.getByRole('button', { name: 'Delete poll' }),
    ).toBeVisible();
    const secondPoll = adminPage.locator('.poll-admin-card').filter({
      has: adminPage.getByRole('heading', {
        name: secondQuestion,
        exact: true,
      }),
    });
    await expect(
      secondPoll.getByRole('button', { name: 'Archive poll' }),
    ).toBeVisible();
    await visitorPage.goto('/');
    await expect(visitorPage.locator('.poll-card')).toHaveCount(1);
    await expect(
      visitorPage
        .locator('.poll-card')
        .getByRole('heading', { name: secondQuestion, exact: true }),
    ).toBeVisible();
  } finally {
    await cleanupPollFixtures();
    await restorePoll();
  }
}

async function verifyPhotoIntake(
  page: Awaited<ReturnType<typeof acceptInvite>>['page'],
) {
  const filename = `nara-day-trip-${Date.now()}.jpg`;
  const photo = await sharp({
    create: {
      width: 800,
      height: 1600,
      channels: 3,
      background: { r: 230, g: 184, b: 193 },
    },
  })
    .jpeg({ quality: 92 })
    .withExif({
      IFD0: { Make: 'Japan Travels browser test' },
      IFD2: {
        DateTimeOriginal: '2026:04:12 10:30:15',
        OffsetTimeOriginal: '+09:00',
      },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '34/1 41/1 636/100',
        GPSLongitudeRef: 'E',
        GPSLongitude: '135/1 48/1 1728/100',
      },
    })
    .toBuffer();

  const storyTitle = `A Browser-Test Day in Nara ${Date.now()}`;
  await page.goto('/admin/posts/new');
  await page.getByLabel('Story title').fill(storyTitle);
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: storyTitle })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: filename,
    mimeType: 'image/jpeg',
    buffer: photo,
  });
  await page.getByRole('button', { name: 'Upload 1 photo' }).click();
  await expect(page.getByText('Ready to add to this story')).toBeVisible({
    timeout: 30_000,
  });

  const storyUrl = page.url();
  const mediaCard = page
    .locator('.intake-photo-card')
    .filter({ hasText: filename });
  await expect(mediaCard).toBeVisible();
  await mediaCard.getByText('Correct photo location', { exact: true }).click();
  await expect(mediaCard.getByLabel('City')).toHaveValue('Nara');
  await expect
    .poll(() =>
      mediaCard
        .locator('img')
        .evaluate((image: HTMLImageElement) =>
          image.complete ? image.naturalWidth : 0,
        ),
    )
    .toBeGreaterThan(0);
  await mediaCard.getByLabel('Region / prefecture').fill('Nara Prefecture');
  await mediaCard.getByRole('button', { name: 'Save location' }).click();
  await expect(
    page.getByText('The city suggestion was corrected.'),
  ).toBeVisible();
  await expect(mediaCard.getByLabel('City')).toHaveValue('Nara');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error('The browser test needs local Supabase configuration.');
  }

  const admin = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: job, error: jobError } = await admin
    .from('media_ingests')
    .select('*')
    .eq('original_filename', filename)
    .single();

  expect(jobError).toBeNull();
  expect(job?.state).toBe('ready');
  expect(job?.original_deleted_at).toBeTruthy();
  expect(job?.suggested_city).toBe('Nara');
  expect(job?.suggested_region).toBe('Nara Prefecture');
  expect(job?.suggestion_source).toBe('manual');
  expect(job?.exact_latitude).toBeCloseTo(34.6851, 3);

  if (!job?.display_storage_path) {
    throw new Error('The processed display path was not recorded.');
  }

  const originalDownload = await admin.storage
    .from('media-originals')
    .download(job.original_storage_path);
  expect(originalDownload.error).toBeTruthy();

  const displayDownload = await admin.storage
    .from('media-display')
    .download(job.display_storage_path);
  expect(displayDownload.error).toBeNull();

  if (!displayDownload.data) {
    throw new Error('The processed display file could not be downloaded.');
  }

  const display = Buffer.from(await displayDownload.data.arrayBuffer());
  const metadata = await sharp(display).metadata();
  expect(metadata.exif).toBeUndefined();
  expect(metadata.xmp).toBeUndefined();
  expect(await exifr.gps(display).catch(() => undefined)).toBeUndefined();

  return { filename, ingestId: job.id, storyTitle, storyUrl };
}

async function verifyPublishing(
  page: Awaited<ReturnType<typeof acceptInvite>>['page'],
  photo: Awaited<ReturnType<typeof verifyPhotoIntake>>,
  notification: {
    existingMessageIds: Set<string>;
    recipient: string;
    request: APIRequestContext;
    visitorPage: Awaited<ReturnType<typeof acceptInvite>>['page'];
  },
) {
  const unique = Date.now();
  const storyTitle = photo.storyTitle;
  const sectionHeading = `Nara Morning ${unique}`;

  await page.goto(photo.storyUrl);
  await expect(page.getByRole('heading', { name: storyTitle })).toBeVisible();

  const suggestedGroup = page
    .locator('.intake-group')
    .filter({ hasText: photo.filename });
  await suggestedGroup
    .getByRole('button', { name: 'Start a Nara section' })
    .click();
  await expect(
    page.getByText('A section was created from the photo’s city suggestion.'),
  ).toBeVisible();

  const sectionEditor = page.locator('.story-section-editor').first();
  await sectionEditor
    .getByLabel('Heading', { exact: true })
    .fill(sectionHeading);
  await sectionEditor
    .getByLabel('Written notes optional')
    .fill('Deer, temple paths, and a quiet start to the day.');
  await sectionEditor.getByRole('button', { name: 'Save section' }).click();
  await expect(page.getByText('The story section was saved.')).toBeVisible();

  const locationPicker = page.locator('.section-location-picker').first();
  await locationPicker.getByRole('button', { name: 'Remove' }).click();
  await expect(
    page.getByText('The section location was removed.'),
  ).toBeVisible();
  await locationPicker.getByLabel('Search any city').fill('Nara');
  await expect(
    locationPicker.getByRole('button', { name: /Nara, Nara, Japan/ }),
  ).toBeVisible();
  await expect(
    locationPicker.locator('.location-search-results button').first(),
  ).toHaveCSS('background-color', 'rgb(37, 44, 52)');
  await locationPicker
    .getByRole('button', { name: /Nara, Nara, Japan/ })
    .click();
  await expect(
    page.getByText('The city was added to this story section.'),
  ).toBeVisible();

  const intakePhoto = page
    .locator('.intake-photo-card')
    .filter({ hasText: photo.filename });
  await expect(intakePhoto).toBeVisible();
  await intakePhoto
    .getByLabel('Alt text')
    .fill('A pastel test photograph representing a morning in Nara.');
  await intakePhoto
    .getByLabel('Caption optional')
    .fill('A browser-test caption.');
  await intakePhoto.getByRole('button', { name: 'Attach photo' }).click();
  await expect(
    page.getByText(
      'The photo was attached and its temporary precise GPS was removed.',
    ),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Preview story' }).click();
  await expect(page.getByText('Story preview')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: sectionHeading }),
  ).toBeVisible();
  await expect(page.getByText('A browser-test caption.')).toBeVisible();
  const previewPhoto = page.locator('.story-preview__figure--photo img');
  const [photoBox, viewport] = await Promise.all([
    previewPhoto.boundingBox(),
    Promise.resolve(page.viewportSize()),
  ]);
  expect(photoBox).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(photoBox!.height).toBeLessThanOrEqual(viewport!.height * 0.8);
  await page.getByRole('link', { name: 'Edit story', exact: true }).click();

  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(
    page.getByText(
      'The story is published. Its one-time publication event was created.',
    ),
  ).toBeVisible();

  const publicationSubject = `New on Life in Japan: ${storyTitle}`;
  let capturedMessage: MailpitSummary | undefined;
  await expect
    .poll(
      async () => {
        const messages = await publicationMessages(
          notification.request,
          notification.recipient,
          publicationSubject,
          notification.existingMessageIds,
        );
        capturedMessage = messages[0];
        return messages.length;
      },
      { timeout: 10_000 },
    )
    .toBe(1);

  if (!capturedMessage) {
    throw new Error('The publication email was not captured by Mailpit.');
  }

  const capturedResponse = await notification.request.get(
    `http://127.0.0.1:54324/api/v1/message/${capturedMessage.ID}`,
  );
  const captured = (await capturedResponse.json()) as MailpitMessage;
  const emailLinks = [...captured.HTML.matchAll(/href="([^"]+)"/g)].map(
    (match) => match[1],
  );
  const unsubscribeLink = emailLinks.find((link) =>
    link.includes('/unsubscribe?token='),
  );
  const oneClickUnsubscribeLink = captured.ListUnsubscribe?.Links.find((link) =>
    link.includes('/api/unsubscribe?token='),
  );

  const applicationOrigin = (
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  ).replace(/\/$/, '');
  expect(emailLinks).toContain(
    `${applicationOrigin}/journal/${storyTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}`,
  );
  expect(unsubscribeLink).toBeTruthy();
  expect(captured.ListUnsubscribe?.HeaderPost).toBe(
    'List-Unsubscribe=One-Click',
  );
  expect(oneClickUnsubscribeLink).toBeTruthy();

  const oneClickResponse = await notification.request.post(
    oneClickUnsubscribeLink!,
  );
  expect(oneClickResponse.status()).toBe(200);
  expect(await oneClickResponse.json()).toEqual({ unsubscribed: true });

  await notification.visitorPage.goto(unsubscribeLink!);
  await expect(
    notification.visitorPage.getByRole('heading', {
      name: 'Stop story and poll emails?',
    }),
  ).toBeVisible();
  await notification.visitorPage
    .getByRole('button', { name: 'Turn off email updates' })
    .click();
  await expect(
    notification.visitorPage.getByRole('heading', {
      name: 'Email updates are off.',
    }),
  ).toBeVisible();
  await notification.visitorPage.goto('/');
  await expect(
    notification.visitorPage.getByRole('region', {
      name: 'Travel map',
      exact: true,
    }),
  ).toBeVisible();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error('The browser test needs local Supabase configuration.');
  }

  const admin = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: story, error: storyError } = await admin
    .from('posts')
    .select('id, state, slug')
    .eq('title', storyTitle)
    .single();

  expect(storyError).toBeNull();
  expect(story?.state).toBe('published');

  await page.goto('/');
  const map = page.getByRole('region', {
    name: 'Travel map',
    exact: true,
  });
  // Every destination retains its own independently selectable label.
  const marker = map.getByRole('button', { name: /\bNara\b/ }).first();
  await expect(marker.locator('.travel-marker__new')).toHaveText('NEW');
  await marker.focus();
  await marker.press('Enter');
  await expect(
    map.getByRole('link', { name: `Read ${storyTitle}` }),
  ).toBeVisible();
  const search = page.getByRole('searchbox', {
    name: 'Search published places',
  });
  await search.fill('Nara');
  await page
    .locator('.map-search__results')
    .getByRole('button')
    .first()
    .click();
  await expect
    .poll(async () => Number(await map.getAttribute('data-zoom')))
    .toBeGreaterThanOrEqual(9);
  await map.getByRole('link', { name: 'View stories from Nara →' }).click();
  await expect(page).toHaveURL(/\/places\//);
  await expect(
    page.getByRole('heading', { name: 'Nara', exact: true }),
  ).toBeVisible();

  const anchoredStoryLink = page.getByRole('link', {
    name: `Read ${storyTitle} from Nara →`,
  });
  await expect(anchoredStoryLink).toHaveAttribute(
    'href',
    new RegExp(`^/journal/${story!.slug}#`),
  );
  await anchoredStoryLink.click();
  await expect(page).toHaveURL(new RegExp(`/journal/${story!.slug}#`));
  await expect(page.getByRole('heading', { name: storyTitle })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: sectionHeading }),
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
      .violations,
  ).toEqual([]);
  await expect(page.getByText('A browser-test caption.')).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('.visitor-story .story-preview__figure--photo img')
        .evaluate((image: HTMLImageElement) =>
          image.complete ? image.naturalWidth : 0,
        ),
    )
    .toBeGreaterThan(0);

  await page.goto('/journal');
  await expect(
    page.getByRole('link', { name: storyTitle, exact: true }).first(),
  ).toBeVisible();
  await page.goto(`/admin/posts/${story!.id}`);

  const { data: consumedPhoto, error: consumedPhotoError } = await admin
    .from('media_ingests')
    .select('attached_media_id, consumed_at, exact_latitude, exact_longitude')
    .eq('id', photo.ingestId)
    .single();

  expect(consumedPhotoError).toBeNull();
  expect(consumedPhoto?.attached_media_id).toBeTruthy();
  expect(consumedPhoto?.consumed_at).toBeTruthy();
  expect(consumedPhoto?.exact_latitude).toBeNull();
  expect(consumedPhoto?.exact_longitude).toBeNull();

  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(
    page.getByText('The story was moved into the archive.'),
  ).toBeVisible();
  await page.goto(`/admin/posts/${story!.id}`);
  await page.getByRole('button', { name: 'Unarchive', exact: true }).click();
  await expect(
    page.getByText('The story was restored as a draft.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(
    page.getByText(
      'The story is published again. No second publication event was created.',
    ),
  ).toBeVisible();

  const { count: eventCount, error: eventError } = await admin
    .from('publication_events')
    .select('id', { count: 'exact', head: true })
    .eq('post_id', story!.id);

  expect(eventError).toBeNull();
  expect(eventCount).toBe(1);

  const { count: deliveryCount, error: deliveryError } = await admin
    .from('email_deliveries')
    .select('id', { count: 'exact', head: true })
    .eq(
      'publication_event_id',
      (
        await admin
          .from('publication_events')
          .select('id')
          .eq('post_id', story!.id)
          .single()
      ).data!.id,
    )
    .eq('recipient_email', notification.recipient);

  expect(deliveryError).toBeNull();
  expect(deliveryCount).toBe(1);
  expect(
    await publicationMessages(
      notification.request,
      notification.recipient,
      publicationSubject,
      notification.existingMessageIds,
    ),
  ).toHaveLength(1);

  const { data: subscription, error: subscriptionError } = await admin
    .from('subscriptions')
    .select('enabled')
    .eq(
      'user_id',
      (
        await admin
          .from('profiles')
          .select('id')
          .eq('email', notification.recipient)
          .single()
      ).data!.id,
    )
    .single();
  expect(subscriptionError).toBeNull();
  expect(subscription?.enabled).toBe(false);

  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(
    page.getByText('The story was moved into the archive.'),
  ).toBeVisible();
  await page.goto(`/admin/posts/${story!.id}`);
  const attachedMedia = page.locator('.attached-media-card');
  await attachedMedia
    .getByRole('button', { name: 'Remove from story' })
    .click();
  await expect(
    page.getByText('The media item was removed from the story.'),
  ).toBeVisible();

  const returnedPhoto = page.locator('.intake-photo-card').filter({
    hasText: photo.filename,
  });
  await expect(returnedPhoto).toBeVisible();
  await returnedPhoto
    .getByRole('button', { name: 'Remove photo', exact: true })
    .click();
  await expect(
    page.getByText('The photo and all of its private files were removed.'),
  ).toBeVisible();

  await admin.from('posts').delete().eq('id', story!.id);
}

test('admin can invite and revoke a visitor without granting admin access', async ({
  browser,
  request,
  isMobile,
}) => {
  test.setTimeout(60_000);
  test.skip(
    Boolean(isMobile),
    'The stateful access flow runs once in Chromium.',
  );

  const adminEmail = 'admin@example.test';
  const visitorEmail = 'friend@example.test';
  const admin = await acceptInvite(browser, request, adminEmail);

  await expect(admin.page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await admin.page.getByRole('link', { name: 'Admin' }).click();
  await cleanupPublishingFixtures();
  const photo = await verifyPhotoIntake(admin.page);
  await admin.page.goto('/admin');
  await admin.page.getByRole('link', { name: 'Invitations' }).click();
  await admin.page.getByLabel('Email address').fill(visitorEmail);
  await admin.page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(
    admin.page.getByText(
      'Invitation sent. Ask them to check their inbox and spam folder.',
    ),
  ).toBeVisible();

  const visitor = await acceptInvite(browser, request, visitorEmail);
  await expect(visitor.page.getByRole('link', { name: 'Admin' })).toHaveCount(
    0,
  );

  const adminResponse = await visitor.page.goto('/admin');
  expect(adminResponse?.status()).toBe(404);

  await visitor.page.goto('/settings');
  await visitor.page.locator('input[name="stories"]').check();
  await visitor.page.locator('input[name="polls"]').check();
  await visitor.page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(visitor.page.getByRole('status')).toHaveText(
    'Your notification preferences have been saved.',
  );

  await verifyDestinationPoll(admin.page, visitor.page, {
    request,
    recipient: visitorEmail,
  });

  const existingMessageIds = await emailMessageIds(request, visitorEmail);
  await verifyPublishing(admin.page, photo, {
    existingMessageIds,
    recipient: visitorEmail,
    request,
    visitorPage: visitor.page,
  });

  await admin.page.goto('/admin/invitations');
  const visitorRow = admin.page
    .getByRole('row')
    .filter({ hasText: visitorEmail });
  await visitorRow.getByRole('button', { name: 'Revoke' }).click();
  await expect(
    admin.page.getByText('Access was revoked immediately for future requests.'),
  ).toBeVisible();

  await visitor.page.goto('/');
  await expect(visitor.page).toHaveURL(/\/login\?reason=access$/);
  await expect(
    visitor.page.getByText('This account does not currently have access.'),
  ).toBeVisible();

  await admin.context.close();
  await visitor.context.close();
});
