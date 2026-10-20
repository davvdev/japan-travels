import 'server-only';

export type PublicationEmail = {
  headers: Record<string, string>;
  html: string;
  idempotencyKey: string;
  subject: string;
  text: string;
  to: string;
};

type DeliveryResult = {
  provider: 'mailpit' | 'resend' | 'smtp';
  providerMessageId: string;
};

function isLocalApplication() {
  try {
    const hostname = new URL(
      process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
    ).hostname;
    return hostname === '127.0.0.1' || hostname === 'localhost';
  } catch {
    return false;
  }
}

function emailTransport() {
  const configured = process.env.EMAIL_TRANSPORT?.trim().toLowerCase();

  if (
    configured === 'disabled' ||
    configured === 'mailpit' ||
    configured === 'resend' ||
    configured === 'smtp'
  ) {
    return configured;
  }

  if (configured) {
    throw new Error(
      'EMAIL_TRANSPORT must be disabled, mailpit, resend, or smtp.',
    );
  }

  return isLocalApplication() ? 'mailpit' : 'resend';
}

export function isPublicationEmailEnabled() {
  return emailTransport() !== 'disabled';
}

function sender(transport: 'mailpit' | 'resend' | 'smtp') {
  const configured = process.env.EMAIL_FROM?.trim();

  if (configured) return configured;
  if (transport === 'mailpit')
    return 'Life in Japan <journal@life-in-japan.local>';

  throw new Error('Missing required environment variable: EMAIL_FROM');
}

function mailpitSender() {
  const value = sender('mailpit');
  const namedAddress = value.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);

  if (namedAddress) {
    return { Email: namedAddress[2], Name: namedAddress[1] || 'Life in Japan' };
  }

  return { Email: value, Name: 'Life in Japan' };
}

async function responseError(response: Response) {
  const body = await response.text();
  return body.slice(0, 400) || `${response.status} ${response.statusText}`;
}

async function sendWithMailpit(
  email: PublicationEmail,
): Promise<DeliveryResult> {
  const apiUrl = (
    process.env.MAILPIT_API_URL ?? 'http://127.0.0.1:54324'
  ).replace(/\/$/, '');
  const response = await fetch(`${apiUrl}/api/v1/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: mailpitSender(),
      To: [{ Email: email.to }],
      Subject: email.subject,
      HTML: email.html,
      Text: email.text,
      Headers: {
        ...email.headers,
        'X-Life-in-Japan-Delivery': email.idempotencyKey,
      },
      Tags: ['publication'],
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(
      `Mailpit rejected the message: ${await responseError(response)}`,
    );
  }

  const result = (await response.json()) as { ID?: string };

  if (!result.ID) {
    throw new Error('Mailpit did not return a message identifier.');
  }

  return { provider: 'mailpit', providerMessageId: result.ID };
}

async function sendWithResend(
  email: PublicationEmail,
): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    throw new Error('Missing required environment variable: RESEND_API_KEY');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': email.idempotencyKey,
    },
    body: JSON.stringify({
      from: sender('resend'),
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(
      `Resend rejected the message: ${await responseError(response)}`,
    );
  }

  const result = (await response.json()) as { id?: string };

  if (!result.id) {
    throw new Error('Resend did not return a message identifier.');
  }

  return { provider: 'resend', providerMessageId: result.id };
}

export async function sendPublicationEmail(
  email: PublicationEmail,
): Promise<DeliveryResult> {
  const transport = emailTransport();

  if (transport === 'disabled') {
    throw new Error('Publication email delivery is disabled.');
  }

  if (transport === 'smtp') {
    const { sendWithSmtp } = await import('./smtp');
    return sendWithSmtp(email, sender('smtp'));
  }

  return transport === 'mailpit'
    ? sendWithMailpit(email)
    : sendWithResend(email);
}
