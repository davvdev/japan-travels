import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicInformationPage } from '@/components/public-information-page';

export const metadata: Metadata = {
  title: 'David Abroad Backups',
  description:
    'Information about the owner-only Google Drive backup connection for David Abroad.',
};

export default function BackupInformationPage() {
  return (
    <PublicInformationPage title="David Abroad Backups">
      <p>
        David Abroad is a personal, invitation-only travel journal. David Abroad
        Backups is its owner-only utility for saving encrypted recovery copies
        to the owner’s Google Drive. It is not a public backup service or a
        Google sign-in option for journal visitors.
      </p>
      <p className="public-information__notice">
        Encrypted Google Drive backups have a daily schedule, currently paused
        pending owner approval of hosted automation. The owner checks backup
        results and keeps the private recovery key separately. Provider outages,
        paused projects or free-tier limits can interrupt backups.
      </p>
      <section>
        <h2>What the connection is for</h2>
        <p>
          Recovery copies cover website records such as stories, captions,
          locations, invited accounts, notification preferences, polls and
          votes, alongside the website’s uploaded photo files. These are
          separate from the owner’s original camera-photo library.
        </p>
        <p>
          Backup contents must be encrypted before upload. The private recovery
          key stays with the owner, separate from the automated backup job. This
          Google connection does not grant website access to anyone.
        </p>
        <p>
          The backup job runs in the owner’s private GitHub repository. It
          exports website records and copies new or changed photo files; it does
          not publish plaintext files or give GitHub the private recovery key.
        </p>
      </section>
      <section>
        <h2>Limited Google Drive permission</h2>
        <p>
          The utility requests only the Google Drive <code>drive.file</code>
          permission to create and manage its backup folder and files. It does
          not request access to Gmail, Google Photos, contacts, or unrelated
          Drive files. Only the site owner needs to authorize the connection.
        </p>
        <p>
          Read the <Link href="/privacy">backup privacy policy</Link> before
          authorizing access. It explains data use, storage, deletion and how to
          disconnect Google Drive.
        </p>
      </section>
      <section id="terms">
        <h2>Use of the backup utility</h2>
        <p>
          This utility is for the owner’s personal, non-commercial recovery
          needs. It is not affiliated with Google and does not provide a paid
          service or a guarantee of uninterrupted backups. The owner remains
          responsible for checking backup results, available storage and
          recovery copies.
        </p>
      </section>
    </PublicInformationPage>
  );
}
