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
  glass,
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
  type Rib,
} from './kit';

// The Jung corvette, the smallest hull with a bridge and a proper crew. The
// class and its shape are ours: an armored dart with one heavy
// turret on the foredeck, and a drive pod on a forward-swept pylon either
// side of the after body. Everything is in thousandths of the length,
// measured from the point of the bow.

const point = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];

// Station, half beam, deck and keel of the hull: a straight wedge up to the
// gun deck, a parallel body and a stern drawn in round the centre drive.
const hull = [
  [0, 1.6, -3, -11],
  [60, 14.5, 11.3, -29],
  [130, 29.5, 27.9, -50],
  [200, 44.5, 44.6, -71],
  [213, 47.3, 52, -74.9],
  [250, 55.2, 52, -86],
  [270, 59.5, 52, -86],
  [340, 66.5, 52, -86],
  [430, 70, 52, -86],
  [438, 70, 52, -86],
  [450, 70, 64, -86],
  [700, 70, 64, -86],
  [800, 70, 64, -82],
  [880, 63, 63, -66],
  [955, 47, 60, -38],
];
// Flat keel, deep chine, upright wall, chamfered deck edge and flat deck.
const dart = ([, half, top, bottom]: number[]) => {
  const h = top - bottom;
  return fillet(
    mirror([
      [half * 0.48, bottom],
      [half, bottom + h * 0.36],
      [half, top - Math.min(12, h * 0.2)],
      [half - Math.min(10, half * 0.3), top],
    ]),
    2.4,
    3,
  );
};
// Ring points of each flat of an eight-cornered section.
const chine = (starboard: boolean): [number, number] => (starboard ? [27, 28] : [3, 4]);
const wall = (starboard: boolean): [number, number] => (starboard ? [23, 24] : [7, 8]);
const chamfer = (starboard: boolean): [number, number] => (starboard ? [19, 20] : [11, 12]);
const crown: [number, number] = [15, 16];
const sole: [number, number] = [31, 0];
const keel = (s: number) => ease(hull, s)[3];

// The bridge house: station, half width and roof. Its face is raked back
// from the deck step to the roof.
const bridge = [
  [450, 31, 66],
  [456, 33, 70],
  [486, 36, 100],
  [492, 36, 102],
  [562, 36, 102],
  [576, 35, 97],
  [586, 33, 86],
];
const house = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 62],
      [half, Math.max(63, top - 9)],
      [half - 9, top],
    ]),
    2,
    3,
  );

// One drive pod about its own centreline: station, half width and half
// height. Both pods hang below the pylon roots.
const reach = 150,
  drop = -12;
const pod = [
  [522, 21, 24],
  [532, 24, 27],
  [550, 25, 28],
  [905, 25, 28],
  [950, 24, 27],
  [976, 22.5, 25],
];
const cell =
  (grow = 0) =>
  ([, hw, hh]: number[]) =>
    fillet(
      mirror([
        [(hw + grow) * 0.6, -hh - grow],
        [hw + grow, -(hh + grow) * 0.56],
        [hw + grow, (hh + grow) * 0.56],
        [(hw + grow) * 0.6, hh + grow],
      ]),
      2.2,
      3,
    );
// The outboard wall of a pod, whichever side it hangs on.
const outboard = (side: number): [number, number] => (side > 0 ? [7, 8] : [23, 24]);

// The housing of the fixed cannon on a pod nose: station, half width, top.
const breech = [
  [544, 9, 12.5],
  [556, 9.5, 13.5],
  [612, 9.5, 13.5],
  [650, 8, 9],
  [678, 6, 2.5],
];
const hump = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, -3],
      [half, top - 3.5],
      [half - 3.5, top],
    ]),
    1.2,
    2,
  );
const bore = { s: 462, z: drop + 34.5 };

// The main turret on its barbette, with the two pod cannon: four muzzles
// that bear on the bow, in model units.
const main = { s: 300, z: 55.6, size: 32 };
export const corvetteMuzzles: Vec3[] = [
  ...muzzles(main.s, 0, main.z, main.size),
  ...sides.map((side) => point(bore.s, side * reach, bore.z)),
];

// The lens section of the kit's blade, for plates laid on a fin or a pylon.
const lens = [
  [0, 0],
  [0.06, 0.55],
  [0.2, 0.92],
  [0.42, 1],
  [0.7, 0.72],
  [0.9, 0.34],
  [1, 0],
];
const between = (a: Rib, c: Rib, t: number): Rib => ({
  lead: a.lead.map((v, i) => v + (c.lead[i] - v) * t) as Vec3,
  trail: a.trail.map((v, i) => v + (c.trail[i] - v) * t) as Vec3,
  thick: a.thick + (c.thick - a.thick) * t,
});
// A raised plate on both faces of a blade, from rib to rib between two of
// the chords the lens is drawn through.
function facing(b: HullBuilder, ribs: Rib[], up: Vec3, from: number, to: number, paint: number, lift = 0.24) {
  const chord = lens.filter(([c]) => c >= from && c <= to);
  for (const face of sides) {
    const run = face > 0 ? chord : [...chord].reverse();
    const rows = [0, lift].map((rise) =>
      ribs.map(({ lead: fore, trail, thick }) =>
        run.map(
          ([c, t]) => fore.map((v, i) => v + (trail[i] - v) * c + up[i] * face * (t * thick * 0.5 + rise)) as Vec3,
        ),
      ),
    );
    const [foot, top] = rows;
    b.patch(top, paint);
    for (const k of [0, ribs.length - 1]) b.patch([top[k], foot[k]], paint);
    for (const e of [0, run.length - 1]) b.patch([top.map((r) => r[e]), foot.map((r) => r[e])], paint);
  }
}

// A raised plate that follows the crown of a swept hull, w wide about y.
function cover(
  b: HullBuilder,
  knots: number[][],
  s0: number,
  s1: number,
  y: number,
  w: number,
  paint: number,
  o: { lift?: number; rim?: number; glow?: number } = {},
) {
  const rows = stops(knots, 5, s0, s1).map((s) => {
    const z = ease(knots, s)[2];
    return [y - w / 2, y + w / 2].map((v) => [point(s, v, z - 0.5), point(s, v, z + (o.lift ?? 0.8))]);
  });
  b.patch(
    rows.map((r) => r.map((p) => p[1])),
    paint,
    o.glow,
  );
  const rim = o.rim ?? paint;
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p[1]), row.map((p) => p[0])], rim);
  for (const e of [0, 1]) b.patch([rows.map((r) => r[e][1]), rows.map((r) => r[e][0])], rim);
}

// A round barrel along the keel line, through stations and radii.
function tube(b: HullBuilder, y: number, z: number, profile: number[][], paint: number, cap = pit) {
  b.skin(
    profile.map(([s, r]) =>
      Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 9;
        return point(s, y + r * Math.cos(a), z + r * Math.sin(a));
      }),
    ),
    paint,
    cap,
  );
}

// A fairing on an upright wall at y0, swelling to one side: each knot is a
// station, the swell and the half height.
function fairing(b: HullBuilder, knots: number[][], y0: number, z: number, out: number, paint: number) {
  sweep(
    b,
    knots,
    ([, swell, hh]) =>
      fillet(
        [
          [y0 - out * 3, z - hh],
          [y0 + out * swell, z - hh * 0.6],
          [y0 + out * swell, z + hh * 0.6],
          [y0 - out * 3, z + hh],
        ],
        1.6,
        2,
      ),
    paint,
    { step: 12 },
  );
}

export function corvetteGeometry() {
  const b = new HullBuilder();

  sweep(b, hull, dart, lead, { step: 9, cap: gun });
  for (const starboard of [false, true]) {
    // Crimson on the flanks of the bow wedge and along both deck edges.
    for (const [from, to] of [
      [12, 98],
      [106, 196],
    ])
      plate(b, hull, dart, from, to, wall(starboard), crimson, { lift: 0.4, cap: blood });
    for (const [from, to] of [
      [222, 300],
      [308, 432],
      [456, 560],
      [568, 668],
      [676, 792],
      [800, 944],
    ])
      plate(b, hull, dart, from, to, chamfer(starboard), crimson, { lift: 0.4, cap: blood });
    // Armor on the chine, in three lengths.
    for (const [from, to] of [
      [232, 330],
      [340, 452],
      [462, 660],
    ])
      plate(b, hull, dart, from, to, chine(starboard), gun, { lift: 0.4, cap: soot });
    plate(b, hull, dart, 30, 192, chine(starboard), gun, { lift: 0.35, cap: soot });
  }
  // The wedge deck: an armor plate with an anchor hatch and a sensor slot.
  cover(b, hull, 34, 190, 0, 0.56 * 2 * 29.5, ash, { lift: 0.6, rim: gun });
  cover(b, hull, 150, 184, 0, 22, crimson, { lift: 1.5, rim: blood });
  cover(b, hull, 108, 136, 0, 12, soot, { lift: 1.4 });

  // The chin sensor: a faceted blister under the bow, glazed on its lower
  // faces. Each row is a station, a half width and a depth below the keel.
  const gem = [
    [84, 0.01, 0.2],
    [100, 11, 8.5],
    [126, 14, 13.5],
    [152, 13, 12.5],
    [172, 6, 4],
    [182, 0.01, 0.2],
  ].map(([s, hw, depth]) =>
    mirror([
      [hw * 0.45, keel(s) - depth],
      [hw, keel(s) - depth * 0.45],
      [hw * 0.92, keel(s) + 5],
    ]).map(([y, z]) => point(s, y, z)),
  );
  for (let j = 1; j < gem.length; j++)
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      b.quad(gem[j - 1][i], gem[j - 1][n], gem[j][n], gem[j][i], i === 0 || i === 4 ? glass : i === 5 ? soot : gun);
    }
  slab(b, 118, 134, 0, 5, keel(126) - 14.4, keel(126) - 13, ember, { round: 0.5, bevel: 0.6, glow: 1.6 });

  // The gun deck: a breakwater, the barbette of the main turret and the
  // ammunition trunk between it and the bridge.
  slab(b, 212, 218, 0, 70, 50, 55.5, gun, { round: 1.2, bevel: 1.2 });
  pillar(
    b,
    [
      { z: 51, s0: 256, s1: 344, y: 0, w: 88 },
      { z: 54.4, s0: 258, s1: 342, y: 0, w: 84 },
      { z: main.z, s0: 261, s1: 339, y: 0, w: 78 },
    ],
    ash,
    { round: 24 },
  );
  turret(b, main.s, 0, main.z, main.size);
  slab(b, 352, 432, 0, 40, 50, 57.4, ash, { round: 1.6, bevel: 5 });
  slab(b, 362, 392, 0, 26, 56.6, 58.8, crimson, { round: 1.2, bevel: 2 });
  slab(b, 400, 424, 0, 22, 56.6, 58.4, soot, { round: 1, bevel: 2 });
  for (const side of sides) {
    slab(b, 366, 420, side * 41, 16, 51, 53.4, gun, { round: 0.8, bevel: 2 });
    slab(b, 372, 388, side * 41, 10, 52.8, 54.4, soot, { round: 0.6, bevel: 1 });
  }
  windows(b, hull, 240, 430, 28, 16, { size: 2.4 });
  windows(b, hull, 462, 556, 36, 8, { size: 2.6, skip: 4 });

  // The bridge: a raked face glazed from shoulder to shoulder, a window band
  // down each side under a heavy brow, and a short mast.
  sweep(b, bridge, house, lead, { step: 8, cap: gun });
  cover(b, bridge, 466, 480, 0, 50, soot, { lift: 0.9 });
  for (let i = -2; i <= 2; i++) cover(b, bridge, 467.6, 478.4, i * 9.7, 8, lamp, { lift: 1.7, glow: 1.5, rim: soot });
  for (const side of sides) {
    slab(b, 490, 578, side * 36.1, 1.4, 79.5, 91, soot, { round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 6; i++)
      slab(b, 494 + i * 14, 504 + i * 14, side * 36.6, 1.2, 82, 88.5, i === 4 ? flame : lamp, {
        round: 0.8,
        bevel: 0.5,
        glow: 1.5,
      });
    slab(b, 488, 580, side * 36.4, 3, 91, 94, ash, { round: 0.8, bevel: 1.2 });
    slab(b, 494, 574, side * 36.2, 1.4, 66, 76, crimson, { round: 0.6, bevel: 0.6 });
  }
  slab(b, 484, 492, 0, 58, 99.5, 103.6, ash, { round: 1, bevel: 1.5 });
  slab(b, 498, 530, 0, 36, 101, 104.4, crimson, { round: 1, bevel: 2 });
  slab(b, 585, 587.4, 0, 16, 64, 80, soot, { round: 1, bevel: 0.6 });
  pillar(
    b,
    [
      { z: 101, s0: 538, s1: 562, y: 0, w: 10 },
      { z: 116, s0: 546, s1: 560, y: 0, w: 6 },
      { z: 130, s0: 551, s1: 557, y: 0, w: 3.4 },
    ],
    gun,
    { cap: soot },
  );
  slab(b, 550, 555, 0, 32, 118.6, 120.6, gun, { round: 0.6, bevel: 1 });
  slab(b, 551.5, 556.5, 0, 2.6, 130, 131.6, ember, { round: 0.5, bevel: 0.4, glow: 1.8 });

  // The after deck: a turret facing aft on its ring, and the vent trunk
  // ahead of the fin.
  pillar(
    b,
    [
      { z: 63, s0: 611, s1: 665, y: 0, w: 54 },
      { z: 66.6, s0: 614, s1: 662, y: 0, w: 48 },
    ],
    ash,
    { round: 15 },
  );
  turret(b, 638, 0, 66.6, 19, { aim: -1 });
  slab(b, 692, 786, 0, 46, 62, 70.5, ash, { round: 2, bevel: 6 });
  for (let i = 0; i < 6; i++)
    slab(b, 701 + i * 13.5, 709 + i * 13.5, 0, 34, 69.6, 71.8, soot, { round: 0.6, bevel: 1 });

  // The dorsal fin, swept back over the centre drive.
  const root: Rib = { lead: point(790, 0, 58), trail: point(952, 0, 57), thick: 13 * U },
    tip: Rib = { lead: point(916, 0, 190), trail: point(978, 0, 190), thick: 5 * U };
  const fin = [
    root,
    between(root, tip, 0.2),
    between(root, tip, 0.72),
    tip,
    { lead: point(928, 0, 198), trail: point(968, 0, 198), thick: 3 * U },
  ];
  blade(b, fin, [0, 1, 0], lead, crimson, 0.16);
  facing(b, fin.slice(1, 3), [0, 1, 0], 0.42, 0.9, ash);
  slab(b, 804, 946, 0, 20, 58, 67, lead, { round: 3, bevel: 7 });
  slab(b, 938, 958, 0, 2.4, 197.4, 199, ember, { round: 0.5, bevel: 0.5, glow: 1.8 });

  // The keel: a twin turret on its ring and two armor plates.
  pillar(
    b,
    [
      { z: -85, s0: 374, s1: 426, y: 0, w: 52 },
      { z: -88.6, s0: 377, s1: 423, y: 0, w: 46 },
    ],
    gun,
    { round: 14 },
  );
  turret(b, 400, 0, -88.6, 19, { normal: [0, -1] });
  slab(b, 262, 362, 0, 40, -87.6, -85, gun, { round: 0.8, bevel: 4 });
  slab(b, 470, 640, 0, 46, -87.8, -85, gun, { round: 0.8, bevel: 4 });
  slab(b, 500, 610, 0, 22, -88.8, -86, soot, { round: 0.6, bevel: 3 });
  plate(b, hull, dart, 812, 936, sole, gun, { lift: 0.4, cap: soot });

  for (const side of sides) {
    // The boat bay, low on the flank ahead of the pylon.
    slab(b, 560, 656, side * 70, 2.4, -34, 3, gun, { round: 1.2, bevel: 0.8 });
    slab(b, 566, 650, side * 70.6, 1.8, -29, -2, pit, { round: 1, bevel: 0.7 });
    slab(b, 570, 646, side * 71.2, 1, -27.8, -26.4, flame, { round: 0.3, bevel: 0.3, glow: 1.4 });
    for (let i = 0; i < 3; i++)
      slab(b, 580 + i * 26, 588 + i * 26, side * 71.2, 1, -8.6, -5.6, lamp, { round: 0.5, bevel: 0.3, glow: 1.6 });

    // A forward-swept pylon from the after body out to the pod.
    const inner: Rib = { lead: point(672, side * 62, 9), trail: point(884, side * 62, 9), thick: 32 * U },
      outer: Rib = { lead: point(592, side * 131, drop), trail: point(776, side * 131, drop), thick: 25 * U };
    const pylon = [inner, between(inner, outer, 0.24), between(inner, outer, 0.8), outer];
    blade(b, pylon, [0, 0, 1], lead, crimson, 0.15);
    facing(b, pylon.slice(1, 3), [0, 0, 1], 0.42, 0.9, ash);
    fairing(
      b,
      [
        [656, 0.4, 7],
        [684, 5, 21],
        [872, 5, 21],
        [898, 0.4, 7],
      ],
      side * 70,
      7,
      side,
      lead,
    );
    fairing(
      b,
      [
        [578, 0.4, 6],
        [602, 4, 17],
        [766, 4, 17],
        [790, 0.4, 6],
      ],
      side * (reach - 25),
      drop + 1.5,
      -side,
      lead,
    );

    // The pod: an intake behind a grille, a crimson cap and one large drive.
    const y = side * reach,
      o = { y, z: drop, step: 10 };
    sweep(b, pod, cell(), lead, { ...o, cap: gun });
    sweep(b, pod, cell(0.9), crimson, { ...o, cap: blood, from: 527, to: 574 });
    for (const [from, to] of [
      [684, 694],
      [912, 922],
    ])
      sweep(b, pod, cell(0.8), gun, { ...o, cap: soot, from, to });
    const lip = (s: number, inset: number) => ring(s, cell(-inset)([s, 21.6, 24.6]), y, drop);
    b.skin([lip(525, 0), lip(520, 0.8), lip(520, 4.4), lip(537, 6)], ash, pit);
    for (const z of [-13.5, -4.5, 4.5, 13.5])
      slab(b, 521.2, 526, y, Math.abs(z) > 10 ? 29 : 33, drop + z - 1.2, drop + z + 1.2, gun, {
        round: 0.5,
        bevel: 0.6,
      });
    slab(b, 521.6, 527, y, 2.6, drop - 19.5, drop + 19.5, gun, { round: 0.5, bevel: 0.6 });

    // The fixed cannon on the pod nose.
    sweep(b, breech, hump, gun, { y, z: drop + 28, step: 10, cap: soot });
    tube(
      b,
      y,
      bore.z,
      [
        [550, 5.4],
        [514, 5.4],
        [510, 3.8],
        [474, 3.8],
        [472, 5],
        [bore.s, 5],
      ],
      gun,
    );

    // Vents and lamps on the outboard wall, and cooling ribs on the roof.
    plate(b, pod, cell(), 800, 886, outboard(side), soot, { y, z: drop, lift: 0.3 });
    for (let i = 0; i < 6; i++)
      slab(b, 806 + i * 13, 814 + i * 13, side * (reach + 25.6), 1.6, drop - 11, drop + 11, ash, {
        round: 0.4,
        bevel: 0.5,
      });
    lights(b, 596, 772, side * (reach + 25), drop + 9, 12, 2.2);
    plate(b, pod, cell(), 706, 894, crown, ash, { y, z: drop, lift: 0.35, cap: gun });
    for (let i = 0; i < 7; i++)
      slab(b, 720 + i * 24, 727 + i * 24, y, 24, drop + 28.4, drop + 30.6, gun, { round: 0.5, bevel: 0.8 });
    nozzle(b, 1000, y, drop, 44, 46, 26, ash);

    // A small fin under the pod.
    const hip: Rib = { lead: point(822, y, drop - 24), trail: point(942, y, drop - 24), thick: 9 * U },
      toe: Rib = { lead: point(884, y, drop - 68), trail: point(950, y, drop - 68), thick: 4 * U };
    blade(b, [hip, toe], [0, 1, 0], lead, crimson, 0.18);
  }

  // The transom: the centre drive in a dark frame, over a lamp row.
  slab(b, 953, 957.4, 0, 62, -12, 40, soot, { round: 3, bevel: 0.8 });
  nozzle(b, 986, 0, 13, 32, 36, 32, ash);
  for (const side of sides)
    for (let i = 0; i < 2; i++)
      slab(b, 954, 958.2, side * (8 + i * 12), 6, -8, -5.6, i ? flame : lamp, { round: 0.4, bevel: 0.3, glow: 1.5 });

  return b.geometry();
}
