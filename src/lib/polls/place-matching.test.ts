import { describe, expect, it } from 'vitest';
import { matchingPollPlace, pollPlaceSuggestions } from './place-matching';

const places = [
  { id: 'nara', name: 'Nara', region: 'Nara', countryCode: 'JP' },
  { id: 'montreal', name: 'Montréal', region: 'Quebec', countryCode: 'CA' },
];

describe('free-text poll destinations', () => {
  it('recognizes uniquely named existing cities even without explicit selection', () => {
    expect(matchingPollPlace(' nARA ', places)).toBe('nara');
    expect(matchingPollPlace('Montreal', places)).toBe('montreal');
    expect(matchingPollPlace('a new destination', places)).toBeNull();
    expect(matchingPollPlace('Nara day trip', places)).toBeNull();
  });
  it('does not silently choose between cities with the same name', () => {
    expect(
      matchingPollPlace('Nara', [
        ...places,
        { ...places[0], id: 'other-nara', countryCode: 'US' },
      ]),
    ).toBeNull();
  });
  it('uses an explicit selection to distinguish places with the same name', () => {
    const ambiguous = [
      ...places,
      { ...places[0], id: 'other-nara', countryCode: 'US' },
    ];
    expect(matchingPollPlace('Nara', ambiguous, 'other-nara')).toBe(
      'other-nara',
    );
    expect(matchingPollPlace('Nara', ambiguous, 'nara')).toBe('nara');
  });
  it('rejects selected IDs that are unknown or do not match the current label', () => {
    expect(matchingPollPlace('Nara', places, 'unknown')).toBeNull();
    expect(matchingPollPlace('Montréal', places, 'nara')).toBeNull();
    expect(matchingPollPlace('Nara day trip', places, 'nara')).toBeNull();
  });
  it('provides all existing cities to native datalist filtering', () => {
    expect(pollPlaceSuggestions([])).toEqual([]);
    expect(pollPlaceSuggestions(places)).toEqual([
      { place: places[0], value: 'Nara' },
      { place: places[1], value: 'Montréal' },
    ]);
  });
  it('provides distinct native values for namesakes without changing city names', () => {
    const other = {
      ...places[0],
      id: 'other-nara',
      region: null,
      countryCode: 'US',
    };
    expect(pollPlaceSuggestions([places[0], other])).toEqual([
      { place: places[0], value: 'Nara (Nara, JP)' },
      { place: other, value: 'Nara (US)' },
    ]);
  });
});
