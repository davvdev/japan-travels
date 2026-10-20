import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './security-policy';

describe('request security policy', () => {
  it('permits only the nonce and trusted local/YouTube resources in production', () => {
    const policy = contentSecurityPolicy(
      'randomnonce',
      false,
      'https://database.example.test',
      'https://journal.example.test',
    );
    expect(policy).toContain(
      "script-src 'self' 'nonce-randomnonce' 'strict-dynamic'",
    );
    expect(policy).toContain(
      "connect-src 'self' https://database.example.test",
    );
    expect(policy).toContain('frame-src https://www.youtube-nocookie.com');
    expect(policy).toContain("worker-src 'self'");
    expect(policy).toContain(
      'https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com',
    );
    expect(policy).not.toContain('connect-src *');
    expect(policy).toContain('https://elevation-tiles-prod.s3.amazonaws.com');
    expect(policy).toContain("form-action 'self' https://journal.example.test");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toContain('ws:');
    expect(
      policy.split('; ').find((item) => item.startsWith('script-src')),
    ).not.toContain('unsafe-inline');
  });
  it('permits Next debugging and loopback HMR only in development', () => {
    expect(
      contentSecurityPolicy(
        'devnonce',
        true,
        'http://127.0.0.1:54321',
        'http://127.0.0.1:3000',
      ),
    ).toContain("'unsafe-eval'");
    expect(
      contentSecurityPolicy(
        'devnonce',
        true,
        'http://127.0.0.1:54321',
        'http://127.0.0.1:3000',
      ),
    ).toContain('ws://localhost:*');
  });
});
