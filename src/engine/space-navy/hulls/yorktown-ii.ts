import { bay, cells, collar, driveBlock, figures, FORE_PORT, FORE_STARBOARD, house, lights, paint, radar, slabHull, thrusters, type Ctx } from '../kit';
import type { Collar, SpaceHull } from '../types';

// The fleet carrier, Flight II. So far only her bulk: a stand-in until she is drawn.

const collars: Collar[] = [
  { s: 84, y: 24, z: -6, out: 'port' },
  { s: 84, y: -24, z: -6, out: 'starboard' },
];

function build(c: Ctx, number: string) {
  const bays: [number, number][] = [
    [96, 124],
    [140, 168],
  ];
  const hull = slabHull(
    c,
    [
      [18, [10, -24], [20, -18], [24, -4], [30, 10], [30, 14]],
      [60, [13, -27], [22, -20], [25, -4], [37, 10], [37, 14]],
      [150, [12, -24], [20, -17], [22, -3], [35, 10], [35, 14]],
      [210, [7, -15], [13, -11], [15, -1], [22, 10], [22, 14]],
      [238, [3, -7], [6, -5], [8, 2], [13, 10], [13, 14]],
    ],
    (face, s) => (face === 'deck' ? paint.deck : face === 1 && bays.some(([a, b]) => s > a && s < b) ? -1 : face === 0 || face === 'keel' ? paint.belt : paint.haze),
    { marks: bays.flat() },
  );
  for (const [a, b] of bays) for (const side of [-1, 1]) bay(c, hull.on(1, side, (a + b) / 2), b - a, 14, 16);
  driveBlock(c, { s1: 24, z: -6, w: 52, h: 34, bells: [-16, 0, 16].map((y) => [y, 0, 7.4]) });
  const isle = house(
    c,
    [
      { z: 14, s0: 84, s1: 112, w: 10, cut: 3, y: -27 },
      { z: 26, s0: 86, s1: 110, w: 9, cut: 3, y: -27 },
      { z: 38, s0: 92, s1: 106, w: 7, cut: 2.6, y: -27 },
    ],
    paint.haze,
  );
  for (const face of [FORE_PORT, FORE_STARBOARD]) radar(c, (a, u, l) => isle.on(1, face, 0.5 + a / 5, 0.5 + u / 12, l), 2.6, 6);
  figures(c, number, 16, hull.deck(206));
  for (const side of [-1, 1]) {
    figures(c, number, 7, hull.on(1, side, 218));
    collar(c, hull.on(1, side, 84), 2.6);
    for (const s of [36, 200]) thrusters(c, hull.on(0, side, s), 2.6);
  }
  cells(c, hull.keel(190), 8, 16, 4, 8);
  lights(c, 110, 37.5, 12, 1.2);
}

export const yorktownII: SpaceHull = { build, collars };
