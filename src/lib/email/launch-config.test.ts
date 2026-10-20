import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

function checkHostedEnvironment(
  transport: string,
  overrides: Record<string, string> = {},
) {
  const result = spawnSync(process.execPath, ['scripts/check-launch.mjs'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      NEXT_PUBLIC_APP_URL: 'https://journal.example.test',
      NEXT_PUBLIC_SUPABASE_URL: 'https://test-project.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-publishable-key',
      SUPABASE_SECRET_KEY: 'synthetic-secret-key',
      ADMIN_EMAIL: 'admin@journal.test',
      EMAIL_TRANSPORT: transport,
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
      UNSUBSCRIBE_SIGNING_SECRET: '',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      SMTP_PORT: '',
      ...overrides,
    },
  });
  if (result.error) throw result.error;
  return result;
}

describe('hosted launch configuration', () => {
  it('accepts an explicitly email-disabled deployment without email secrets', () => {
    const result = checkHostedEnvironment('disabled');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('deliberately disabled');
  });

  it('still requires credentials and signing when delivery is enabled', () => {
    const result = checkHostedEnvironment('resend');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('RESEND_API_KEY');
    expect(result.stderr).toContain('EMAIL_FROM');
    expect(result.stderr).toContain('UNSUBSCRIBE_SIGNING_SECRET');
  });

  it('rejects unsupported or local transports on a hosted deployment', () => {
    for (const transport of ['typo', 'mailpit']) {
      const result = checkHostedEnvironment(transport);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('EMAIL_TRANSPORT');
    }
  });

  it('accepts Gmail SMTP without a Resend key or custom domain', () => {
    const result = checkHostedEnvironment('smtp', {
      SMTP_USER: 'synthetic@gmail.com',
      SMTP_PASSWORD: 'synthetic-app-password',
      SMTP_PORT: '587',
      EMAIL_FROM: 'Life in Japan <synthetic@gmail.com>',
      UNSUBSCRIBE_SIGNING_SECRET: 'synthetic-signing-secret-for-tests-only',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('synthetic-app-password');
  });

  it('requires SMTP credentials and signing when Gmail delivery is enabled', () => {
    const result = checkHostedEnvironment('smtp');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('SMTP_PASSWORD');
    expect(result.stderr).toContain('SMTP_USER');
    expect(result.stderr).toContain('UNSUBSCRIBE_SIGNING_SECRET');
    expect(result.stderr).not.toContain('RESEND_API_KEY');
  });
});
