import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
  ash,
  lead,
  gun,
  soot,
  pit,
  crimson,
  blood,
  ember,
  flame,
  lamp,
  fillet,
  mirror,
  ease,
  stops,
  ring,
  sweep,
  plate,
  slab,
  pillar,
  blade,
  turret,
  muzzles,
  nozzle,
  windows,
  lights,
  type P2,
} from './kit';

// The Jung destroyer, a fast gun escort that hunts in packs. The shape is
// ours: a blade hull behind a knife stem, widening all the way to the stern
// quarters, with a flush foredeck for two turrets, a compact bridge tower, a
// raked radiator stack and three drives in a triangle. Everything is in
// thousandths of the length, measured from the stem.

// Station, half beam, deck and bottom of the hull.
const hull = [
  [1.5, 1.2, 2.6, -35.2],
  [20, 5.4, 23.8, -49],
  [24, 6.4, 26, -50.4],
  [40, 10.4, 26, -51],
  [80, 19, 26, -52],
  [150, 29.5, 26, -52],
  [260, 42, 26, -52],
  [420, 55, 26, -52],
  [620, 65.5, 26, -52],
  [760, 70.5, 26, -52],
  [850, 72, 26, -51],
  [900, 71, 26, -49],
  [930, 68.5, 26, -47],
];
// A narrow flat keel, a flared bottom, an upright belt and a chamfered deck
// edge. The keel is this share of the beam and the flare this share of the
// depth.
const keel = 0.3,
  chine = 0.44;
const section = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * keel, bottom],
      [half, bottom + (top - bottom) * chine],
      [half, top - 10],
      [half - Math.min(7, half * 0.5), top],
    ]),
    2.2,
    3,
  );
const beam = (s: number) => ease(hull, s)[1];
// Ring points of one flat of the hull section, between its rounded corners:
// 0 the flare, 1 the belt, 2 the deck chamfer and 3 the deck.
const flat = (n: number, starboard = false): [number, number] =>
  starboard ? [(6 - n) * 4 + 3, (7 - n) * 4] : [n * 4 + 3, (n + 1) * 4];

// The deckhouse under the bridge and the stack: station, half width and roof.
const house = [
  [426, 33, 32],
  [435, 41, 38],
  [544, 45, 38],
  [556, 23, 38],
  [612, 21, 38],
  [620, 15, 33],
];
const cabin = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 24],
      [half, top - 3.4],
      [half - 3.4, top],
    ]),
    1.2,
    2,
  );
// The spine from the stack to the drive block: station, half width and crest.
const spine = [
  [604, 9, 33.4],
  [890, 9, 33.4],
];
const ridge = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 24],
      [half, top - 2.6],
      [half - 2.6, top],
    ]),
    0.9,
    2,
  );

// An armored blister on each stern quarter, about its own centreline:
// station, half width, top and bottom.
const berth = 70.5;
const blister = [
  [786, 1.2, 8, -8],
  [804, 6, 17, -19],
  [892, 6, 17, -19],
  [910, 1.2, 10, -10],
];
const bulge = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.35, bottom],
      [half, bottom + 6],
      [half, top - 6],
      [half * 0.35, top],
    ]),
    2,
    3,
  );

// The drive block overhangs the transom: station, half width of the lower
// and the upper tier, top and bottom.
const drive = [
  [880, 50, 25, 28, -44],
  [900, 52, 29, 46, -45],
  [966, 52, 29, 46, -45],
  [988, 50, 27.5, 43.5, -43.5],
];
// A wide tier for the two lower drives and a narrow one for the upper drive,
// with a sloped shoulder between them.
const bank = ([, low, high, top, bottom]: number[]) =>
  fillet(
    mirror([
      [low - 4, bottom],
      [low, bottom + 5],
      [low, -7],
      [high, 5],
      [high, top - 7],
      [high - 6, top],
    ]),
    2.4,
    3,
  );

const point = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
const loop = (r: Vec3[]) => [...r, r[0]];
const round = (r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

// The two edges of a strip at a station, and the way out of the surface.
type Edge = (s: number) => { a: P2; c: P2; out: P2 };
// Between two heights on the upright belt.
const onWall =
  (side: number, z0: number, z1: number): Edge =>
  (s) => {
    const y = side * beam(s);
    return { a: [y, z0], c: [y, z1], out: [side, 0] };
  };
// Between two shares of the way up the flared bottom.
const onFlare =
  (side: number, t0: number, t1: number): Edge =>
  (s) => {
    const [, half, top, bottom] = ease(hull, s);
    const dy = half * (1 - keel),
      dz = (top - bottom) * chine,
      d = Math.hypot(dy, dz);
    const put = (t: number): P2 => [side * (half * keel + dy * t), bottom + dz * t];
    return { a: put(t0), c: put(t1), out: [(side * dz) / d, -dy / d] };
  };
// A raised plate from rows of points on the plating and the same points
// lifted off it, with a rim that drops back to the plating.
type Lifted = { foot: Vec3; top: Vec3 };
function raise(b: HullBuilder, rows: Lifted[][], paint: number, rim = paint, glow = 0) {
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    glow,
  );
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const e of [0, rows[0].length - 1]) b.patch([rows.map((r) => r[e].top), rows.map((r) => r[e].foot)], rim);
}
// A raised strip along the hull.
function strip(
  b: HullBuilder,
  from: number,
  to: number,
  edge: Edge,
  paint: number,
  o: { lift?: number; cap?: number; glow?: number; step?: number } = {},
) {
  const lift = o.lift ?? 1;
  const rows = stops(hull, o.step ?? 12, from, to).map((s) => {
    const { a, c, out } = edge(s);
    return [a, c].map(([y, z]) => ({
      foot: point(s, y - out[0] * 0.4, z - out[1] * 0.4),
      top: point(s, y + out[0] * lift, z + out[1] * lift),
    }));
  });
  raise(b, rows, paint, o.cap, o.glow);
}
// Armor on one side of the hull between two heights that change along its
// length. It follows the section round the chine.
function armor(
  b: HullBuilder,
  from: number,
  to: number,
  side: number,
  low: (s: number) => number,
  high: (s: number) => number,
  paint: number,
  rim: number,
  lift = 1.2,
) {
  const rows = stops(hull, 5, from, to).map((s) => {
    const outline = section(ease(hull, s)),
      z0 = low(s),
      z1 = high(s);
    return Array.from({ length: 21 }, (_, j) => {
      const z = z0 + ((z1 - z0) * j) / 20;
      let i = 1;
      while (i < 15 && outline[i][1] < z) i++;
      const [ya, za] = outline[i - 1],
        [yb, zb] = outline[i];
      const d = Math.hypot(yb - ya, zb - za) || 1,
        t = zb > za ? Math.min(1, Math.max(0, (z - za) / (zb - za))) : 0;
      const y = ya + (yb - ya) * t,
        ny = (zb - za) / d,
        nz = (ya - yb) / d;
      return {
        foot: point(s, side * (y - ny * 0.4), z - nz * 0.4),
        top: point(s, side * (y + ny * lift), z + nz * lift),
      };
    });
  });
  raise(b, rows, paint, rim);
}

// A launch tube: a barrel with a crimson collar round a dark mouth. The hoop
// gives the ring of a radius at a distance back from the mouth.
function tube(b: HullBuilder, hoop: (back: number, radius: number) => Vec3[], length: number, r: number) {
  b.skin([hoop(2.6, r), hoop(length - 1.2, r), hoop(length, r * 0.8)], gun, blood);
  b.patch([hoop(3, r), hoop(3, r * 1.2), hoop(0.6, r * 1.2), hoop(0, r * 1.08), hoop(0, r * 0.74)].map(loop), crimson);
  b.patch([hoop(0, r * 0.74), hoop(4, r * 0.7)].map(loop), pit);
  b.skin([hoop(4, r * 0.7), hoop(4.1, r * 0.7)], pit);
}

// A round pad or pedestal on a deck, with a bevelled top. A negative height
// hangs it under the keel.
const drum = (b: HullBuilder, s: number, y: number, z: number, r: number, h: number, paint: number) =>
  b.lathe(
    at(s),
    y * U,
    z * U,
    [
      [r, 0],
      [r, h * 0.7],
      [r - Math.abs(h) * 0.3, h],
      [0, h],
    ].map(([q, d]) => [q * U, d * U]),
    paint,
    0,
    'z',
    18,
  );

// A block standing off a raked forward face. The face meets its foot at a
// station and leans aft by the rake for each unit of height.
function pane(
  b: HullBuilder,
  [foot, base, rake]: number[],
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  lift: number,
  paint: number,
  glow = 0,
) {
  const corners = (out: number): Vec3[] =>
    [
      [y0, z0],
      [y1, z0],
      [y1, z1],
      [y0, z1],
    ].map(([y, z]) => point(foot + (z - base) * rake - out, y, z));
  b.skin([corners(-0.4), corners(lift)], paint, paint, glow);
}

// The three main turrets: station, deck height and aim. The second stands on
// a barbette to fire over the first, and the third faces aft from its house.
const battery = [
  [150, 27.4, 1],
  [262, 40, 1],
  [760, 42, -1],
];
const calibre = 18;
// The two forward turrets bear on the bow: four muzzles, in model units.
export const destroyerMuzzles: Vec3[] = battery.slice(0, 2).flatMap(([s, z]) => muzzles(s, 0, z, calibre));

export function destroyerGeometry() {
  const b = new HullBuilder();

  sweep(b, hull, section, lead, { step: 7, cap: gun });
  // The stem post: a dark blade, upright and raked back at the top.
  pillar(
    b,
    [
      { z: -50.4, s0: 19, s1: 27, y: 0, w: 3.4 },
      { z: -36, s0: 1.2, s1: 9.5, y: 0, w: 3.4 },
      { z: -33, s0: 0, s1: 9, y: 0, w: 3.4 },
      { z: 1, s0: 0, s1: 9, y: 0, w: 3.4 },
      { z: 4, s0: 1.5, s1: 10, y: 0, w: 3.4 },
      { z: 27.8, s0: 23.5, s1: 31, y: 0, w: 3.4 },
    ],
    gun,
    { cap: soot },
  );
  // Crimson cheeks wrap the flare and the belt of the bow and rake back to a
  // point along the belt. Two torpedo tubes open low in each, in housings
  // that fair back into the hull.
  for (const side of sides) {
    armor(
      b,
      10,
      126,
      side,
      (s) => ease(hull, s)[3] + 1.5 + Math.max(0, s - 58) * 0.9,
      (s) => ease(hull, s)[2] - 12.5,
      crimson,
      blood,
    );
    for (const [s, y, z] of [
      [38, 12.9, -21.5],
      [50, 12, -34.5],
    ]) {
      const box = (back: number, size: number, inboard = 0) =>
        ring(
          s + back,
          fillet(
            [
              [-size / 2, -size / 2],
              [size / 2, -size / 2],
              [size / 2, size / 2],
              [-size / 2, size / 2],
            ],
            size * 0.2,
            2,
          ),
          side * (y - inboard),
          z,
        );
      b.skin([box(0, 8.2), box(1, 9.2), box(9, 9.2), box(44, 5, 4.3)], gun, soot);
      tube(b, (back, radius) => ring(s - 0.9 + back, round(radius), side * y, z), 6, 3.2);
    }
  }

  // The deck, lighter than the sides, with crimson along both edges broken
  // at the deck joints.
  plate(b, hull, section, 34, 925, flat(3), ash, { lift: 0.3, cap: gun, step: 14 });
  for (const starboard of [false, true])
    for (const [from, to] of [
      [32, 69],
      [75, 201],
      [207, 301],
      [307, 421],
      [427, 597],
      [603, 717],
      [723, 801],
      [807, 925],
    ])
      plate(b, hull, section, from, to, flat(2, starboard), crimson, { lift: 0.5, cap: blood });
  for (const s of [72, 204, 304])
    slab(b, s - 0.8, s + 0.8, 0, 2 * beam(s) - 15, 25.6, 27.7, gun, { round: 0.3, bevel: 0.2 });

  // The foredeck: a hatch and two capstans in the bow, a breakwater, and the
  // first turret on its pad.
  slab(b, 40, 56, 0, 7, 25.8, 28, crimson, { round: 0.8, bevel: 1 });
  for (const side of sides) drum(b, 64, side * 4.5, 26.4, 1.8, 2.6, gun);
  b.skin(
    [-1, 0, 1].map((side) => {
      const s = 84 + Math.abs(side) * 16,
        y = side * 14.5;
      return [point(s, y, 26), point(s + 2.6, y, 26), point(s + 2.6, y, 30.6), point(s + 1.2, y, 30.6)];
    }),
    gun,
    soot,
  );
  drum(b, battery[0][0], 0, 26.4, 20.5, 1.2, gun);
  slab(b, 178, 198, 0, 26, 25.8, 28.2, crimson, { round: 1, bevel: 1.1 });
  for (const side of sides) {
    slab(b, 210, 224, side * 18, 9, 26, 29.4, gun, { round: 1.2, bevel: 1.5 });
    slab(b, 212.5, 221.5, side * 18, 6, 28.6, 30.2, soot, { round: 0.8, bevel: 0.7 });
  }
  // The barbette of the second turret, one step above the deck.
  pillar(
    b,
    [
      { z: 25.6, s0: 232, s1: 296, y: 0, w: 50 },
      { z: 36.5, s0: 235, s1: 294, y: 0, w: 48 },
      { z: 40, s0: 240, s1: 290, y: 0, w: 43 },
    ],
    lead,
    { cap: ash, round: 11 },
  );
  for (const side of sides) slab(b, 248, 282, side * 24.3, 1.4, 29, 34.4, crimson, { round: 0.5, bevel: 0.6 });
  // Hatches and lockers between the barbette and the bridge.
  slab(b, 312, 346, 0, 48, 25.8, 28.2, crimson, { round: 1.2, bevel: 1.1 });
  slab(b, 356, 408, 0, 36, 25.8, 28.6, gun, { round: 1.4, bevel: 1.2 });
  slab(b, 360, 404, 0, 29, 27.4, 29.6, soot, { round: 1, bevel: 1 });
  for (const side of sides) {
    slab(b, 322, 344, side * 36, 7, 26, 30, lead, { round: 1.2, bevel: 1.6 });
    slab(b, 366, 398, side * 26, 6, 26, 29.8, lead, { round: 1.2, bevel: 1.6 });
  }

  // The deckhouse, with a window row down each side.
  sweep(b, house, cabin, lead, { step: 10, cap: gun });
  windows(b, house, 440, 542, 32, 14, { size: 1.8, skip: 5 });
  // The bridge tower: three tiers, each with a raked forward face.
  pillar(
    b,
    [
      { z: 37.6, s0: 438, s1: 545, y: 0, w: 58 },
      { z: 49, s0: 443.5, s1: 543.5, y: 0, w: 58 },
      { z: 52, s0: 446.5, s1: 541, y: 0, w: 54 },
    ],
    lead,
    { cap: ash, round: 4 },
  );
  pillar(
    b,
    [
      { z: 51.6, s0: 451, s1: 536, y: 0, w: 44 },
      { z: 70, s0: 460, s1: 531, y: 0, w: 44 },
    ],
    lead,
    { cap: gun, round: 3 },
  );
  // One band of lit windows across the face and down both sides, under a
  // brow.
  const face = [451, 51.6, 9 / 18.4];
  pane(b, face, -18.6, 18.6, 58.2, 67, 0.7, soot);
  for (let i = 0; i < 6; i++) {
    const y = (i - 2.5) * 6;
    pane(b, face, y - 2.4, y + 2.4, 59.6, 65.6, 1.3, i === 4 ? flame : lamp, 1.6);
  }
  for (const side of sides) {
    slab(b, 463, 529, side * 22, 1.4, 58.2, 67, soot, { round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 8; i++)
      slab(b, 466 + i * 7.8, 471.4 + i * 7.8, side * 22.8, 1.2, 59.6, 65.6, i === 2 ? flame : lamp, {
        round: 0.8,
        bevel: 0.5,
        glow: 1.6,
      });
  }
  pillar(
    b,
    [
      { z: 68.2, s0: 457.2, s1: 533.6, y: 0, w: 47.6 },
      { z: 70.9, s0: 458.4, s1: 533, y: 0, w: 47.6 },
    ],
    ash,
    { cap: gun, round: 3.4 },
  );
  pillar(
    b,
    [
      { z: 70.5, s0: 468, s1: 525, y: 0, w: 30 },
      { z: 80, s0: 473, s1: 521, y: 0, w: 30 },
    ],
    lead,
    { cap: ash, round: 3 },
  );
  for (const side of sides) slab(b, 482, 514, side * 15.2, 1.4, 73, 77.6, crimson, { round: 0.5, bevel: 0.6 });
  // A gun director on the top tier, and a short sensor mast behind it.
  drum(b, 482, 0, 79.6, 5.5, 4.4, gun);
  slab(b, 479.2, 484.8, 0, 40, 82.6, 86.4, gun, { round: 1.2, bevel: 0.8 });
  for (const side of sides) slab(b, 478.8, 485.2, side * 19.4, 2.6, 82.2, 86.8, crimson, { round: 0.8, bevel: 0.6 });
  pillar(
    b,
    [
      { z: 79.6, s0: 494, s1: 508, y: 0, w: 9 },
      { z: 92, s0: 497, s1: 506, y: 0, w: 5 },
      { z: 103, s0: 499.5, s1: 504.5, y: 0, w: 3 },
    ],
    gun,
    { cap: soot },
  );
  slab(b, 500, 503.4, 0, 30, 93, 94.8, gun, { round: 0.6, bevel: 0.6 });
  slab(b, 500.4, 503.6, 0, 3, 102.6, 104, ember, { round: 0.5, glow: 1.7 });

  // The radiator stack, raked aft: louvres down both sides, a crimson cap
  // and an ember-lit grille on top.
  pillar(
    b,
    [
      { z: 37.6, s0: 558, s1: 606, y: 0, w: 28 },
      { z: 74, s0: 569.5, s1: 614.5, y: 0, w: 24 },
    ],
    lead,
    { cap: gun, round: 3 },
  );
  for (const side of sides)
    for (const z of [45, 52, 59, 66]) {
      const t = (z - 37.6) / 36.4;
      slab(b, 564 + 11.5 * t, 600 + 8.5 * t, side * (14.1 - 2 * t), 1.6, z - 1.6, z + 1.6, soot, {
        round: 0.5,
        bevel: 0.7,
      });
    }
  pillar(
    b,
    [
      { z: 70.6, s0: 566.8, s1: 615.4, y: 0, w: 27.6 },
      { z: 72.6, s0: 566.6, s1: 616.4, y: 0, w: 28.4 },
      { z: 79, s0: 568.8, s1: 618, y: 0, w: 28.4 },
    ],
    crimson,
    { cap: soot, round: 3.6 },
  );
  slab(b, 573, 614, 0, 20, 78.4, 79.9, ember, { round: 1, bevel: 0.7, glow: 1.2 });
  for (let s = 577; s < 612; s += 5.6) slab(b, s - 1, s + 1, 0, 23, 79.2, 81, gun, { round: 0.4, bevel: 0.3 });

  // A boxed launcher of four torpedo tubes on each beam, trained outboard,
  // with a crimson guard over the breeches.
  for (const side of sides) {
    drum(b, 620, side * 44, 26.4, 14, 1.4, gun);
    slab(b, 603, 637, side * 44, 24, 27.2, 34.4, lead, { round: 2, bevel: 2, cap: gun });
    for (let i = 0; i < 4; i++) {
      const s = 607.7 + i * 8.2;
      tube(b, (back, radius) => round(radius).map(([u, v]) => point(s + u, side * (61.5 - back), 34.2 + v)), 30, 3.5);
    }
    slab(b, 605, 635, side * 34.6, 5, 30, 38.6, crimson, { round: 1, bevel: 1.5 });
  }

  // The spine, braced with ribs, runs from the stack through the after house
  // to the drive block.
  sweep(b, spine, ridge, lead, { step: 40, cap: gun });
  for (const s of [640, 660, 680, 700]) slab(b, s - 1.2, s + 1.2, 0, 21, 25.8, 35.2, gun, { round: 0.8, bevel: 0.5 });
  slab(b, 646, 694, 0, 9, 32.6, 34.4, soot, { round: 0.8, bevel: 0.8 });
  slab(b, 812, 872, 0, 11, 32.8, 34.8, crimson, { round: 0.8, bevel: 0.9 });
  // The after house under the third turret, and a hatch on each quarter.
  pillar(
    b,
    [
      { z: 25.6, s0: 720, s1: 802, y: 0, w: 56 },
      { z: 38.6, s0: 724, s1: 799, y: 0, w: 54 },
      { z: 42, s0: 729, s1: 795, y: 0, w: 48 },
    ],
    lead,
    { cap: ash, round: 10 },
  );
  for (const side of sides) {
    lights(b, 736, 790, side * 27.6, 32.5, 8, 1.5);
    slab(b, 814, 866, side * 38, 30, 25.8, 28.2, crimson, { round: 1.2, bevel: 1.1 });
    slab(b, 826, 854, side * 58, 6, 26, 29.6, lead, { round: 1.2, bevel: 1.6 });
  }

  // Along each side: a rail, window rows, a crimson stripe low on the belt,
  // a boat bay under the bridge and a small turret on a pad.
  windows(b, hull, 170, 410, 5, 34, { size: 1.5, skip: 6 });
  windows(b, hull, 536, 780, 5, 34, { size: 1.5, skip: 6 });
  windows(b, hull, 536, 650, -4, 16, { size: 1.3, skip: 4 });
  for (const side of sides) {
    strip(b, 126, 404, onWall(side, 10.5, 13.5), ash);
    for (const [from, to] of [
      [300, 468],
      [530, 650],
      [690, 780],
    ])
      strip(b, from, to, onWall(side, -15, -9.5), crimson, { cap: blood });
    strip(b, 474, 526, onWall(side, -13, 9), crimson, { cap: blood });
    strip(b, 477, 523, onWall(side, -10.5, 6.5), pit, { lift: 1.6 });
    strip(b, 480, 520, onWall(side, 4.4, 5.6), flame, { lift: 2.2, glow: 1.4 });
    for (let i = 0; i < 3; i++)
      strip(b, 483 + i * 13, 491 + i * 13, onWall(side, -8.4, -4.8), i === 1 ? lamp : flame, { lift: 2.2, glow: 1.6 });
    strip(b, 655, 681, onWall(side, -9.5, 13.5), gun, { lift: 1.2, cap: soot });
    turret(b, 668, side * (beam(668) + 1.2), 2, 9, { normal: [side, 0] });
    // Armor on the flared bottom.
    strip(b, 150, 270, onFlare(side, 0.3, 0.8), gun, { lift: 0.8, cap: soot });
    strip(b, 306, 414, onFlare(side, 0.2, 0.86), crimson, { lift: 0.8, cap: blood });
    strip(b, 560, 668, onFlare(side, 0.2, 0.86), crimson, { lift: 0.8, cap: blood });
    strip(b, 700, 800, onFlare(side, 0.3, 0.8), gun, { lift: 0.8, cap: soot });
  }

  // Under the keel: two keel bars with lamps, and a turret on a pad between
  // them.
  slab(b, 120, 448, 0, 8, -54.6, -51, gun, { round: 1.2, bevel: 1.4 });
  slab(b, 502, 884, 0, 12, -54.6, -49.4, gun, { round: 1.4, bevel: 1.4 });
  for (let s = 150; s < 440; s += 32) b.box(at(s), 0, -54.9 * U, 4 * U, 2 * U, 0.7 * U, flame, 1.6);
  for (let s = 540; s < 870; s += 32) b.box(at(s), 0, -54.9 * U, 4 * U, 2 * U, 0.7 * U, flame, 1.6);
  slab(b, 452, 498, 0, 31, -54.8, -51, gun, { round: 2, bevel: 1.6 });
  turret(b, 475, 0, -54.6, 13, { normal: [0, -1] });

  // Stern quarters, the widest part of the ship, plated in crimson.
  for (const side of sides) {
    const y = side * berth;
    sweep(b, blister, bulge, lead, { step: 9, cap: gun, y });
    plate(b, blister, bulge, 808, 888, side < 0 ? [23, 24] : [7, 8], crimson, { lift: 0.2, cap: blood, y });
  }

  // The drive block: one large drive above on the centreline and two below.
  sweep(b, drive, bank, lead, { step: 9, cap: soot });
  for (const range of [
    [19, 20],
    [27, 28],
  ] as [number, number][])
    plate(b, drive, bank, 906, 984, range, crimson, { lift: 0.5, cap: blood });
  for (const range of [
    [11, 12],
    [35, 36],
  ] as [number, number][])
    plate(b, drive, bank, 938, 984, range, ash, { lift: 0.4, cap: gun });
  plate(b, drive, bank, 938, 984, [47, 0], gun, { lift: 0.4, cap: soot });
  slab(b, 910, 972, 0, 26, 45, 47.6, gun, { round: 1.2, bevel: 1.2 });
  slab(b, 916, 966, 0, 18, 46.6, 48.4, soot, { round: 0.8, bevel: 0.8 });
  for (const side of sides) {
    slab(b, 940, 980, side * 52.2, 1.4, -34, -14, crimson, { round: 0.5, bevel: 0.6 });
    slab(b, 938, 982, side * 29.2, 1.4, 22, 27, ash, { round: 0.5, bevel: 0.6 });
    nozzle(b, 1000, side * 30, -25, 32, 30, 13, ash);
    // A crimson band across the transom above each shoulder.
    slab(b, 928.6, 931.6, side * 49, 30, 9, 19, crimson, { round: 1, bevel: 0.6 });
  }
  nozzle(b, 1000, 0, 22, 44, 38, 14, ash);
  // An access panel between the two lower drives.
  slab(b, 985, 989.6, 0, 18, -38, -12, gun, { round: 1.2, bevel: 0.5 });
  slab(b, 986, 990.4, 0, 10, -34, -16, soot, { round: 0.8, bevel: 0.5 });

  // Two stabilizer fins under the stern, splayed outboard, with crimson
  // leading edges.
  for (const side of sides) {
    // A rib a share of the way from the root to the tip, between two shares
    // of its chord.
    const rib = (u: number, from = 0, to = 1, swell = 1) => {
      const fore = 824 + 60 * u,
        aft = 928 + 6 * u - (u === 1 ? 4 : 0),
        y = side * (40 + 26 * u),
        z = -30 - 62 * u;
      return {
        lead: point(fore + (aft - fore) * from, y, z),
        trail: point(fore + (aft - fore) * to, y, z),
        thick: (10 - 6 * u) * swell * U,
      };
    };
    const up: Vec3 = [0, side * 0.922, 0.387];
    blade(b, [rib(0), rib(0.5), rib(0.93), rib(1)], up, lead, crimson, 0.16);
    blade(b, [rib(0.36, 0.34, 0.8, 1.3), rib(0.8, 0.34, 0.8, 1.3)], up, gun);
    slab(b, 902, 910, side * 66, 2, -93, -91.6, ember, { round: 0.4, bevel: 0.4, glow: 1.6 });
  }

  for (const [s, z, aim] of battery) turret(b, s, 0, z, calibre, { aim });
  return b.geometry();
}
