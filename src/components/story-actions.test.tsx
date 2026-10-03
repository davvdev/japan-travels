import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminPostSummary } from '@/lib/content/admin-dal';
import { StoryActions } from './story-actions';

vi.mock('@/app/admin/posts/actions', () => ({
  archivePostAction: vi.fn(),
  deletePostAction: vi.fn(),
  publishPostAction: vi.fn(),
  unarchivePostAction: vi.fn(),
}));
afterEach(cleanup);
const draft: AdminPostSummary = {
  id: 'fixture',
  title: 'Test story',
  slug: 'test-story',
  summary: '',
  state: 'draft',
  archived_at: null,
  trip_start: null,
  trip_end: null,
  first_published_at: null,
  updated_at: '2026-10-03',
};
function labels() {
  return screen.getAllByRole('button').map((button) => button.textContent);
}
describe('story quick actions', () => {
  it('offers one-word controls for drafts', () => {
    render(<StoryActions post={draft} />);
    expect(labels()).toEqual(['Publish', 'Archive', 'Delete']);
  });
  it('allows published stories to be archived, not deleted', () => {
    render(
      <StoryActions
        post={{
          ...draft,
          state: 'published',
          first_published_at: '2026-10-01',
        }}
      />,
    );
    expect(labels()).toEqual(['Archive']);
  });
  it('offers restore and delete for archives', () => {
    render(<StoryActions post={{ ...draft, archived_at: '2026-10-03' }} />);
    expect(labels()).toEqual(['Unarchive', 'Delete']);
  });
  it('keeps list publishing and restoring on the list without renaming Publish', () => {
    const { container } = render(
      <StoryActions
        post={{ ...draft, first_published_at: '2026-10-01' }}
        returnToList
      />,
    );
    expect(labels()).toEqual(['Publish', 'Archive', 'Delete']);
    expect(
      container.querySelectorAll('input[name="returnTo"][value="list"]'),
    ).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Preview' })).toHaveAttribute(
      'href',
      '/admin/posts/fixture/preview',
    );
  });
});
