import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import type { Database } from '../src/lib/supabase/database.types';
import { installLocalMapStyle } from './map-fixture';

test.beforeEach(async ({ context }) => {
  await installLocalMapStyle(context);
});

function accessibilityAudit(page: Page) {
  return new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']);
}

function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!url || !['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Privacy tests only run against local Supabase.');
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  return {
    admin: createClient<Database>(
      url,
      process.env.SUPABASE_SECRET_KEY!,
      options,
    ),
    anon: createClient<Database>(
      url,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      options,
    ),
  };
}

async function signIn(page: Page, email: string) {
  const { data, error } = await clients().admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  expect(error).toBeNull();
  await page.goto(
    `/auth/confirm?type=magiclink&token_hash=${data.properties!.hashed_token}`,
  );
  await page.getByRole('button', { name: 'Continue to Life in Japan' }).click();
  await expect(page).toHaveURL('/');
}

test('Android-sized administrator can upload a large photo batch with metadata on and off', async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(
    !isMobile,
    'The authoring lifecycle already covers desktop photo uploads.',
  );
  const { admin } = clients();
  await signIn(page, process.env.ADMIN_EMAIL ?? 'admin@example.test');
  const suffix = Date.now();
  const names = [
    `android-check-gps-${suffix}.jpg`,
    `android-check-no-gps-${suffix}.jpg`,
  ];
  const base = () =>
    sharp({
      create: {
        width: 4000,
        height: 3000,
        channels: 3,
        background: { r: 210, g: 190, b: 150 },
      },
    }).jpeg();
  const tagged = await base()
    .withExif({
      IFD0: { Make: 'Android-sized browser fixture' },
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
  const withoutMetadata = await base().toBuffer();
  let postId: string | undefined;
  try {
    await page.goto('/admin/posts/new');
    await page.getByLabel('Story title').fill(`Android upload check ${suffix}`);
    await page.getByRole('button', { name: 'Create draft' }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f-]+/);
    postId = new URL(page.url()).pathname.split('/').at(-1);
    await page.locator('input[type="file"]').setInputFiles([
      { name: names[0], mimeType: 'image/jpeg', buffer: tagged },
      { name: names[1], mimeType: 'image/jpeg', buffer: withoutMetadata },
    ]);
    await page.getByRole('button', { name: 'Upload 2 photos' }).click();
    await expect(page.getByText('Ready to add to this story')).toHaveCount(2, {
      timeout: 30000,
    });
    const gpsCard = page
      .locator('.intake-photo-card')
      .filter({ hasText: names[0] });
    const noGpsCard = page
      .locator('.intake-photo-card')
      .filter({ hasText: names[1] });
    await gpsCard.getByText('Correct photo location', { exact: true }).click();
    await noGpsCard
      .getByText('Correct photo location', { exact: true })
      .click();
    await expect(gpsCard.getByLabel('City', { exact: true })).toHaveValue(
      'Nara',
    );
    await expect(noGpsCard.getByLabel('City', { exact: true })).toHaveValue('');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    const imageBounds = await gpsCard.locator('img').boundingBox();
    expect(imageBounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(imageBounds!.height).toBeLessThan(600);
    for (const label of ['City', 'Region / prefecture', 'Country']) {
      const bounds = await gpsCard
        .getByLabel(label, { exact: true })
        .boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(
        page.viewportSize()!.width,
      );
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
    }
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath('android-photo-intake.png'),
      fullPage: true,
    });
  } finally {
    const { data: ingests } = await admin
      .from('media_ingests')
      .select('id')
      .in('original_filename', names);
    for (const ingest of ingests ?? []) {
      const response = await page.request.delete(
        `/api/admin/media/${ingest.id}`,
        { headers: { Origin: new URL(page.url()).origin } },
      );
      expect(response.status()).toBe(204);
    }
    if (postId) await admin.from('posts').delete().eq('id', postId);
  }
});

test('anonymous browsers cannot retrieve journal data, private media, or administrative health', async ({
  page,
  request,
}) => {
  const { admin, anon } = clients();
  const { data: latest } = await admin
    .from('posts')
    .select('slug, title')
    .eq('state', 'published')
    .limit(1)
    .maybeSingle();
  await page.goto(latest ? `/journal/${latest.slug}` : '/journal');
  await expect(page).toHaveURL('/login');
  if (latest)
    await expect(page.getByText(latest.title, { exact: true })).toHaveCount(0);
  for (const table of [
    'profiles',
    'invitations',
    'posts',
    'media',
    'polls',
    'poll_votes',
    'request_limits',
  ] as const) {
    const { data, error } = await anon.from(table).select('*').limit(1);
    expect(error !== null || data?.length === 0).toBeTruthy();
  }
  const { data: asset } = await admin
    .from('photo_assets')
    .select('display_storage_path, media_id')
    .limit(1)
    .maybeSingle();
  if (asset) {
    const { error } = await anon.storage
      .from('media-display')
      .download(asset.display_storage_path);
    expect(error).not.toBeNull();
    const image = await request.get(`/api/media/${asset.media_id}`, {
      maxRedirects: 0,
    });
    expect(image.status()).toBe(307);
    expect(image.headers()['location']).toContain('/login');
  }
  const health = await request.get('/api/admin/health', { maxRedirects: 0 });
  expect(health.status()).toBe(307);
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  expect(await robots.text()).toContain('Disallow: /');
  const login = await request.get('/login');
  expect(login.headers()['content-security-policy']).toContain("'nonce-");
  expect(login.headers()['x-frame-options']).toBe('DENY');
  expect(login.headers()['referrer-policy']).toBe('no-referrer');
});

test('invited mobile and desktop visitors have an accessible interactive map and normalized journal controls', async ({
  page,
  isMobile,
}, testInfo) => {
  const { admin } = clients();
  const email = `map-check-${testInfo.project.name}-${Date.now()}@example.test`;
  test.setTimeout(60_000);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  expect(error).toBeNull();
  const userId = data.user!.id;
  const browserErrors: string[] = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  try {
    await signIn(page, email);
    const map = page.getByRole('region', {
      name: 'Travel map',
      exact: true,
    });
    await expect(map.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator('canvas')).toBeVisible();
    for (const control of ['zoom-in', 'zoom-out']) {
      const icon = map.locator(
        `.maplibregl-ctrl-${control} .maplibregl-ctrl-icon`,
      );
      expect(
        await icon.evaluate(
          (element) => getComputedStyle(element).backgroundImage,
        ),
      ).toContain('linear-gradient');
    }
    const search = page.getByRole('searchbox', {
      name: 'Search published places',
    });
    const searchBounds = await search.boundingBox();
    const headerBounds = await page.locator('.site-header').boundingBox();
    expect(searchBounds!.y).toBeGreaterThanOrEqual(
      headerBounds!.y + headerBounds!.height,
    );
    const zoomBounds = await map
      .getByRole('button', { name: 'Zoom out' })
      .boundingBox();
    expect(
      searchBounds!.x >= zoomBounds!.x + zoomBounds!.width ||
        searchBounds!.x + searchBounds!.width <= zoomBounds!.x ||
        searchBounds!.y >= zoomBounds!.y + zoomBounds!.height ||
        searchBounds!.y + searchBounds!.height <= zoomBounds!.y,
    ).toBe(true);
    await search.hover();
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await search.focus();
    await expect(search).toHaveCSS('outline-style', 'solid');
    expect(
      await search.evaluate((element) =>
        parseFloat(getComputedStyle(element).outlineWidth),
      ),
    ).toBeGreaterThanOrEqual(2);
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await search.fill('not-a-published-city');
    await expect(page.getByText('No matching published place.')).toBeVisible();
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await search.clear();
    expect(Number(await map.getAttribute('data-zoom'))).toBe(7);
    expect(Number(await map.getAttribute('data-pitch'))).toBe(60);
    expect(Number(await map.getAttribute('data-bearing'))).toBe(20);
    const startingCenter = await map.getAttribute('data-center');
    const bounds = await map.boundingBox();
    await page.mouse.move(
      bounds!.x + bounds!.width / 2,
      bounds!.y + bounds!.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      bounds!.x + bounds!.width / 2 + 90,
      bounds!.y + bounds!.height / 2 + 60,
      { steps: 8 },
    );
    await page.mouse.up();
    await expect
      .poll(() => map.getAttribute('data-center'))
      .not.toBe(startingCenter);
    // Holding the right mouse button must change both angle and direction,
    // not just pan. The map must not trap visitors in a fixed perspective.
    await page.mouse.move(
      bounds!.x + bounds!.width / 2,
      bounds!.y + bounds!.height / 2,
    );
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(
      bounds!.x + bounds!.width / 2 + 90,
      bounds!.y + bounds!.height / 2 + 80,
      { steps: 8 },
    );
    await page.mouse.up({ button: 'right' });
    await expect
      .poll(async () => Number(await map.getAttribute('data-bearing')))
      .not.toBe(20);
    await expect
      .poll(async () => Number(await map.getAttribute('data-pitch')))
      .toBeLessThan(60);
    const startingZoom = Number(await map.getAttribute('data-zoom'));
    await map.getByRole('button', { name: 'Zoom in' }).click();
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeGreaterThan(startingZoom);
    await map.getByRole('button', { name: 'Zoom out' }).click();
    await expect
      .poll(async () => Number(await map.getAttribute('data-zoom')))
      .toBeCloseTo(startingZoom);
    if (isMobile) {
      const cdp = await page.context().newCDPSession(page);
      const x = bounds!.x + bounds!.width / 2;
      const y = bounds!.y + bounds!.height / 2;
      const point = (id: number, px: number, py: number) => ({
        id,
        x: px,
        y: py,
        radiusX: 5,
        radiusY: 5,
        force: 1,
      });
      const beforeBearing = Number(await map.getAttribute('data-bearing'));
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point(0, x - 45, y), point(1, x + 45, y)],
      });
      for (let i = 1; i <= 12; i++) {
        const angle = ((Math.PI / 4) * i) / 12;
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            point(0, x - 45 * Math.cos(angle), y - 45 * Math.sin(angle)),
            point(1, x + 45 * Math.cos(angle), y + 45 * Math.sin(angle)),
          ],
        });
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await expect
        .poll(async () =>
          Math.abs(
            Number(await map.getAttribute('data-bearing')) - beforeBearing,
          ),
        )
        .toBeGreaterThan(10);
      const beforePitch = Number(await map.getAttribute('data-pitch'));
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point(0, x - 45, y), point(1, x + 45, y)],
      });
      for (let i = 1; i <= 12; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            point(0, x - 45, y + i * 6),
            point(1, x + 45, y + i * 6),
          ],
        });
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
      await expect
        .poll(async () => Number(await map.getAttribute('data-pitch')))
        .toBeLessThan(beforePitch);
      await cdp.detach();
    }
    const viewport = page.viewportSize()!;
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(viewport.width);
    await expect(
      page.locator('.hero__copy, #latest, .latest-record'),
    ).toHaveCount(0);
    await expect(page.locator('.site-footer')).toHaveCount(0);
    await expect(page.locator('.brand-mark')).toHaveCount(0);
    await expect(page.locator('.display-kanji')).toHaveCount(0);
    expect(
      await page
        .locator('.brand strong')
        .evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none');
    expect(
      await page
        .locator('.brand strong span:last-child')
        .evaluate((e) => getComputedStyle(e).transform),
    ).toBe('none');
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(viewport.height + 2);
    const homeAudit = await accessibilityAudit(page).analyze();
    expect(homeAudit.violations).toEqual([]);
    for (const label of ['Map', 'Journal', 'Settings']) {
      await page
        .locator('.account-nav')
        .getByRole('link', { name: label, exact: true })
        .hover();
      expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    }
    await page.screenshot({
      path: testInfo.outputPath('home-map.png'),
      fullPage: true,
    });

    await page.goto('/journal');
    await expect(page.locator('.display-kanji')).toHaveCount(0);
    // Wait for the streamed journal presentation before comparing hover states.
    await expect(page.locator('.page-intro h1')).toHaveCSS(
      'font-style',
      'normal',
    );
    const read = page.locator('.archive-record__action').first();
    if (await read.count()) {
      const colors = () =>
        read.evaluate((element) => ({
          color: getComputedStyle(element).color,
          background: getComputedStyle(element).backgroundColor,
        }));
      const before = await colors();
      await read.hover();
      expect(await colors()).toEqual(before);
    }
    const journalAudit = await accessibilityAudit(page).analyze();
    for (const card of await page.locator('.archive-record').all()) {
      const layout = await card.evaluate((element) => {
        const title = element.querySelector('.archive-record__body h2')!;
        const body = element.querySelector('.archive-record__body')!;
        return {
          titleSize: parseFloat(getComputedStyle(title).fontSize),
          padding: parseFloat(getComputedStyle(body).paddingTop),
          minHeight: getComputedStyle(element).minHeight,
        };
      });
      expect(layout.titleSize).toBeLessThanOrEqual(28);
      expect(layout.padding).toBeLessThanOrEqual(20);
      expect(layout.minHeight).toBe('0px');
    }
    expect(journalAudit.violations).toEqual([]);
    await page.goto('/settings');
    await expect(page.locator('.display-kanji')).toHaveCount(0);
    await expect(
      page.locator('.settings-panel__preference button'),
    ).toBeVisible();
    await expect(page.locator('.site-footer')).toHaveCount(0);
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await page.locator('.settings-panel__preference button').hover();
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
    await page
      .getByRole('combobox', { name: 'Language' })
      .selectOption('fr-CA');
    await expect(
      page.getByRole('heading', { name: 'Notifications par courriel.' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr-CA');
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Langue' })).toHaveValue(
      'fr-CA',
    );
    await page.goto('/journal');
    await expect(
      page.getByRole('heading', { name: 'Les récits, au fil du voyage.' }),
    ).toBeVisible();
    await page.goto('/places');
    await expect(
      page.getByRole('heading', { name: 'Trouvez un lieu dans les archives.' }),
    ).toBeVisible();
    await page.getByRole('combobox', { name: 'Langue' }).selectOption('ja');
    await expect(
      page.getByRole('heading', { name: '訪れた場所を探す。' }),
    ).toBeVisible();
    await page.goto('/');
    await expect(
      page.getByRole('region', { name: '旅の地図', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: '拡大', exact: true }),
    ).toBeVisible();
    await page.getByRole('combobox', { name: '言語' }).selectOption('en');
    await expect(
      page.getByRole('region', { name: 'Travel map', exact: true }),
    ).toBeVisible();
    expect(browserErrors).toEqual([]);

    const health = await page.request.get('/api/admin/health');
    expect(health.status()).toBe(404);
    await admin
      .from('profiles')
      .update({ access_status: 'revoked' })
      .eq('id', userId);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login\?reason=access$/);
    expect((await accessibilityAudit(page).analyze()).violations).toEqual([]);
  } finally {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
    expect(cleanupError).toBeNull();
  }
});

test('administrator health works and upload authorization cannot bypass account quotas', async ({
  page,
  browser,
  isMobile,
}) => {
  test.skip(isMobile, 'One local administrator quota test is enough.');
  const { admin } = clients();
  await signIn(page, process.env.ADMIN_EMAIL ?? 'admin@example.test');
  const health = await page.request.get('/api/admin/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: 'ok', database: true });
  // Use the same opaque HMAC key as the trusted server, never alter actual media.
  const { createHmac } = await import('node:crypto');
  const { data: profile } = await admin
    .from('profiles')
    .select('id')
    .eq('email', process.env.ADMIN_EMAIL ?? 'admin@example.test')
    .single();
  const keyHash = createHmac('sha256', process.env.SUPABASE_SECRET_KEY!)
    .update(`upload:${profile!.id}`)
    .digest('hex');
  const { data: previous } = await admin
    .from('request_limits')
    .select('*')
    .eq('key_hash', keyHash)
    .maybeSingle();
  try {
    const { error } = await admin.from('request_limits').upsert({
      key_hash: keyHash,
      request_count: 120,
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    });
    expect(error).toBeNull();
    const response = await page.request.post('/api/admin/media/uploads', {
      headers: { Origin: new URL(page.url()).origin },
      data: { filename: 'quota-check.jpg', mimeType: 'image/jpeg', size: 1000 },
    });
    expect(response.status()).toBe(429);
    expect(response.headers()['retry-after']).toBeTruthy();
  } finally {
    if (previous) await admin.from('request_limits').upsert(previous);
    else await admin.from('request_limits').delete().eq('key_hash', keyHash);
  }

  const invitationKey = createHmac('sha256', process.env.SUPABASE_SECRET_KEY!)
    .update(`invitation:${profile!.id}`)
    .digest('hex');
  const { data: invitationPrevious } = await admin
    .from('request_limits')
    .select('*')
    .eq('key_hash', invitationKey)
    .maybeSingle();
  const blockedEmail = `quota-check-${Date.now()}@example.test`;
  try {
    await admin.from('request_limits').upsert({
      key_hash: invitationKey,
      request_count: 30,
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    });
    await page.goto('/admin/invitations');
    await page.getByLabel('Email address').fill(blockedEmail);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(
      page.getByText(
        'Invitation sending is temporarily limited. Please wait and try again.',
      ),
    ).toBeVisible();
    const { data: invitation, error: invitationError } = await admin
      .from('invitations')
      .select('id')
      .eq('email', blockedEmail)
      .maybeSingle();
    expect(invitationError).toBeNull();
    expect(invitation).toBeNull();
  } finally {
    if (invitationPrevious)
      await admin.from('request_limits').upsert(invitationPrevious);
    else
      await admin.from('request_limits').delete().eq('key_hash', invitationKey);
  }

  const loginKey = createHmac('sha256', process.env.SUPABASE_SECRET_KEY!)
    .update(`login:${blockedEmail}`)
    .digest('hex');
  const anonymousContext = await browser.newContext();
  try {
    await admin.from('request_limits').upsert({
      key_hash: loginKey,
      request_count: 5,
      expires_at: new Date(Date.now() + 900000).toISOString(),
    });
    const anonymousPage = await anonymousContext.newPage();
    await anonymousPage.goto('/login');
    await anonymousPage.getByLabel('Email address').fill(blockedEmail);
    await anonymousPage
      .getByRole('button', { name: 'Email me a sign-in link' })
      .click();
    await expect(
      anonymousPage.getByText(
        'If that address has access, its sign-in link is waiting in the email inbox.',
      ),
    ).toBeVisible();
  } finally {
    await anonymousContext.close();
    await admin.from('request_limits').delete().eq('key_hash', loginKey);
  }
});
