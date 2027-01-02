import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import {
  AFT,
  AFT_PORT,
  AFT_STARBOARD,
  at,
  border,
  bridge,
  cells,
  dashes,
  figures,
  flat,
  FORE_PORT,
  FORE_STARBOARD,
  FRONT,
  house,
  mast,
  paint,
  patch,
  PORT,
  sides,
  star,
  STARBOARD,
  strip,
  stripe,
  type Ctx,
  type Flat,
  type Place,
} from '../kit';
import type { House } from '../../uncharted/navy-ships';
import { parkedMudskipper } from './mudskipper';
import { dome, eye, gun } from './tarawa-ii-parts';
import { facing, joint, member, pipe, plate, solid } from './mudskipper-parts';

// What stands on the back of the assault ship: a track that goes all the way round
// her under the edge of the deck, the deck with its spots, and the island.

/** The top of the deck, and the floor of the track below it. */
const DECK = 18;
export const TRACK = 12.4;
/** The edge of the deck from above, from the starboard bow round by port. */
const plan: Flat[] = [
  [238.4, -15],
  [238.4, 15],
  [228, 22],
  [208, 30],
  [198, 33],
  [34, 33],
  [16, 30.5],
  [9.6, 26],
  [9.6, -26],
  [16, -30.5],
  [34, -33],
  [198, -33],
  [208, -30],
  [228, -22],
];
/** Where two plates of the deck meet. */
const SEAM = 0x3b4147;
/** The island stands to starboard, as it always has, and the lane for the landers runs to port of it. */
const ISLAND = -24.6,
  LANE = 8;
/** The middle of each landing spot, and who stands there. */
const spots = Array.from({ length: 8 }, (_, i) => 29 + i * 24),
  landed = [1, 4, 6];

/** The plan at a height, drawn in by so much all round. */
const level = (z: number, draw: number): Vec3[] => plan.map(([s, y]) => [at(s > 120 ? s - draw : s + draw), Math.sign(y) * (Math.abs(y) - draw), z]);

/** A face of a house as a place to put things on, with its size. */
function faceOf(h: House, storey: number, face: number): { place: Place; w: number; tall: number } {
  const gap = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const w = gap(h.on(storey, face, 0, 0.5, 0), h.on(storey, face, 1, 0.5, 0)),
    tall = gap(h.on(storey, face, 0.5, 0, 0), h.on(storey, face, 0.5, 1, 0));
  return { place: (a, u, l) => h.on(storey, face, 0.5 + a / w, 0.5 + u / tall, l), w, tall };
}

/** Under the deck: a lit walk right round her, 1.2 kilometers of it, where somebody is always running. */
function track(c: Ctx) {
  const IN = 7.2;
  solid(c, [level(TRACK, IN), level(DECK - 2.4, IN)], paint.shaded, { ends: [false, false], glow: 0.14 });
  // Lamps under the edge of the deck, and arms that carry it.
  const [wall, edge, rail] = [level(DECK - 2.9, IN - 0.12), level(DECK - 2.6, 1), level(TRACK + 1.3, 4)];
  // The floor runs on past her bow, where she is narrower than her deck.
  solid(c, [level(TRACK - 0.5, 3.4), level(TRACK + 0.06, 3.4)], paint.haze, { cap: paint.belt });
  const n = plan.length;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      run = Math.hypot(wall[k][0] - wall[i][0], wall[k][1] - wall[i][1]),
      parts = Math.max(1, Math.round(run / (c.fine ? 8 : 40)));
    const on = (line: Vec3[], t: number, dz = 0): Vec3 => [line[i][0] + (line[k][0] - line[i][0]) * t, line[i][1] + (line[k][1] - line[i][1]) * t, line[i][2] + (line[k][2] - line[i][2]) * t + dz];
    for (let j = 0; j < parts; j++) {
      const [t0, t1] = [(j + 0.14) / parts, (j + 0.86) / parts];
      facing(c, [0, 0, DECK - 3], [on(wall, t0, -0.25), on(wall, t1, -0.25), on(wall, t1, 0.25), on(wall, t0, 0.25)], paint.warm, 1.7);
      if (!c.fine) continue;
      const t = j / parts;
      member(c, on(wall, t, -1.9), on(edge, t, -0.2), [0.6, 1.4], [0.6, 0.6], paint.haze, { cut: 0 });
      kit.tube(c, on(rail, t), on(rail, t, -1.3), 0.11, paint.pale, { seg: 4 });
    }
    if (c.fine && Math.abs(plan[i][0] - plan[k][0]) + Math.abs(plan[i][1] - plan[k][1]) > 2) pipe(c, [on(rail, 0), on(rail, 1)], 0.13, paint.pale, 4);
  }
}

function deck(c: Ctx, number: string, long: number) {
  solid(c, [level(DECK - 2.5, 0.9), level(DECK - 1.9, 0), level(DECK - 0.35, 0), level(DECK, 0.35)], paint.haze, { ends: [true, false], cap: paint.belt });
  const top = level(DECK, 0.35);
  c.b.patch([[...top, top[0]], [...top, top[0]].map((): Vec3 => [0, 0, DECK])], paint.deck);
  const Z = DECK + 0.12;
  // The plates that the deck is made of.
  if (c.fine) {
    for (let s = 17; s < 226; s += 12) stripe(c, [s, Math.max(-31.6, -60 + 0.15 * (238 - s) * 3)], [s, 31.6], 0.18, DECK + 0.05, SEAM);
    for (const y of [-20.5, -4, 20.6]) stripe(c, [11, y], [226, y], 0.18, DECK + 0.05, SEAM);
  }
  // The lane: its edges, its middle, and the red line that keeps people by the island.
  stripe(c, [12, 30.4], [206, 30.4], 0.7, Z, paint.white);
  dashes(c, [13, LANE], [212, LANE], 0.55, Z, paint.white, c.fine ? 30 : 12);
  stripe(c, [12, -15.2], [214, -15.2], 0.6, Z, paint.alarm);
  for (const [i, s] of spots.entries()) {
    const ring = (r: number): Vec3[] => Array.from({ length: (c.fine ? 40 : 12) + 1 }, (_, k, a = (k * 2 * Math.PI) / (c.fine ? 40 : 12)) => [at(s + r * Math.cos(a)), LANE + r * Math.sin(a), Z]);
    c.b.patch([ring(8.6), ring(7.9)], paint.white, 0.001);
    stripe(c, [s, LANE - 12.5], [s, LANE - 9.4], 0.6, Z, paint.yellow);
    stripe(c, [s, LANE + 9.4], [s, LANE + 12.5], 0.6, Z, paint.yellow);
    stripe(c, [s - 6.4, LANE], [s + 6.4, LANE], 0.45, Z, paint.yellow);
    figures(c, String(i + 1), 3.6, flat(s, LANE + 16, DECK, 'up'));
    if (landed.includes(i)) parkedMudskipper(c, s, LANE, DECK, long, false, c.fine ? 2 : 0);
  }
  figures(c, number, 15, flat(225, 2, DECK, 'up'));
  star(c, 6, flat(206, -9.5, DECK, 'up'));
  // Bars across the round-down, for whoever comes home from astern.
  for (let i = 0; i < 8; i++) stripe(c, [11.4, -11 + i * 5.4], [16.6, -11 + i * 5.4], 2, Z, paint.white);
  // Two lifts at the edge, and the doors that they serve.
  for (const [s, side] of [
    [101, 1],
    [58, -1],
  ]) {
    const [y0, y1] = [side * 32.6, side * 40.6];
    const box = (z: number, k: number): Vec3[] => [
      [at(s + 9.4 - k), y0, z],
      [at(s + 9.4 - k), y1 - side * k, z],
      [at(s - 9.4 + k), y1 - side * k, z],
      [at(s - 9.4 + k), y0, z],
    ];
    solid(c, [box(DECK - 1.9, 1), box(DECK - 1.2, 0), box(DECK, 0)], paint.haze, { ends: [true, true], cap: paint.shaded });
    border(c, s - 8.7, s + 8.7, Math.min(y0, y1) + 0.8, Math.max(y0, y1) - 0.8, Z, 0.5, paint.white);
    for (const d of [-7, 0, 7]) member(c, [at(s + d), side * 29.4, TRACK + 0.4], [at(s + d), side * 39, DECK - 1.8], [0.7, 1.6], [0.7, 0.7], paint.shaded, { cut: 0 });
    const door = flat(s, side * 26, TRACK + 1.6, side > 0 ? 'port' : 'starboard');
    patch(c, door, 15, 3, paint.warm, 0.8, 0.15);
  }
  // Two missile boxes, one at each end of the island.
  for (const s of [173, 68]) cells(c, flat(s, ISLAND + 0.6, DECK, 'up'), 11, 11, 4, 4);
  // Lamps along the edge, and what is parked out of the way.
  for (let i = 0; i < (c.fine ? 24 : 8); i++)
    for (const side of sides) {
      const s = 36 + (i * 162) / (c.fine ? 23 : 7);
      if (c.fine) c.b.box(at(s), side * 32.4, DECK + 0.15, 0.55, 0.55, 0.45, 0x6fd8ff, 2);
      else patch(c, flat(s, side * 32.3, DECK, 'up'), 0.7, 0.9, 0x6fd8ff, 2, 0.12);
    }
  if (c.fine)
    for (const [i, [s, y]] of ([[46, -19], [50.5, -19], [46, -22.5], [184, -19], [188.5, -19], [188.5, -22.5], [150, -14], [92, -13.6]] as Flat[]).entries()) {
      const hex = i % 4 === 3 ? paint.alarm : paint.yellow;
      kit.slab(c, s - 1.5, s + 1.5, y, 1.7, DECK + 0.25, DECK + 1, hex, { round: 0.2 });
      kit.slab(c, s - 1.2, s - 0.1, y, 1.3, DECK + 0.9, DECK + 1.7, paint.shaded, { round: 0.2 });
    }
}

/** Long and low, with a tower at each end of it: one to steer by, and one to land by. */
function island(c: Ctx, number: string) {
  const isle = house(
    c,
    [
      { z: DECK, s0: 80, s1: 161, w: 12.6, cut: 3.4, y: ISLAND },
      { z: 25.2, s0: 82, s1: 158, w: 11, cut: 3.2, y: ISLAND },
      { z: 25.4, s0: 81, s1: 160, w: 12.8, cut: 4, y: ISLAND },
      { z: 29, s0: 81.8, s1: 159.2, w: 12.2, cut: 3.8, y: ISLAND },
    ],
    (j) => (j === 1 ? paint.pale : paint.haze),
  );
  bridge(c, isle, 2, 0.26, 0.8);
  for (const face of [PORT, STARBOARD]) {
    const side = faceOf(isle, 0, face),
      bow = face === PORT ? -1 : 1;
    figures(c, number, 5.4, (a, u, l) => side.place(a + bow * 29, u, l));
    star(c, 2.7, (a, u, l) => side.place(a + bow * 20, u, l));
    for (let i = 0; i < 4; i++) {
      // Doors to the deck, each with a lamp over it.
      const x = -bow * (2 + i * 9);
      patch(c, (a, u, l) => side.place(a + x, u - 1.6, l), 2.2, 3.6, paint.gap);
      patch(c, (a, u, l) => side.place(a + x, u + 0.9, l), 2.2, 0.4, paint.warm, 1.5);
    }
    for (const row of [1.9])
      for (let i = 0; i < (c.fine ? 22 : 0); i++) if (i % 5 !== 3) patch(c, (a, u, l) => side.place(a - bow * (-14 + i * 2.2), u + row, l), 0.9, 0.7, i % 7 === 2 ? paint.white : paint.warm, 1.3);
  }
  const towers: [s: number, top: number, tall: number][] = [
    [143, 41, 11],
    [98, 38.6, 9],
  ];
  for (const [n, [s, top, tall]] of towers.entries()) {
    const h = house(
      c,
      [
        { z: 29, s0: s - 11, s1: s + 11, w: 11.6, cut: 4.6, y: ISLAND },
        { z: top, s0: s - 7.4, s1: s + 6.4, w: 7.8, cut: 3.1, y: ISLAND },
        { z: top + 0.2, s0: s - 8, s1: s + 7, w: 8.8, cut: 3.4, y: ISLAND },
        { z: top + 1.6, s0: s - 7.6, s1: s + 6.6, w: 8.2, cut: 3.2, y: ISLAND },
      ],
      (j, face) => (j === 0 && face % 2 ? paint.pale : paint.haze),
    );
    for (const face of [FORE_PORT, AFT_PORT, AFT_STARBOARD, FORE_STARBOARD]) {
      const { place, w, tall: high } = faceOf(h, 0, face);
      eye(c, place, w * 0.86, high * 0.62);
    }
    for (const face of [PORT, STARBOARD]) for (const u of [0.3, 0.55]) strip(c, h, 0, face, [0.24, 0.76, u, u + 0.07], paint.warm, 1.1);
    strip(c, h, 0, n ? AFT : FRONT, [0.2, 0.8, 0.62, 0.74], paint.glass, 0.7);
    if (c.fine) mast(c, s - 1, ISLAND, top + 1.5, tall, n ? -1.4 : 1.4);
    else {
      member(c, [at(s - 1), ISLAND, top + 1.5], [at(s - 1), ISLAND, top + tall + 1.5], [0.9, 0.9], [0.5, 0.5], paint.shaded);
      for (const [t, w] of [[0.5, 4.2], [0.74, 2.8]]) patch(c, flat(s - 1, ISLAND, top + 1.5 + tall * t, 'fore'), 2 * w, 0.5, paint.shaded, 0, 0.3);
      c.b.box(at(s - 1), ISLAND, top + tall + 1.8, 0.8, 0.8, 0.8, paint.alarm, 2.4);
    }
    dome(c, s + 4, ISLAND, top + 1.5, 1.8);
  }
  // The glass balcony from which the deck is run, and two white domes that listen.
  const box = (k: number, z: number, y: number): Vec3[] => [
    [at(112 - k), ISLAND + 5.6, z],
    [at(112 - k), y, z],
    [at(94 + k), y, z],
    [at(94 + k), ISLAND + 5.6, z],
  ];
  solid(c, [box(1.4, 29, ISLAND + 7), box(0, 30.4, ISLAND + 9.4)], paint.haze, { ends: [true, false] });
  solid(c, [box(0, 30.4, ISLAND + 9.4), box(0.5, 33, ISLAND + 9)], (_, i) => (i === 3 ? paint.haze : paint.glass), { ends: [false, false], glow: 0.6 });
  if (c.fine) for (let i = 0; i <= 6; i++) member(c, [at(94.4 + i * 2.87), ISLAND + 9.45, 30.4], [at(94.9 + i * 2.7), ISLAND + 9.05, 33], [0.35, 0.3], [0.35, 0.3], paint.haze, { up: [0, 1, 0], cut: 0 });
  solid(c, [box(-0.4, 33, ISLAND + 9.8), box(0.2, 33.7, ISLAND + 9.4)], paint.haze, { ends: [true, true] });
  for (const [s, r] of [
    [126.4, 3],
    [119.4, 2.2],
  ])
    dome(c, s, ISLAND, 29, r);
  if (c.fine) {
    // Floodlights along the top of the island, turned to the deck.
    for (const s of [86, 116, 128, 156]) {
      kit.tube(c, [at(s), ISLAND + 5.4, 29], [at(s), ISLAND + 6.4, 31], 0.2, paint.shaded, { seg: 5 });
      c.b.box(at(s), ISLAND + 6.6, 31.2, 1.8, 0.7, 0.9, paint.white, 2);
    }
    for (const s of [88, 152]) joint(c, [at(s), ISLAND - 6.2, 27], [at(s), ISLAND - 8, 27], 1.3, paint.pale);
  }
}

/** Four of her six close-in guns, each on a step at a corner. The other two hang below her. */
function guns(c: Ctx) {
  for (const [s, y, aim] of [
    [218, 28.2, 1],
    [218, -28.2, 1],
    [27, 34.8, -1],
    [27, -34.8, -1],
  ]) {
    const side = Math.sign(y),
      z = s > 100 ? 14.6 : 12;
    if (s > 100) member(c, [at(s), side * 20, z - 1.4], [at(s), y + side * 1.4, z - 0.6], [7, 3.4], [5.4, 1.6], paint.shaded, { cut: 0.1 });
    plate(c, [[-3, -2.6], [3, -2.6], [3, 2.6], [-3, 2.6]].map(([a, b]): Vec3 => [at(s + a), y + b, z]), [0, 0, 1], 0.8, paint.haze, { bevel: 0.25 });
    gun(c, s, y, z + 0.7, 1.3, aim);
  }
}

export function topside(c: Ctx, number: string, long: number) {
  track(c);
  deck(c, number, long);
  island(c, number);
  guns(c);
  // Red to port and green to starboard, and a white one at each end.
  for (const side of sides) kit.beacon(c, 196, side * 33.2, DECK - 1, side > 0 ? paint.port : paint.starboard, 1.4);
  kit.beacon(c, 238.4, 0, DECK - 1, paint.white, 1.1);
}
