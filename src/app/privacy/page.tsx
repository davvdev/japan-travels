import type { Metadata } from 'next';
import Link from 'next/link';

import {
  backupSupportEmail,
  PublicInformationPage,
} from '@/components/public-information-page';

export const metadata: Metadata = {
  title: 'Backup privacy policy | David Abroad Backups',
  description:
    'Google Drive permission, encrypted backup storage, retention and deletion for the owner-only David Abroad backup utility.',
};

export default function BackupPrivacyPage() {
  return (
    <PublicInformationPage title="Backup privacy policy">
      <p>Updated October 3, 2026.</p>
      <p>
        This policy covers David Abroad Backups, an owner-only utility operated
        by David Hamaoui for the private David Abroad travel journal. The Google
        Drive connection supports weekly encrypted backups. Hosted automation is
        currently paused until it is activated. This page describes the
        permitted use of that connection. A schedule does not guarantee a
        successful backup when providers are unavailable or free-tier quotas are
        reached.
      </p>
      <section>
        <h2>Google data and permissions</h2>
        <p>
          The utility requests only <code>drive.file</code>. It may create,
          list, read, update and remove files it creates or that the owner
          explicitly makes available to it. It uses backup file identifiers,
          names, sizes, timestamps and integrity metadata to manage recovery
          copies. It does not request Gmail, Google Photos, contacts, or access
          to unrelated Drive files.
        </p>
        <p>
          Authorization tokens allow the backup job to use this permission
          without repeatedly asking the owner to sign in. Tokens must be kept in
          private secret storage, not in source code, public pages, backup files
          or diagnostic logs. Visitors do not connect their Google accounts to
          this utility.
        </p>
      </section>
      <section>
        <h2>Purpose and backup contents</h2>
        <p>
          Google Drive access is used only to store, check and manage recovery
          copies of the travel website. Website backups can contain private
          story text, captions, city assignments, photo files, account records
          including email addresses and authentication data, invitations,
          notification preferences, polls and votes.
        </p>
        <p>
          These are website records copied to Drive, not information gathered
          from the owner’s Gmail or Google Photos. Access is not used for
          advertising, sale of data, unrelated profiling, or training AI models.
        </p>
      </section>
      <section>
        <h2>Storage and protection</h2>
        <p>
          Backup contents must be encrypted before upload to a private Drive
          folder. The owner keeps the private recovery key separately from the
          automated job. Google hosts the encrypted files; limited file metadata
          remains visible to Google. Temporary working copies may be processed
          by the backup runner and must not be published as build artifacts or
          retained after the job.
        </p>
        <p>
          Google Drive, a GitHub Actions runner in the owner’s private
          repository, Supabase and the website host are involved only as needed
          to operate this connection and the journal. Backup files must not be
          shared with invited visitors or made available through public links.
          Access is limited to the owner and the authorized backup process,
          subject to the providers’ own security and service policies.
        </p>
      </section>
      <section>
        <h2>Retention and deletion</h2>
        <p>
          The owner controls backup retention. The automatic job normally
          retains about 30 days of completed recovery points, and always keeps
          at least the seven newest completed recovery points (roughly seven
          weeks with successful weekly runs). Deleting something from the live
          website does not immediately remove it from existing recovery copies.
          Encrypted photo copies are reused across recovery points. Unreferenced
          copies are eligible for cleanup only after 45 days and after retained
          recovery points no longer need them. Retired app-owned files are moved
          to Drive trash, not permanently deleted by the backup job.
        </p>
        <p>
          The owner can delete backup files from the designated Drive folder.
          Google Drive trash and its deletion rules can affect when a deleted
          file is permanently removed. For questions or requests concerning
          website records in backups, contact{' '}
          <a href={`mailto:${backupSupportEmail}`}>{backupSupportEmail}</a>.
        </p>
      </section>
      <section>
        <h2>Disconnecting the account</h2>
        <p>
          The owner can revoke David Abroad Backups in Google Account’s{' '}
          <a href="https://myaccount.google.com/connections">
            third-party connections
          </a>{' '}
          and remove its saved authorization tokens to stop future Drive access.
          Disconnecting does not delete existing backup files; those can be
          deleted separately in Drive.
        </p>
      </section>
      <section>
        <h2>Google API user data policy</h2>
        <p>
          Use and transfer of information received from Google APIs will adhere
          to the{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including its Limited Use requirements.
        </p>
      </section>
      <p>
        <Link href="/backup-info">About David Abroad Backups</Link>
      </p>
    </PublicInformationPage>
  );
}
