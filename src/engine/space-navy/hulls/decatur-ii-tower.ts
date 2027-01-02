import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { AFT, AFT_PORT, AFT_STARBOARD, FORE_PORT, FORE_STARBOARD, FRONT, PORT, STARBOARD, at, blink, coat, flat, moved, paint, patch, sides, star, type Ctx, type Place } from '../kit';
import { array, arrayFace, block, bulb, director, dome, door, facing, hatch, keep, louvers, panes, rail, whip, type Wall } from './decatur-ii-parts';

// Her two towers. Each is built standing on station 120 with its foot at 0, and set
// down on the back of her or under her keel. Four radars look out of each, a
// quarter of the sky for every one, so that the two see all of it between them.

const S = 120;
const corners = [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD];
/** The two long walls. `ahead` counts to the bow on both, so that one side is the mirror of the other. */
const flanks = [
  { face: PORT, k: -1 },
  { face: STARBOARD, k: 1 },
] as const;
const spot = (wall: Wall, k: number, ahead: number, up: number): Place => moved(wall.place, k * ahead, up);

/** What she was given, as every ship of the Navy wears it under her bridge: ribbons, a row for each war that did not happen. */
const ribbons: [edge: number, middle: number][][] = [
  [[0x2c5aa0, 0xf0b72f], [0xb33a2e, 0xf2f5f6], [0x3f7d4e, 0xd98a2b]],
  [[0xf0b72f, 0xb33a2e], [0x2c5aa0, 0xf2f5f6], [0xb33a2e, 0x24426e]],
  [[0x3f7d4e, 0xf2f5f6], [0xd98a2b, 0x2c5aa0], [0x24426e, 0xf0b72f]],
];

export function tower(c: Ctx) {
  // The deckhouse that she stands on.
  const base = keep(
    c,
    [
      { z: -1, s0: S - 29, s1: S + 30, w: 20.6, cut: 6.4, aft: 5 },
      { z: 4.9, s0: S - 28, s1: S + 27.6, w: 19.4, cut: 6.2, aft: 4.8 },
      { z: 5.3, s0: S - 27.6, s1: S + 27.2, w: 18.6, cut: 6, aft: 4.6 },
    ],
    paint.haze,
    paint.deck,
  );
  // The house of the radars, and the bridge over it.
  const house = keep(
    c,
    [
      { z: 5.2, s0: S - 20, s1: S + 23.6, w: 18.6, cut: 7.2, aft: 6.8 },
      { z: 18.4, s0: S - 15.4, s1: S + 14.6, w: 15, cut: 6.2, aft: 5.9 },
      { z: 18.9, s0: S - 16.2, s1: S + 15.7, w: 16.6, cut: 6.7, aft: 6.3 },
      { z: 22.7, s0: S - 15.7, s1: S + 14.6, w: 15.6, cut: 6.4, aft: 6.1 },
      { z: 23.1, s0: S - 15.9, s1: S + 14.8, w: 16, cut: 6.5, aft: 6.2 },
      { z: 25.2, s0: S - 14, s1: S + 10, w: 11.6, cut: 4.4, aft: 4.2 },
    ],
    (tier) => (tier === 1 || tier === 3 ? paint.shaded : paint.haze),
  );
  for (const face of corners) array(c, moved(house(0, face).place, 0, 0.7), 7.6, 8.8);
  for (const [face, n] of [
    [FRONT, 3],
    [FORE_PORT, 6],
    [FORE_STARBOARD, 6],
  ] as const)
    panes(c, house(2, face), n, [0.34, 0.74]);
  panes(c, house(2, PORT), 5, [0.34, 0.74], [0.04, 0.5], 0.5);
  panes(c, house(2, STARBOARD), 5, [0.34, 0.74], [0.5, 0.96], 0.5);

  for (const { face, k } of flanks) {
    const wall = house(0, face),
      foot = -wall.h / 2,
      low = base(0, face);
    door(c, spot(wall, k, -5.4, foot + 1.1));
    louvers(c, spot(wall, k, -3.2, foot + 5.4), 6.4, 3.4, 6);
    louvers(c, spot(low, k, -8, 0.4), 8, 2.4, 3);
    door(c, spot(low, k, 1.5, 0.1));
    if (!c.fine) continue;
    hatch(c, spot(wall, k, 4.6, foot + 2.4), 4.6, 2.6, paint.haze);
    hatch(c, spot(low, k, 8.5, 0.5), 7, 2.2, paint.haze);
    block(c, spot(wall, k, 2.4, 2.9), 4.9, 1.75, 0.12, paint.tar);
    ribbons.forEach((row, j) =>
      row.forEach(([edge, middle], i) => {
        const ribbon = spot(wall, k, 3.95 - i * 1.55, 3.44 - j * 0.54);
        patch(c, ribbon, 1.45, 0.44, edge, coat(2), 0.2);
        patch(c, ribbon, 0.6, 0.44, middle, coat(3), 0.24);
      }),
    );
    // A ladder from the deck to the bridge.
    for (let i = 0; i < 16; i++) patch(c, spot(wall, k, -7.4 + i * 0.08, foot + 0.9 + i * 0.78), 0.8, 0.16, paint.pale, coat(1), 0.16);
  }
  wings(c);
  spire(c);

  // The guide of her missiles looks aft from the terrace behind, and decoys stand beside it.
  director(c, S - 24, 0, 5.3, 1.7, Math.PI, 0.4);
  const z = 5.3,
    edge = (s: number, y: number): Vec3 => [at(s), y, z];
  rail(c, [edge(S - 20, 8.9), edge(S - 23.2, 8.9), edge(S - 27.2, 4.7), edge(S - 27.2, -4.7), edge(S - 23.2, -8.9), edge(S - 20, -8.9)]);
  rail(c, [edge(S + 22, 8.9), edge(S + 26.8, 3.3), edge(S + 26.8, -3.3), edge(S + 22, -8.9)]);
  const back = house(0, AFT);
  door(c, moved(back.place, 0, -back.h / 2 + 1.1));
}

/** The open wings of the bridge, where somebody stands who wants to see her side, with the running lights on them. */
function wings(c: Ctx) {
  for (const side of sides) {
    const section = (s: number, d: number): Vec3[] => [
      [at(s), side * 7.4, 16.6 + d],
      [at(s), side * (10.9 - d), 18.9 + d * 0.6],
      [at(s), side * (10.9 - d), 20.6],
      [at(s), side * 7.4, 20.6],
    ];
    const rings = [section(S - 1.4, 0.8), section(S - 0.4, 0), section(S + 5.6, 0), section(S + 6.6, 0.8)];
    const from = ([x, y, z]: Vec3): Vec3 => [x - at(S + 2.6), y - side * 8.6, z - 19.4];
    facing(c, from, ({ b }) => {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) b.quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i], i === 2 ? paint.deck : paint.haze);
      for (const r of [rings[0], rings[3]]) b.quad(r[0], r[1], r[2], r[3], paint.haze);
    });
    rail(c, [[at(S - 1.2), side * 8, 20.6], [at(S - 1.2), side * 10.3, 20.6], [at(S + 6.4), side * 10.3, 20.6], [at(S + 6.4), side * 8, 20.6]]);
    bulb(c, [at(S + 5), side * 11.1, 19.8], 0.5, side > 0 ? paint.port : paint.starboard);
  }
}

/** The mast that leans back, a tower on the tower, and what listens on it. */
function spire(c: Ctx) {
  const trunk = keep(
    c,
    [
      { z: 24.8, s0: S - 13, s1: S + 7.6, w: 9.4, cut: 2.8 },
      { z: 34.4, s0: S - 13.2, s1: S - 5.2, w: 4.4, cut: 1.3 },
    ],
    paint.haze,
  );
  keep(
    c,
    [
      { z: 28.7, s0: S - 13.9, s1: S + 2.4, w: 9.6, cut: 3 },
      { z: 29.3, s0: S - 14.3, s1: S + 2.9, w: 10.4, cut: 3.2 },
    ],
    paint.shaded,
    paint.deck,
    0,
  );
  keep(
    c,
    [
      { z: 34.2, s0: S - 13.8, s1: S - 4.6, w: 5.2, cut: 1.5 },
      { z: 34.9, s0: S - 13.8, s1: S - 4.6, w: 5.2, cut: 1.5 },
    ],
    paint.shaded,
    paint.shaded,
    0.15,
  );
  for (const side of sides) dome(c, S - 8.5, side * 4.3, 29.3, 0.85);
  for (const { face, k } of flanks) {
    const wall = trunk(0, face);
    for (const [ahead, up, w] of [
      [-3.6, 3, 1.5],
      [-1.6, 2.2, 1.5],
      [-4, -3.4, 2.2],
      [-0.6, -3.4, 2.2],
    ]) {
      if (c.fine) block(c, spot(wall, k, ahead, up), w, 1.5, 0.3, paint.pale, { bevel: 0.14, top: arrayFace });
    }
  }
  const front = trunk(0, FRONT);
  if (c.fine) for (let i = 0; i < 4; i++) patch(c, moved(front.place, 0, -4.4 + i * 2.6), front.w * 0.42, 1.5, paint.gap, coat(1), 0.06);
  dome(c, S + 6.6, 0, 25, 1.7);

  // The pole, with its yards and what hangs on them.
  const foot: Vec3 = [at(S - 9.6), 0, 34.7],
    top: Vec3 = [at(S - 12.4), 0, 41.2];
  kit.tube(c, foot, top, 0.62, paint.shaded, { r2: 0.22, seg: c.fine ? 10 : 5 });
  for (const [t, w] of [
    [0.26, 5.4],
    [0.6, 3.2],
  ]) {
    const x = foot[0] + (top[0] - foot[0]) * t,
      z = foot[2] + (top[2] - foot[2]) * t;
    kit.tube(c, [x, -w, z], [x, w, z], 0.2, paint.shaded, { seg: 6 });
    for (const side of sides)
      for (const q of c.fine ? [0.55, 1] : [1]) {
        c.b.box(x, side * w * q, z + 0.45, 0.42, 0.42, 0.8, paint.pale);
        if (c.fine) kit.tube(c, [x, side * w * q, z + 0.8], [x - 0.3, side * w * q, z + 2.5], 0.07, paint.shaded, { seg: 4 });
      }
  }
  bulb(c, [top[0], 0, top[2] + 0.3], 0.5, paint.alarm, blink(0.2));
  // Her flag is a steel plate, because there is no wind.
  const mast: Vec3 = [at(S - 11.4), 0, 38.8];
  kit.tube(c, mast, [at(S - 15.8), 0, 39.9], 0.12, paint.shaded, { seg: 4 });
  const cloth = (x: number, z: number): Vec3 => [at(S - 12 - x), 0, 36.4 + z + x * 0.25];
  c.b.quad(cloth(0, 0), cloth(3.8, 0), cloth(3.8, 2.3), cloth(0, 2.3), 0x24426e);
  for (const out of ['port', 'starboard'] as const) {
    const place = flat(S - 13.9, 0, 38, out);
    star(c, 0.95, place);
  }
  for (const side of sides) {
    whip(c, [at(S - 7), side * 6.2, 24.5], [at(S - 9.6), side * 7.8, 33]);
    whip(c, [at(S + 3), side * 5.2, 24.9], [at(S + 1.6), side * 6.6, 31]);
  }
}

/** The smaller one below. */
export function lowerTower(c: Ctx) {
  const base = keep(
    c,
    [
      { z: -1, s0: S - 22, s1: S + 22, w: 14, cut: 4.6 },
      { z: 3, s0: S - 21, s1: S + 20, w: 13, cut: 4.4 },
      { z: 3.3, s0: S - 20.6, s1: S + 19.6, w: 12.4, cut: 4.2 },
    ],
    paint.haze,
    paint.belt,
  );
  const house = keep(
    c,
    [
      { z: 3.2, s0: S - 15, s1: S + 16.6, w: 12.4, cut: 5.1 },
      { z: 12, s0: S - 11.8, s1: S + 9.6, w: 10.2, cut: 4.4 },
      { z: 12.4, s0: S - 12.4, s1: S + 10.4, w: 11.2, cut: 4.7 },
      { z: 15, s0: S - 12, s1: S + 9.6, w: 10.4, cut: 4.4 },
      { z: 16.2, s0: S - 10.6, s1: S + 6.6, w: 7.4, cut: 3 },
    ],
    (tier) => (tier === 1 ? paint.shaded : paint.haze),
  );
  for (const face of corners) array(c, moved(house(0, face).place, 0, 0.2), 5.3, 6);
  for (const face of [FRONT, FORE_PORT, FORE_STARBOARD]) panes(c, house(2, face), face === FRONT ? 2 : 4, [0.34, 0.74]);
  for (const { face, k } of flanks) {
    const wall = house(0, face),
      low = base(0, face);
    louvers(c, spot(wall, k, -3.6, -1.6), 5, 2.6, 5);
    hatch(c, spot(wall, k, 3.4, -1.4), 4, 2.8, paint.haze);
    hatch(c, spot(low, k, 6, 0.3), 6, 1.8, paint.haze);
    door(c, spot(low, k, -4, 0.2));
  }
  dome(c, S - 2, 0, 16, 2.5);
  director(c, S - 17.8, 0, 3.3, 1.4, Math.PI, 0.35);
  bulb(c, [at(S - 9), 0, 16.7], 0.5, paint.alarm, blink(0.7));
  for (const side of sides) {
    whip(c, [at(S - 9), side * 2.4, 16], [at(S - 15), side * 3.4, 22.5]);
    whip(c, [at(S + 3), side * 2.4, 16], [at(S + 1), side * 3.4, 20.5]);
  }
}
