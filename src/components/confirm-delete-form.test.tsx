import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDeleteForm } from './confirm-delete-form';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('permanent deletion confirmation', () => {
  it('does not submit when confirmation is cancelled', () => {
    const action = vi.fn();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { container } = render(
      <ConfirmDeleteForm
        action={action}
        field="postId"
        id="test-story"
        label="Delete story"
        message="Permanently delete this story?"
      />,
    );
    fireEvent.submit(container.querySelector('form')!);
    expect(confirm).toHaveBeenCalledWith('Permanently delete this story?');
    expect(action).not.toHaveBeenCalled();
  });
  it('submits only the confirmed record when accepted', async () => {
    const action = vi.fn(async (data: FormData) => {
      expect(data.get('pollId')).toBe('test-poll');
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <ConfirmDeleteForm
        action={action}
        field="pollId"
        id="test-poll"
        label="Delete poll"
        message="Delete this poll and its votes?"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete poll' }));
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    const data = action.mock.calls[0][0] as FormData;
    expect(data.get('pollId')).toBe('test-poll');
    expect(data.get('confirmDelete')).toBe('yes');
  });
});
