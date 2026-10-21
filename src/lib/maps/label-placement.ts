export type LabelBox = { x: number; y: number; width: number; height: number };

function overlaps(a: LabelBox, b: LabelBox) {
  return (
    a.x < b.x + b.width + 8 &&
    a.x + a.width + 8 > b.x &&
    a.y < b.y + b.height + 4 &&
    a.y + a.height + 4 > b.y
  );
}

// Move labels, never their geographic areas or underlying place coordinates.
export function placeCityLabel(
  point: { x: number; y: number },
  width: number,
  height: number,
  occupied: LabelBox[],
  viewport?: { width: number; height: number },
) {
  // The nearest usable position lies beside an occupied edge or the preferred
  // anchor. Search those edges instead of jumping out through coarse rings.
  const preferredY = point.y - height / 2 - 12;
  const xs = [point.x];
  const ys = [preferredY, point.y + height / 2 + 12, point.y];
  for (const box of occupied) {
    xs.push(box.x - width / 2 - 8, box.x + box.width + width / 2 + 8);
    ys.push(box.y - height / 2 - 4, box.y + box.height + height / 2 + 4);
  }
  const clamp = (value: number, size: number, limit?: number) =>
    limit === undefined
      ? value
      : Math.max(8 + size / 2, Math.min(limit - 8 - size / 2, value));
  const candidatesX = [
    ...new Set(xs.map((x) => clamp(x, width, viewport?.width))),
  ];
  const candidatesY = [
    ...new Set(ys.map((y) => clamp(y, height, viewport?.height))),
  ];
  let best: LabelBox | undefined;
  let bestScore = Infinity;
  for (const x of candidatesX)
    for (const y of candidatesY) {
      const score = (x - point.x) ** 2 + (y - preferredY) ** 2;
      if (score >= bestScore) continue;
      const box = { x: x - width / 2, y: y - height / 2, width, height };
      if (!occupied.some((other) => overlaps(box, other))) {
        best = box;
        bestScore = score;
      }
    }
  if (!best) {
    // A fully occupied viewport cannot fit every touch target. Keep individual
    // labels on the map in the least crowded slot rather than stacking them
    // below the screen. Zooming/search still exposes each city independently.
    let leastOverlap = Infinity;
    for (const x of candidatesX)
      for (const y of candidatesY) {
        const box = { x: x - width / 2, y: y - height / 2, width, height };
        const overlap = occupied.reduce(
          (total, other) =>
            total +
            Math.max(
              0,
              Math.min(box.x + width + 8, other.x + other.width + 8) -
                Math.max(box.x, other.x),
            ) *
              Math.max(
                0,
                Math.min(box.y + height + 4, other.y + other.height + 4) -
                  Math.max(box.y, other.y),
              ),
          0,
        );
        const score =
          overlap * 1e6 + (x - point.x) ** 2 + (y - preferredY) ** 2;
        if (score < leastOverlap) {
          leastOverlap = score;
          best = box;
        }
      }
  }
  const placed = best!;
  occupied.push(placed);
  return [placed.x + width / 2 - point.x, placed.y + height / 2 - point.y] as [
    number,
    number,
  ];
}
