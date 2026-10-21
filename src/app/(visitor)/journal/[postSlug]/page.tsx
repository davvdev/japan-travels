import { notFound } from 'next/navigation';
import { VisitorStory } from '@/components/visitor-story';
import { contentSlugSchema } from '@/lib/content/schemas';
import { getPublishedStoryBySlug } from '@/lib/content/visitor-dal';

export default async function StoryPage(
  props: PageProps<'/journal/[postSlug]'>,
) {
  const parsedSlug = contentSlugSchema.safeParse((await props.params).postSlug);
  if (!parsedSlug.success) notFound();
  const story = await getPublishedStoryBySlug(parsedSlug.data);
  if (!story) notFound();
  return <VisitorStory story={story} />;
}
