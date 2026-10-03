import { describe, expect, it } from 'vitest';
import { storyStatus } from './story-status';

describe('story statuses', () => {
  it('shows drafts as Draft', () => {
    expect(storyStatus({ state: 'draft', archived_at: null })).toBe('draft');
  });
  it('shows published stories as Published', () => {
    expect(storyStatus({ state: 'published', archived_at: null })).toBe(
      'published',
    );
  });
  it('uses Archived when an archive flag exists', () => {
    expect(storyStatus({ state: 'draft', archived_at: '2026-10-03' })).toBe(
      'archived',
    );
  });
  it('never exposes the old Unpublished status', () => {
    expect(storyStatus({ state: 'unpublished', archived_at: null })).toBe(
      'draft',
    );
  });
});
