import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/app/admin/posts/actions', () => ({
  saveCustomSectionLocationAction: vi.fn(),
}));
vi.mock('./custom-location-map', () => ({
  CustomLocationMap: ({
    onChange,
  }: {
    onChange: (point: { latitude: number; longitude: number }) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange({ latitude: 45.5, longitude: -73.9 })}
    >
      Choose synthetic pin
    </button>
  ),
}));
import { CustomLocationForm } from './custom-location-form';

afterEach(cleanup);
describe('custom worldwide location form', () => {
  it('requires a selected pin before saving and fills coordinates from the map', () => {
    render(
      <CustomLocationForm
        postId="post"
        sectionId="section"
        suggestedName="Île-Bizard"
      />,
    );
    expect(screen.getByLabelText('Place name')).toHaveValue('Île-Bizard');
    expect(screen.getByRole('button', { name: 'Save place' })).toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Choose synthetic pin' }),
    );
    expect(screen.getByLabelText('Latitude')).toHaveValue(45.5);
    expect(screen.getByLabelText('Longitude')).toHaveValue(-73.9);
    expect(screen.getByRole('button', { name: 'Save place' })).toBeEnabled();
  });
  it('supports keyboard coordinate entry and refuses invalid ranges', () => {
    render(
      <CustomLocationForm postId="post" sectionId="section" suggestedName="" />,
    );
    fireEvent.change(screen.getByLabelText('Latitude'), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByLabelText('Longitude'), {
      target: { value: '0' },
    });
    expect(screen.getByRole('button', { name: 'Save place' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Latitude'), {
      target: { value: '91' },
    });
    expect(screen.getByRole('button', { name: 'Save place' })).toBeDisabled();
  });
});
