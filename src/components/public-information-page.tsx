import Link from 'next/link';
import type { ReactNode } from 'react';

export const backupSupportEmail = 'davidhamaoui27@gmail.com';

export function PublicInformationPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="public-information" lang="en">
      <header className="public-information__header">
        <Link href="/backup-info">David Abroad Backups</Link>
        <Link href="/login">Site sign-in</Link>
      </header>
      <main className="public-information__content">
        <p className="eyebrow">Owner backup connection</p>
        <h1>{title}</h1>
        {children}
      </main>
      <footer className="public-information__footer">
        <a href={`mailto:${backupSupportEmail}`}>{backupSupportEmail}</a>
        <span>Travel journal: private by invitation</span>
      </footer>
    </div>
  );
}
