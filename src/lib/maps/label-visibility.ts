export type MapLabelCandidate = {
  id: string;
  point: { x: number; y: number };
  storyCount: number;
  selected: boolean;
  related: boolean;
  recent: boolean;
};

// Only text labels are reduced. Municipal fills and their click targets remain
// on the map at every zoom; destinations never turn into numbered clusters.
export function visibleCityLabelIds(
  candidates: MapLabelCandidate[],
  viewport: { width: number; height: number; compact: boolean; zoom: number },
) {
  if (!viewport.compact || viewport.zoom >= 6.5)
    return new Set(candidates.map((candidate) => candidate.id));
  const base = Math.max(
    3,
    Math.min(
      6,
      Math.floor((viewport.width * Math.max(0, viewport.height - 200)) / 55000),
    ),
  );
  const budget = viewport.zoom < 5.5 ? base : Math.min(10, base * 2);
  const chosen: MapLabelCandidate[] = [];
  const remaining = [...candidates];
  const priority = (candidate: MapLabelCandidate) =>
    candidate.selected ? 3 : candidate.related ? 2 : candidate.recent ? 1 : 0;
  while (chosen.length < budget && remaining.length) {
    let best = 0;
    let bestRank = -1;
    let bestDistance = -Infinity;
    for (const [index, candidate] of remaining.entries()) {
      const rank = priority(candidate);
      const distance = chosen.length
        ? Math.min(
            ...chosen.map(
              (other) =>
                (candidate.point.x - other.point.x) ** 2 +
                (candidate.point.y - other.point.y) ** 2,
            ),
          )
        : candidate.storyCount;
      if (rank > bestRank || (rank === bestRank && distance > bestDistance)) {
        best = index;
        bestRank = rank;
        bestDistance = distance;
      }
    }
    chosen.push(remaining.splice(best, 1)[0]);
  }
  return new Set(chosen.map((candidate) => candidate.id));
}
