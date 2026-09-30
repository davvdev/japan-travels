import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import 'leaflet/dist/leaflet.css';
import './editorial.css';
import './refinements.css';

export const metadata: Metadata = {
  title: 'Davidoko',
  description:
    'Davidoko is a private, photo-led travel journal beginning in Japan.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
