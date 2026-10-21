import type { Metadata } from 'next';
import { PlacesContent } from '@/components/places-content';
import { listPublishedPlaces } from '@/lib/content/visitor-dal';

export const metadata: Metadata = { title: 'Places | Life in Japan' };
export default async function PlacesPage() {
  return <PlacesContent places={await listPublishedPlaces()} />;
}
