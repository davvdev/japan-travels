import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PollBuilder } from './poll-builder';

afterEach(cleanup);

const places = [
  { id: 'nara', name: 'Nara', slug: 'nara', region: 'Nara', countryCode: 'JP' },
  {
    id: 'narita',
    name: 'Narita',
    slug: 'narita',
    region: 'Chiba',
    countryCode: 'JP',
  },
];

describe('poll choice editor', () => {
  it('uses closing dates at 11:59 PM Montreal time and has no copy placeholders', () => {
    const { container } = render(<PollBuilder action={vi.fn()} places={[]} />);
    expect(screen.getByLabelText('Question')).not.toHaveAttribute(
      'placeholder',
    );
    expect(
      screen.getByLabelText('A little context (optional)'),
    ).not.toHaveAttribute('placeholder');
    const closing = screen.getByLabelText('Close voting (optional)');
    expect(closing).toHaveAttribute('type', 'date');
    fireEvent.change(closing, { target: { value: '2027-01-15' } });
    expect(container.querySelector('input[name="closesAt"]')).toHaveValue(
      '2027-01-16T04:59:00.000Z',
    );
    fireEvent.change(closing, { target: { value: '2027-07-15' } });
    expect(container.querySelector('input[name="closesAt"]')).toHaveValue(
      '2027-07-16T03:59:00.000Z',
    );
    fireEvent.change(closing, { target: { value: '' } });
    expect(container.querySelector('input[name="closesAt"]')).toHaveValue('');
  });
  it('has free-text choices, without separate select fields or example hints', () => {
    const { container } = render(<PollBuilder action={vi.fn()} places={[]} />);
    expect(screen.getByLabelText('Option 1')).not.toHaveAttribute(
      'placeholder',
    );
    expect(screen.getByLabelText('Option 2')).not.toHaveAttribute(
      'placeholder',
    );
    expect(container.querySelector('select')).toBeNull();
  });
  it('uses native datalists rather than a custom popup', () => {
    const { container } = render(
      <PollBuilder action={vi.fn()} places={places} />,
    );
    const input = screen.getByLabelText('Option 1');
    expect(input).toHaveAttribute('list', 'poll-option-0-places');
    expect(
      container.querySelectorAll('#poll-option-0-places option'),
    ).toHaveLength(2);
    expect(
      container.querySelector('#poll-option-0-places option'),
    ).toHaveAttribute('value', 'Nara');
    expect(container.querySelector('.poll-destination-list')).toBeNull();
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });
  it('links a native selection and clears it when edited to a custom destination', () => {
    const action = vi.fn();
    const { container } = render(
      <PollBuilder action={action} places={places} />,
    );
    const input = screen.getByRole('combobox', { name: 'Option 1' });
    fireEvent.change(input, { target: { value: 'Nara' } });
    expect(input).toHaveValue('Nara');
    expect(container.querySelector('input[name="optionPlaceId"]')).toHaveValue(
      'nara',
    );
    expect(action).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'A new destination' } });
    expect(input).toHaveValue('A new destination');
    expect(container.querySelector('input[name="optionPlaceId"]')).toHaveValue(
      '',
    );
    expect(action).not.toHaveBeenCalled();
  });
  it('leaves keyboard navigation and selection to the browser', () => {
    const { container } = render(
      <PollBuilder action={vi.fn()} places={places} />,
    );
    const input = screen.getByLabelText('Option 1');
    fireEvent.change(input, { target: { value: 'Na' } });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(fireEvent.keyDown(input, { key: 'ArrowUp', cancelable: true })).toBe(
      true,
    );
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(
      fireEvent.keyDown(input, { key: 'ArrowDown', cancelable: true }),
    ).toBe(true);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveValue('Na');
    expect(fireEvent.keyDown(input, { key: 'Enter', cancelable: true })).toBe(
      true,
    );
    expect(container.querySelector('.poll-destination-list')).toBeNull();
  });
  it('keeps native datalists and selections independent across added/removed choices', () => {
    const { container } = render(
      <PollBuilder action={vi.fn()} places={places} />,
    );
    const first = screen.getByLabelText('Option 1');
    fireEvent.change(first, { target: { value: 'Nara' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add another choice' }));
    const third = screen.getByLabelText('Option 3');
    fireEvent.change(third, { target: { value: 'Narita' } });
    expect(third).toHaveAttribute('list', 'poll-option-2-places');
    fireEvent.click(screen.getByRole('button', { name: 'Remove option 2' }));
    const data = new FormData(container.querySelector('form')!);
    expect(data.getAll('optionLabel')).toEqual(['Nara', 'Narita']);
    expect(data.getAll('optionPlaceId')).toEqual(['nara', 'narita']);
  });
  it('distinguishes native selections for places with the same name', () => {
    const { container } = render(
      <PollBuilder
        action={vi.fn()}
        places={[
          ...places,
          {
            ...places[0],
            id: 'other-nara',
            region: 'Other region',
            countryCode: 'US',
          },
        ]}
      />,
    );
    const input = screen.getByLabelText('Option 1');
    fireEvent.change(input, { target: { value: 'Nara' } });
    expect(container.querySelector('input[name="optionPlaceId"]')).toHaveValue(
      '',
    );
    fireEvent.change(input, { target: { value: 'Nara (Other region, US)' } });
    expect(input).toHaveValue('Nara');
    expect(container.querySelector('input[name="optionPlaceId"]')).toHaveValue(
      'other-nara',
    );
  });
});
