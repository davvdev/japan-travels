import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const smtp = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  close: vi.fn(),
}));
vi.mock('nodemailer', () => ({
  default: { createTransport: smtp.createTransport },
}));

import { sendWithSmtp } from './smtp';

const email = {
  to: 'friend@example.test',
  subject: 'New story',
  html: '<p>A private update</p>',
  text: 'A private update',
  headers: { 'List-Unsubscribe': '<https://journal.test/unsubscribe>' },
  idempotencyKey: 'publication/test-uuid',
};

describe('encrypted SMTP delivery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SMTP_USER', 'sender@example.test');
    vi.stubEnv('SMTP_PASSWORD', 'synthetic-app-password');
    vi.stubEnv('SMTP_HOST', 'smtp.gmail.com');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://journal.test');
    smtp.createTransport.mockReturnValue({
      sendMail: smtp.sendMail,
      close: smtp.close,
    });
    smtp.sendMail.mockResolvedValue({ accepted: [email.to], rejected: [] });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('requires STARTTLS and keeps the recipient and unsubscribe headers private', async () => {
    const sent = await sendWithSmtp(
      email,
      'Life in Japan <sender@example.test>',
    );
    expect(smtp.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        requireTLS: true,
        logger: false,
        debug: false,
        disableFileAccess: true,
        disableUrlAccess: true,
        tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      }),
    );
    expect(smtp.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: email.to,
        headers: email.headers,
        from: 'Life in Japan <sender@example.test>',
      }),
    );
    expect(smtp.sendMail.mock.calls[0][0]).not.toHaveProperty('cc');
    expect(smtp.sendMail.mock.calls[0][0]).not.toHaveProperty('bcc');
    expect(sent.provider).toBe('smtp');
    expect(sent.providerMessageId).toMatch(/^<[a-f0-9]{64}@journal\.test>$/);
    expect(smtp.close).toHaveBeenCalled();
  });

  it('keeps a stable Message-ID on retry without claiming SMTP deduplication', async () => {
    const first = await sendWithSmtp(email, 'sender@example.test');
    const second = await sendWithSmtp(email, 'sender@example.test');
    expect(first.providerMessageId).toBe(second.providerMessageId);
  });

  it('uses immediate TLS on port 465', async () => {
    vi.stubEnv('SMTP_PORT', '465');
    await sendWithSmtp(email, 'sender@example.test');
    expect(smtp.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ secure: true }),
    );
  });

  it('rejects incomplete credentials before opening a connection', async () => {
    vi.stubEnv('SMTP_PASSWORD', '');
    await expect(sendWithSmtp(email, 'sender@example.test')).rejects.toThrow(
      'SMTP_PASSWORD',
    );
    expect(smtp.createTransport).not.toHaveBeenCalled();
  });

  it('rejects ports that would permit unencrypted SMTP', async () => {
    vi.stubEnv('SMTP_PORT', '25');
    await expect(sendWithSmtp(email, 'sender@example.test')).rejects.toThrow(
      'SMTP_PORT',
    );
    expect(smtp.createTransport).not.toHaveBeenCalled();
  });

  it('does not leak a raw provider error or credentials to the outbox', async () => {
    smtp.sendMail.mockRejectedValue(
      new Error('SMTP server echoed synthetic-app-password'),
    );
    await expect(sendWithSmtp(email, 'sender@example.test')).rejects.toThrow(
      'SMTP delivery failed',
    );
    await expect(
      sendWithSmtp(email, 'sender@example.test'),
    ).rejects.not.toThrow('synthetic-app-password');
    expect(smtp.close).toHaveBeenCalled();
  });

  it('does not report a rejected recipient as sent', async () => {
    smtp.sendMail.mockResolvedValue({ accepted: [], rejected: [email.to] });
    await expect(sendWithSmtp(email, 'sender@example.test')).rejects.toThrow(
      'SMTP delivery failed',
    );
  });

  it('bounds an entire stalled SMTP exchange and closes it privately', async () => {
    vi.useFakeTimers();
    smtp.sendMail.mockReturnValue(new Promise(() => {}));
    const sending = sendWithSmtp(email, 'sender@example.test');
    const rejected = expect(sending).rejects.toThrow('SMTP delivery failed');
    await vi.advanceTimersByTimeAsync(15_000);
    await rejected;
    expect(smtp.close).toHaveBeenCalled();
  });
});
