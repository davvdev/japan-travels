import { describe, expect, it } from 'vitest';
import {
  visibleCityLabelIds,
  type MapLabelCandidate,
} from './label-visibility';

const cities: MapLabelCandidate[] = Array.from({ length: 15 }, (_, index) => ({
  id: String(index),
  point: { x: 20 + index * 20, y: 300 + (index % 3) * 30 },
  storyCount: 1,
  selected: false,
  related: false,
  recent: false,
}));
const phone = { width: 390, height: 844, compact: true, zoom: 4 };

describe('progressive phone city names', () => {
  it('keeps every label on desktop and at close phone zooms', () => {
    expect(visibleCityLabelIds(cities, { ...phone, compact: false }).size).toBe(
      15,
    );
    expect(visibleCityLabelIds(cities, { ...phone, zoom: 6.5 }).size).toBe(15);
  });

  it('shows a small, geographically spread selection, then more when zooming in', () => {
    const wide = visibleCityLabelIds(cities, phone);
    expect(wide.size).toBe(4);
    expect(wide).toContain('0');
    expect(wide).toContain('14');
    expect(visibleCityLabelIds(cities, { ...phone, zoom: 6 }).size).toBe(8);
    expect(
      visibleCityLabelIds(cities, { ...phone, width: 320, height: 740 }).size,
    ).toBe(3);
    expect(
      visibleCityLabelIds(cities, { ...phone, width: 740, height: 360 }).size,
    ).toBe(3);
  });

  it('prioritizes the selected city, trip stops and latest locations', () => {
    const candidates = cities.map((city, index) => ({
      ...city,
      selected: index === 5,
      related: index === 6,
      recent: index === 7,
    }));
    const before = structuredClone(candidates);
    const visible = visibleCityLabelIds(candidates, { ...phone, width: 320 });
    expect(visible).toEqual(new Set(['5', '6', '7']));
    expect(candidates).toEqual(before);
    expect(visibleCityLabelIds(candidates, { ...phone, width: 320 })).toEqual(
      visible,
    );
    expect(visibleCityLabelIds([], phone).size).toBe(0);
  });
});
