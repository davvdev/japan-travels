import 'server-only';

import { createHash } from 'node:crypto';
import nodemailer from 'nodemailer';

import type { PublicationEmail } from './provider';
import { getAppUrl } from '@/lib/supabase/config';

export async function sendWithSmtp(email: PublicationEmail, from: string) {
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.trim();
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT?.trim() || '587');
  if (!user || !password) {
    throw new Error('SMTP_USER and SMTP_PASSWORD are required.');
  }
  if (![465, 587].includes(port)) {
    throw new Error('SMTP_PORT must be 465 or 587 for encrypted delivery.');
  }

  // Neither SMTP traffic nor raw provider errors may enter our logs/outbox.
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user, pass: password },
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    dnsTimeout: 10_000,
    logger: false,
    debug: false,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const hash = createHash('sha256').update(email.idempotencyKey).digest('hex');
  const messageId = `<${hash}@${new URL(getAppUrl()).hostname}>`;

  try {
    const result = await transport.sendMail({
      from,
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html,
      headers: email.headers,
      messageId,
    });
    if (!result.accepted?.length || result.rejected?.length) {
      throw new Error('SMTP recipient was not accepted.');
    }
    return { provider: 'smtp' as const, providerMessageId: messageId };
  } catch {
    throw new Error(
      'SMTP delivery failed. Check sender settings or retry later.',
    );
  } finally {
    transport.close();
  }
}
