import { describe, expect, it } from 'vitest';
import { placeCityLabel, type LabelBox } from './label-placement';

describe('individual city labels', () => {
  it('keeps three close labels separate and clear of the header without moving their coordinates', () => {
    const occupied: LabelBox[] = [{ x: 0, y: 0, width: 400, height: 180 }];
    const points = [
      { x: 200, y: 190 },
      { x: 195, y: 205 },
      { x: 215, y: 205 },
    ];
    const snapshot = structuredClone(points);
    for (const point of points) placeCityLabel(point, 100, 44, occupied);
    expect(points).toEqual(snapshot);
    const boxes = occupied.slice(1);
    expect(boxes).toHaveLength(3);
    for (const [index, box] of boxes.entries()) {
      expect(box.y).toBeGreaterThanOrEqual(180);
      for (const other of boxes.slice(index + 1)) {
        expect(
          box.x + box.width <= other.x ||
            other.x + other.width <= box.x ||
            box.y + box.height <= other.y ||
            other.y + other.height <= box.y,
        ).toBe(true);
      }
    }
  });
  it('keeps each label available even with identical representative coordinates', () => {
    const occupied: LabelBox[] = [];
    const offsets = Array.from({ length: 40 }, () =>
      placeCityLabel({ x: 300, y: 300 }, 110, 44, occupied),
    );
    expect(new Set(offsets.map((offset) => offset.join(','))).size).toBe(40);
    expect(occupied).toHaveLength(40);
  });
  it('keeps labels at the phone edges inside the map viewport', () => {
    const occupied: LabelBox[] = [{ x: 0, y: 0, width: 400, height: 190 }];
    for (const point of [
      { x: 380, y: 820 },
      { x: 390, y: 830 },
      { x: 15, y: 210 },
    ]) {
      placeCityLabel(point, 90, 44, occupied, { width: 400, height: 850 });
    }
    for (const box of occupied.slice(1)) {
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.y).toBeGreaterThanOrEqual(190);
      expect(box.x + box.width).toBeLessThanOrEqual(392);
      expect(box.y + box.height).toBeLessThanOrEqual(842);
    }
  });
  it('packs a crowded view near the cities without scattering labels across the phone', () => {
    const occupied: LabelBox[] = [
      { x: 0, y: 0, width: 320, height: 154 },
      { x: 264, y: 160, width: 44, height: 142 },
      { x: 12, y: 570, width: 184, height: 32 },
    ];
    const controls = occupied.length;
    const offsets = Array.from({ length: 15 }, (_, index) =>
      placeCityLabel(
        { x: 120 + (index % 3) * 12, y: 300 + Math.floor(index / 3) * 9 },
        72,
        44,
        occupied,
        { width: 320, height: 640 },
      ),
    );
    for (const [index, box] of occupied.slice(controls).entries()) {
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.y).toBeGreaterThanOrEqual(154);
      expect(box.x + box.width).toBeLessThanOrEqual(312);
      expect(box.y + box.height).toBeLessThanOrEqual(632);
      expect(Math.hypot(...offsets[index])).toBeLessThan(225);
      for (const other of occupied.filter((other) => other !== box)) {
        expect(
          box.x + box.width <= other.x ||
            other.x + other.width <= box.x ||
            box.y + box.height <= other.y ||
            other.y + other.height <= box.y,
        ).toBe(true);
      }
    }
  });
  it('never falls back to placing labels below a full viewport', () => {
    const occupied: LabelBox[] = [];
    for (let index = 0; index < 50; index++)
      placeCityLabel({ x: 160, y: 200 }, 100, 44, occupied, {
        width: 320,
        height: 400,
      });
    for (const box of occupied) {
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.y).toBeGreaterThanOrEqual(8);
      expect(box.x + box.width).toBeLessThanOrEqual(312);
      expect(box.y + box.height).toBeLessThanOrEqual(392);
    }
  });
});
