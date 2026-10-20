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
  for (let ring = 0; ring < 16; ring++) {
    const offsets =
      ring === 0
        ? [[0, -height / 2 - 16]]
        : [
            [0, -ring * (height + 8)],
            [0, ring * (height + 8)],
            [-ring * (width + 12), 0],
            [ring * (width + 12), 0],
            [-ring * (width + 12), -ring * (height + 8)],
            [ring * (width + 12), ring * (height + 8)],
            [-ring * (width + 12), ring * (height + 8)],
            [ring * (width + 12), -ring * (height + 8)],
          ];
    for (const [x, y] of offsets) {
      const box = {
        x: point.x + x - width / 2,
        y: point.y + y - height / 2,
        width,
        height,
      };
      const withinViewport =
        !viewport ||
        (box.x >= 8 &&
          box.y >= 8 &&
          box.x + width <= viewport.width - 8 &&
          box.y + height <= viewport.height - 8);
      if (withinViewport && !occupied.some((other) => overlaps(box, other))) {
        occupied.push(box);
        return [x, y] as [number, number];
      }
    }
  }
  const last = occupied.reduce(
    (bottom, box) => Math.max(bottom, box.y + box.height),
    point.y,
  );
  const offset: [number, number] = [0, last + height / 2 + 8 - point.y];
  occupied.push({ x: point.x - width / 2, y: last + 8, width, height });
  return offset;
}
