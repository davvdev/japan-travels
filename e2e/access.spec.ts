import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
} from '@playwright/test';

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
};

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
        link = message.HTML.match(/href="([^"]+)"/)?.[1];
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
  const page = await context.newPage();
  const initialMessage = await latestEmailLink(request, email);
  await page.goto(initialMessage.link);

  if (
    (await page
      .getByRole('heading', { name: 'Stories from the road, kept close.' })
      .count()) === 0
  ) {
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
  }

  await expect(
    page.getByRole('heading', { name: 'Stories from the road, kept close.' }),
  ).toBeVisible();
  return { context, page };
}

test('admin can invite and revoke a visitor without granting admin access', async ({
  browser,
  request,
  isMobile,
}) => {
  test.skip(
    Boolean(isMobile),
    'The stateful access flow runs once in Chromium.',
  );

  const adminEmail = 'admin@example.test';
  const visitorEmail = 'friend@example.test';
  const admin = await acceptInvite(browser, request, adminEmail);

  await expect(admin.page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await admin.page.getByRole('link', { name: 'Admin' }).click();
  await admin.page.getByRole('link', { name: 'Invitations' }).click();
  await admin.page.getByLabel('Email address').fill(visitorEmail);
  await admin.page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(
    admin.page.getByText('Invitation sent to the local email inbox.'),
  ).toBeVisible();

  const visitor = await acceptInvite(browser, request, visitorEmail);
  await expect(visitor.page.getByRole('link', { name: 'Admin' })).toHaveCount(
    0,
  );

  const adminResponse = await visitor.page.goto('/admin');
  expect(adminResponse?.status()).toBe(404);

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
