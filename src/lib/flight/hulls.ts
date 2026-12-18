import type { Hull } from './shipyard';

// Keel stations from stern to bow. The shipyard and chase camera share
// these half-beams so the silhouette identifies the ship in both views.
export const lines: Record<Hull, [number, number][]> = {
  Frigate: [
    [12, 23],
    [30, 25],
    [32, 43],
    [45, 43],
    [103, 22],
    [145, 20],
    [214, 8],
    [236, 2],
  ],
  Destroyer: [
    [6, 30],
    [54, 31],
    [86, 19],
    [142, 19],
    [163, 25],
    [202, 20],
    [227, 11],
    [235, 11],
  ],
  Cruiser: [
    [8, 38],
    [42, 44],
    [112, 44],
    [128, 32],
    [172, 32],
    [209, 20],
    [232, 8],
  ],
  Carrier: [
    [6, 52],
    [165, 52],
    [184, 46],
    [212, 46],
    [218, 37],
    [218, 20],
    [236, 14],
  ],
};
export function outline(hull: Hull) {
  const edge = lines[hull];
  return [
    ...edge,
    ...edge
      .slice()
      .reverse()
      .map(([x, y]) => [x, -y]),
  ]
    .map(([x, y]) => x + ',' + y)
    .join(' ');
}
