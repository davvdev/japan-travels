export function storyStatus(post: {
  state: string;
  archived_at: string | null;
}): 'draft' | 'published' | 'archived' {
  if (post.archived_at) return 'archived';
  return post.state === 'published' ? 'published' : 'draft';
}
