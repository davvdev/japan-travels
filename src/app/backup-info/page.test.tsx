import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import BackupPrivacyPage from '@/app/privacy/page';

import BackupInformationPage from './page';

afterEach(cleanup);

describe('public backup disclosures', () => {
  it('identifies the owner utility, links the policy and discloses weekly backups', () => {
    const { container } = render(<BackupInformationPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Life in Japan Backups' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'backup privacy policy' }),
    ).toHaveAttribute('href', '/privacy');
    expect(screen.getByText(/backups are scheduled weekly/)).toBeVisible();
    expect(screen.queryByText(/currently paused/)).toBeNull();
    expect(screen.getByText('drive.file')).toBeVisible();
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('explains data use, retention and revocation without login', () => {
    render(<BackupPrivacyPage />);
    expect(
      screen.getByRole('heading', { name: 'Retention and deletion' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Disconnecting the account' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'third-party connections' }),
    ).toHaveAttribute('href', 'https://myaccount.google.com/connections');
    expect(
      screen.getByRole('link', { name: 'About Life in Japan Backups' }),
    ).toHaveAttribute('href', '/backup-info');
  });
});
