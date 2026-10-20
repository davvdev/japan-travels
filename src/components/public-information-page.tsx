import Link from 'next/link';
import type { ReactNode } from 'react';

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
        <Link href="/backup-info">Life in Japan Backups</Link>
        <Link href="/login">Site sign-in</Link>
      </header>
      <main className="public-information__content">
        <p className="eyebrow">Owner backup connection</p>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}
