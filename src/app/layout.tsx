import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getVisitorLocale } from '@/lib/i18n/server';

import './globals.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import './editorial.css';
import './refinements.css';
import './dark.css';
import './journal.css';
import './admin.css';
import './japanese-fonts.css';
import './handwriting-fonts.css';
import './japan-theme.css';

export const metadata: Metadata = {
  title: 'Life in Japan',
  description:
    'A personal journal about travelling Japan, learning Japanese, and everyday life.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const locale = await getVisitorLocale();
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body className="japan-theme">{children}</body>
    </html>
  );
}
