import { describe, expect, it } from 'vitest';

import {
  describeLocationReview,
  describeProcessedLocation,
} from './location-status';

describe('media location status', () => {
  it('distinguishes GPS without a catalog match from missing GPS', () => {
    expect(describeLocationReview({ hasGps: true, source: 'none' })).toBe(
      'GPS metadata found; no city matched the current local catalog',
    );
    expect(describeLocationReview({ hasGps: false, source: 'none' })).toBe(
      'No GPS metadata found; choose the city manually',
    );
  });

  it('describes catalog and manual location decisions', () => {
    expect(
      describeLocationReview({ hasGps: true, source: 'local_catalog' }),
    ).toBe('Suggested from the current local Japan catalog');
    expect(describeLocationReview({ hasGps: true, source: 'manual' })).toBe(
      'Manually confirmed',
    );
  });

  it('summarizes newly processed locations without exposing coordinates', () => {
    expect(
      describeProcessedLocation({
        hasGps: true,
        suggestedCity: null,
        suggestedRegion: null,
      }),
    ).toBe('GPS found · choose a city manually');
    expect(
      describeProcessedLocation({
        hasGps: false,
        suggestedCity: null,
        suggestedRegion: null,
      }),
    ).toBe('No GPS found · choose a city manually');
    expect(
      describeProcessedLocation({
        hasGps: true,
        suggestedCity: 'Nara',
        suggestedRegion: 'Nara',
      }),
    ).toBe('Nara, Nara');
  });
});
