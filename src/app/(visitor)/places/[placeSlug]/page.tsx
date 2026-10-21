import { notFound } from 'next/navigation';
import { VisitorPlace } from '@/components/visitor-place';
import { contentSlugSchema } from '@/lib/content/schemas';
import { getPublishedPlaceBySlug } from '@/lib/content/visitor-dal';

export default async function PlacePage(
  props: PageProps<'/places/[placeSlug]'>,
) {
  const parsedSlug = contentSlugSchema.safeParse(
    (await props.params).placeSlug,
  );
  if (!parsedSlug.success) notFound();
  const result = await getPublishedPlaceBySlug(parsedSlug.data);
  if (!result) notFound();
  return <VisitorPlace result={result} />;
}
