import { createHash, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test('joined photo reads preserve published bytes and deny draft, archived and revoked access', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(60_000);
  await installLocalMapStyle(context);
  await context.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({ body: '' }),
  );
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Media fixtures must stay local.');
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: owner } = await admin
    .from('profiles')
    .select('id,email')
    .eq('role', 'admin')
    .single();
  const suffix = randomUUID();
  const email = `media-access-${suffix}@example.test`;
  const { data: account, error: accountError } =
    await admin.auth.admin.createUser({ email, email_confirm: true });
  expect(accountError).toBeNull();
  const viewerId = account.user!.id;
  const posts: string[] = [],
    ingests: string[] = [],
    paths: string[] = [];
  const bytes = await sharp({
    create: { width: 16, height: 10, channels: 3, background: '#769175' },
  })
    .webp()
    .toBuffer();
  const checksum = createHash('sha256').update(bytes).digest('hex');
  const prefix = `private-media-check/${suffix}`;
  const publishedSlug = `media-check-${suffix}`;
  let publishedMedia = '',
    draftMedia = '';
  let adminContext: Awaited<ReturnType<typeof browser.newContext>> | undefined;
  async function signIn(target: Page, address: string) {
    const { data, error } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: address,
    });
    expect(error).toBeNull();
    await target.goto(
      `/auth/confirm?type=magiclink&token_hash=${data.properties!.hashed_token}`,
    );
    await target
      .getByRole('button', { name: 'Continue to Life in Japan' })
      .click();
    await expect(target).toHaveURL('/');
  }
  try {
    for (const state of ['published', 'draft'] as const) {
      const { data: post, error: postError } = await admin
        .from('posts')
        .insert({
          title: `Media check ${state}`,
          slug:
            state === 'published' ? publishedSlug : `draft-${publishedSlug}`,
          state,
          first_published_at:
            state === 'published' ? new Date().toISOString() : null,
          created_by: owner!.id,
          updated_by: owner!.id,
        })
        .select('id')
        .single();
      expect(postError).toBeNull();
      posts.push(post!.id);
      const { data: section, error: sectionError } = await admin
        .from('post_sections')
        .insert({
          post_id: post!.id,
          heading: 'Media section',
          body: 'Story words remain intact.',
          position: 0,
          anchor: 'media-section',
        })
        .select('id')
        .single();
      expect(sectionError).toBeNull();
      const { data: media, error: mediaError } = await admin
        .from('media')
        .insert({
          section_id: section!.id,
          kind: 'photo',
          position: 0,
          alt_text: 'A green test photograph',
          caption: 'Photo caption remains intact.',
        })
        .select('id')
        .single();
      expect(mediaError).toBeNull();
      if (state === 'published') publishedMedia = media!.id;
      else draftMedia = media!.id;
      const display = `${prefix}/${state}/display.webp`,
        thumbnail = `${prefix}/${state}/thumbnail.webp`;
      for (const path of [display, thumbnail]) {
        expect(
          (
            await admin.storage
              .from('media-display')
              .upload(path, bytes, { contentType: 'image/webp' })
          ).error,
        ).toBeNull();
        paths.push(path);
      }
      const { data: ingest, error: ingestError } = await admin
        .from('media_ingests')
        .insert({
          uploaded_by: owner!.id,
          original_filename: 'local-test.webp',
          original_storage_path: `${prefix}/${state}/original.webp`,
          declared_mime_type: 'image/webp',
          size_bytes: bytes.length,
          state: 'ready',
          display_storage_path: display,
          thumbnail_storage_path: thumbnail,
          checksum_sha256: checksum,
          width: 16,
          height: 10,
          original_deleted_at: new Date().toISOString(),
          processed_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      expect(ingestError).toBeNull();
      ingests.push(ingest!.id);
      expect(
        (
          await admin.from('photo_assets').insert({
            media_id: media!.id,
            ingest_id: ingest!.id,
            display_storage_path: display,
            thumbnail_storage_path: thumbnail,
            width: 16,
            height: 10,
            checksum_sha256: checksum,
          })
        ).error,
      ).toBeNull();
      if (state === 'published') {
        const { data: video, error: videoError } = await admin
          .from('media')
          .insert({
            section_id: section!.id,
            kind: 'video',
            position: 1,
            alt_text: 'A test video',
            caption: 'Video caption remains intact.',
          })
          .select('id')
          .single();
        expect(videoError).toBeNull();
        expect(
          (
            await admin.from('video_assets').insert({
              media_id: video!.id,
              provider: 'youtube',
              external_id: 'aqz-KE-bpKQ',
              start_seconds: 12,
            })
          ).error,
        ).toBeNull();
        expect(
          (
            await admin.from('media').insert({
              section_id: section!.id,
              kind: 'photo',
              position: 2,
              caption: 'An assetless caption remains intact.',
            })
          ).error,
        ).toBeNull();
      }
    }
    await signIn(page, email);
    const response = await page.goto(`/journal/${publishedSlug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Media check published',
    );
    await expect(page.getByText('Story words remain intact.')).toBeVisible();
    for (const text of [
      'Photo caption remains intact.',
      'Video caption remains intact.',
      'An assetless caption remains intact.',
    ])
      await expect(page.getByText(text)).toBeVisible();
    await expect(
      page.getByRole('img', { name: 'A green test photograph' }),
    ).toBeVisible();
    await expect(page.locator('iframe')).toHaveAttribute(
      'src',
      /aqz-KE-bpKQ.*start=12/,
    );
    expect(await response!.text()).not.toContain(prefix);
    for (const size of ['display', 'thumbnail']) {
      const photo = await page.request.get(
        `/api/media/${publishedMedia}?size=${size}`,
      );
      expect(photo.status()).toBe(200);
      expect(photo.headers()['content-type']).toBe('image/webp');
      expect(photo.headers()['cache-control']).toBe('private, no-store');
      expect((await photo.body()).equals(bytes)).toBe(true);
      expect(
        (
          await page.request.get(`/api/media/${draftMedia}?size=${size}`)
        ).status(),
      ).toBe(404);
    }
    adminContext = await browser.newContext();
    await installLocalMapStyle(adminContext);
    const adminPage = await adminContext.newPage();
    await adminContext.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({ body: '' }),
    );
    await signIn(adminPage, owner!.email);
    await adminPage.goto(`/admin/posts/${posts[0]}`);
    await expect(adminPage.getByLabel('Story title')).toHaveValue(
      'Media check published',
    );
    const attached = adminPage.locator('.attached-media-card');
    await expect(attached).toHaveCount(3);
    await expect(
      attached.nth(0).locator('textarea[name="caption"]'),
    ).toHaveValue('Photo caption remains intact.');
    await expect(attached.nth(0).locator('img')).toHaveAttribute('width', '16');
    await expect(attached.nth(1).locator('iframe')).toHaveAttribute(
      'src',
      /aqz-KE-bpKQ.*start=12/,
    );
    await expect(attached.nth(2)).toContainText('Incomplete');
    await adminPage.goto(`/admin/posts/${posts[0]}/preview`);
    for (const caption of [
      'Photo caption remains intact.',
      'Video caption remains intact.',
      'An assetless caption remains intact.',
    ])
      await expect(adminPage.getByText(caption)).toBeVisible();
    await expect(
      adminPage.getByRole('img', { name: 'A green test photograph' }),
    ).toBeVisible();
    await expect(adminPage.locator('iframe')).toHaveAttribute(
      'src',
      /aqz-KE-bpKQ.*start=12/,
    );
    expect(
      (
        await adminPage.request.get(`/api/media/${draftMedia}?size=display`)
      ).status(),
    ).toBe(404);
    expect(
      (
        await admin
          .from('posts')
          .update({ state: 'draft', archived_at: new Date().toISOString() })
          .eq('id', posts[0])
      ).error,
    ).toBeNull();
    for (const request of [page.request, adminPage.request])
      expect(
        (
          await request.get(`/api/media/${publishedMedia}?size=display`)
        ).status(),
      ).toBe(404);
    expect(
      (
        await admin
          .from('posts')
          .update({ state: 'published', archived_at: null })
          .eq('id', posts[0])
      ).error,
    ).toBeNull();
    expect(
      (
        await page.request.get(`/api/media/${publishedMedia}?size=display`)
      ).status(),
    ).toBe(200);
    expect(
      (
        await admin
          .from('profiles')
          .update({ access_status: 'revoked' })
          .eq('id', viewerId)
      ).error,
    ).toBeNull();
    expect(
      (
        await page.request.get(`/api/media/${publishedMedia}?size=display`, {
          maxRedirects: 0,
        })
      ).status(),
    ).toBe(401);
    const anonymous = await browser.newContext();
    try {
      expect(
        (
          await anonymous.request.get(
            `/api/media/${publishedMedia}?size=display`,
            { maxRedirects: 0 },
          )
        ).status(),
      ).toBe(307);
    } finally {
      await anonymous.close();
    }
  } finally {
    await adminContext?.close();
    const errors = [];
    if (posts.length)
      errors.push((await admin.from('posts').delete().in('id', posts)).error);
    if (ingests.length)
      errors.push(
        (await admin.from('media_ingests').delete().in('id', ingests)).error,
      );
    if (paths.length)
      errors.push(
        (await admin.storage.from('media-display').remove(paths)).error,
      );
    errors.push((await admin.auth.admin.deleteUser(viewerId)).error);
    expect(errors.every((error) => error === null)).toBe(true);
  }
});
