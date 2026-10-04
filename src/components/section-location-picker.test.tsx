import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SectionLocationPicker } from './section-location-picker';

vi.mock('@/app/admin/posts/actions', () => ({
  assignSectionLocationAction: vi.fn(),
  clearSectionLocationAction: vi.fn(),
  saveCustomSectionLocationAction: vi.fn(),
}));

const nara = {
  providerId: 'catalog:jp:nara',
  source: 'local_catalog',
  name: 'Nara',
  region: 'Nara',
  countryCode: 'JP',
  latitude: 34.6851,
  longitude: 135.8048,
  label: 'Nara, Nara, Japan',
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('live story city search', () => {
  it('searches after typing pauses, without Enter, and cancels stale requests', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ results: [nara] }) });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <SectionLocationPicker
        postId="post"
        sectionId="section"
        currentLocation={null}
      />,
    );
    const input = screen.getByLabelText('Search any city');
    fireEvent.change(input, { target: { value: 'N' } });
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Na' } });
    await act(() => vi.advanceTimersByTimeAsync(200));
    fireEvent.change(input, { target: { value: 'Nara' } });
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/admin/locations/search?q=Nara',
    );
    expect(
      screen.getByRole('button', { name: /Nara, Nara, Japan/ }),
    ).toBeInTheDocument();
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    fireEvent.change(input, { target: { value: 'Kyoto' } });
    expect(signal.aborted).toBe(true);
    expect(
      screen.queryByRole('button', { name: /Nara, Nara, Japan/ }),
    ).not.toBeInTheDocument();
  });
});
