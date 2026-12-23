import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  at,
  U,
  sides,
  pale,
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
} from './kit';

// The Jung frigate, the escort and picket of the fleet. The books name its
// fittings and draw it nowhere, so the shape is ours: two armored bow booms
// with a rail gun in each, a compact stepped body, and the humped drive block
// and canted fins of the battleship and the fighter. Everything is in
// thousandths of the length, measured from the rail gun muzzles.

// One bow boom about its own centreline: station, half width, deck and bottom.
const reach = 51;
const boom = [
  [9, 22, 23, -2],
  [17, 24.5, 25, -3],
  [28, 26, 26.5, -7],
  [62, 27, 29.5, -33],
  [94, 27, 30.5, -37],
  [250, 27, 32.5, -38],
  [296, 27, 33.5, -39],
  [334, 27, 33.5, -39],
];
// Chamfered deck edges on both sides, upright walls and a drawn-in keel.
const spar = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.64, bottom],
      [half, Math.max(bottom + 2.5, Math.min(-10, bottom + 15))],
      [half, top - 7],
      [half - 6.5, top],
    ]),
    2,
    3,
  );
const crest = (s: number) => ease(boom, s)[2];
// The rail gun housing along the top of each boom: station, half width, top.
const rail = [
  [30, 4.5, crest(30) + 0.6],
  [44, 8.5, crest(44) + 3.8],
  [94, 8.5, crest(94) + 3.8],
  [250, 8.5, crest(250) + 3.8],
  [284, 8.5, crest(284) + 3.8],
  [296, 6, crest(296) + 1],
];
const casing = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, top - 6],
      [half, top - 1.4],
      [half - 1.8, top],
    ]),
    0.8,
    2,
  );
// Height of the bore between the two rails at the boom tip.
const bore = 10;

// Station, half beam, deck and bottom of the body. The decks are flat and
// step up twice toward the stern.
const body = [
  [308, 86, 40, -52],
  [324, 88, 47, -54],
  [416, 93, 47, -56],
  [438, 94, 47, -74],
  [474, 96, 47, -77],
  [482, 97, 63, -77],
  [640, 105, 63, -77],
  [648, 106, 80, -77],
  [760, 108, 80, -76],
  [860, 108, 80, -60],
  [930, 104, 80, -36],
];
const box = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.68, bottom],
      [half, bottom + Math.min(30, (top - bottom) * 0.32)],
      [half, top - 12],
      [half - 11, top],
    ]),
    2.6,
    3,
  );
const beam = (s: number) => ease(body, s)[1];
const floor = (s: number) => ease(body, s)[3];
// Ring points of the faces of an eight-cornered section, between its rounded
// corners: the deck chamfer, the upright wall and the chine below it.
const chamfer = (starboard: boolean): [number, number] => (starboard ? [19, 20] : [11, 12]);
const wall = (starboard: boolean): [number, number] => (starboard ? [23, 24] : [7, 8]);
const chine = (starboard: boolean): [number, number] => (starboard ? [27, 28] : [3, 4]);

// The bridge house on the fore deck: station, half width and roof. Its
// forward end overhangs the bridge face between the booms.
const bridge = [
  [292, 22, 46],
  [300, 25, 52],
  [330, 28, 56],
  [470, 30, 58],
  [480, 30, 58],
];
const cabin = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 30],
      [half, top - 6],
      [half - 6, top],
    ]),
    2,
    3,
  );

// An armored shoulder on each stern quarter, about its own centreline.
const berth = 106;
const shoulder = [
  [752, 3, 44, 2],
  [776, 11, 62, -20],
  [800, 12, 66, -26],
  [890, 12, 66, -24],
  [912, 9, 60, -14],
  [920, 6, 54, -6],
];
const blister = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.4, bottom],
      [half, bottom + 9],
      [half, top - 9],
      [half * 0.4, top],
    ]),
    2.4,
    3,
  );

// The drive block rides on the after deck and overhangs the transom: an
// engine pod on each side, about its own centreline, and a lower saddle
// between them that leaves the approach to the bay clear.
const engine = 64;
const pod = [
  [876, 32, 96, 58],
  [890, 34, 128, 54],
  [960, 34, 128, 54],
  [988, 33, 124, 56],
];
const cowl = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half - 4, bottom],
      [half, bottom + 6],
      [half, top - 12],
      [half - 10, top],
    ]),
    3,
    3,
  );
const saddle = [
  [874, 36, 92, 60],
  [888, 36, 112, 57],
  [946, 36, 112, 57],
  [957, 36, 103, 62],
];
const yoke = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half, bottom],
      [half, top],
    ]),
    2,
    2,
  );

// The landing bay in the transom: half width, deck and overhead.
const bay = { half: 50, deck: -8, roof: 28, back: 876 };
const transom = 930;
const door = (s: number, grow = 0) =>
  ring(
    s,
    fillet(
      mirror([
        [bay.half - 5 + grow, bay.deck - grow],
        [bay.half + grow, bay.deck + 5 - grow],
        [bay.half + grow, bay.roof - 5 + grow],
        [bay.half - 5 + grow, bay.roof + grow],
      ]),
      1.2,
      3,
    ),
  );

const point = (s: number, y: number, z: number): Vec3 => [at(s), y * U, z * U];
const loop = (r: Vec3[]) => [...r, r[0]];
// A flat face closing a ring.
function face(b: HullBuilder, r: Vec3[], paint: number) {
  for (let i = 1; i < r.length - 1; i += 2) b.quad(r[0], r[i], r[i + 1], r[(i + 2) % r.length], paint);
}
// A raised strip between two heights on the upright wall of a swept hull. It
// follows the beam, so it lies flush along its whole length.
function band(
  b: HullBuilder,
  knots: number[][],
  from: number,
  to: number,
  z0: number,
  z1: number,
  side: number,
  paint: number,
  o: { y?: number; lift?: number; cap?: number; glow?: number } = {},
) {
  const lift = o.lift ?? 1.2;
  const rows = stops(knots, 10, from, to).map((s) => {
    const y = (o.y ?? 0) + side * ease(knots, s)[1];
    return [z0, z1].map((z) => ({
      foot: point(s, y, z),
      top: point(s, y + side * lift, z),
    }));
  });
  b.patch(
    rows.map((r) => r.map((p) => p.top)),
    paint,
    o.glow,
  );
  const rim = o.cap ?? paint;
  for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], rim);
  for (const edge of [0, 1]) b.patch([rows.map((r) => r[edge].top), rows.map((r) => r[edge].foot)], rim);
}
// A square lid with a bevelled rim, lying on a deck.
function lid(b: HullBuilder, s: number, y: number, z: number, w: number, paint: number) {
  const square = (inset: number, lift: number): Vec3[] => [
    point(s - w / 2 + inset, y - w / 2 + inset, z + lift),
    point(s + w / 2 - inset, y - w / 2 + inset, z + lift),
    point(s + w / 2 - inset, y + w / 2 - inset, z + lift),
    point(s - w / 2 + inset, y + w / 2 - inset, z + lift),
  ];
  b.skin([square(0, 0), square(0, 1.2), square(0.9, 1.7)], paint);
}

// Two pairs of dorsal turrets: station, offset from the keel line and deck.
const dorsal = [
  [392, 58, 48.6],
  [706, 58, 81.6],
];
const size = 19;
// The rail gun in each boom and the forward dorsal pair bear on the bow: six
// muzzles, in model units.
export const frigateMuzzles: Vec3[] = [
  ...sides.map((side) => point(0, side * reach, bore)),
  ...sides.flatMap((side) => muzzles(dorsal[0][0], side * dorsal[0][1], dorsal[0][2], size)),
];

export function frigateGeometry() {
  const b = new HullBuilder();

  // The two bow booms, with the slot open between them.
  for (const side of sides) {
    const y = side * reach;
    sweep(b, boom, spar, lead, { step: 14, cap: gun, y });
    // Crimson along both deck edges of each boom, broken at the deck joints.
    for (const starboard of [false, true]) {
      for (const [from, to] of [
        [30, 96],
        [104, 156],
        [164, 216],
        [224, 290],
      ])
        plate(b, boom, spar, from, to, chamfer(starboard), crimson, {
          lift: 0.5,
          cap: blood,
          y,
        });
      // Chin plates under the chisel tip.
      plate(b, boom, spar, 25, 62, chine(starboard), crimson, {
        lift: 0.45,
        cap: blood,
        y,
      });
    }
    for (const s of [100, 160, 220])
      slab(b, s - 0.8, s + 0.8, y, 40, crest(s) - 0.6, crest(s) + 0.8, gun, {
        round: 0.3,
        bevel: 0.2,
      });

    // The rail gun: its housing along the deck, braced with ribs, and two
    // rails standing out of a recessed panel in the tip.
    sweep(b, rail, casing, gun, { step: 16, cap: soot, y });
    for (let s = 64; s < 280; s += 24)
      slab(b, s - 1.3, s + 1.3, y, 21, crest(s) - 0.5, crest(s) + 4.9, soot, {
        round: 0.6,
        bevel: 0.4,
      });
    slab(b, 7.6, 10.4, y, 37, 0.6, 20.4, soot, { round: 2, bevel: 0.4 });
    for (const jaw of sides)
      slab(b, 0, 24, y + jaw * 5.4, 5.2, bore - 8, bore + 8, gun, {
        round: 1,
        bevel: 1,
      });
    slab(b, 3, 22, y, 7, bore - 6.6, bore + 6.6, pit, {
      round: 0.6,
      bevel: 0.4,
    });
    for (const end of sides)
      slab(b, 4, 22, y, 13, bore + end * 8.2 - 1.6, bore + end * 8.2 + 1.6, soot, { round: 0.6, bevel: 0.6 });

    // A stripe and a rail on each wall, lamps on the outer one.
    for (const out of sides) {
      band(b, boom, 72, 278, -16, -9, out, crimson, { y, lift: 1, cap: blood });
      band(b, boom, 112, 238, 11, 14.5, out, ash, { y, lift: 1 });
    }
    lights(b, 76, 272, y + side * 27, 19.5, 26, 1.3);
    // The collar where the boom enters the body.
    slab(b, 297, 312, y, 61, -43, 37.4, gun, { round: 6, bevel: 3 });
  }

  // The body, open at the stern for the landing bay.
  const hull = stops(body, 12).map((s) => ring(s, box(ease(body, s))));
  b.patch(hull.map(loop), lead);
  face(b, hull[0], gun);
  for (const starboard of [false, true]) {
    for (const [from, to] of [
      [328, 398],
      [406, 470],
      [486, 558],
      [566, 636],
      [652, 746],
      [754, 868],
    ])
      plate(b, body, box, from, to, chamfer(starboard), crimson, {
        lift: 0.5,
        cap: blood,
      });
    // Crimson on the chines under the missile deck and under the quarters.
    plate(b, body, box, 492, 632, chine(starboard), crimson, {
      lift: 0.45,
      cap: blood,
      step: 14,
    });
    plate(b, body, box, 800, 912, chine(starboard), crimson, {
      lift: 0.45,
      cap: blood,
      step: 14,
    });
  }

  // The bridge face at the head of the slot, under the brow of the house.
  slab(b, 305.6, 309, 0, 47, -30, 29, soot, { round: 2, bevel: 0.5 });
  slab(b, 304.6, 307, 0, 44, 6.5, 20.5, gun, { round: 1.6, bevel: 0.5 });
  slab(b, 304.2, 306.4, 0, 41, 9, 18, pit, { round: 1, bevel: 0.3 });
  for (let i = 0; i < 6; i++)
    slab(b, 303.6, 305.6, (i - 2.5) * 6.6, 5, 10.4, 16.6, i === 1 || i === 4 ? flame : lamp, {
      round: 0.8,
      bevel: 0.3,
      glow: 1.6,
    });
  slab(b, 304.6, 307, 0, 40, -4, 2, crimson, { round: 1, bevel: 0.5 });
  slab(b, 304.8, 307, 0, 36, -24, -10, gun, { round: 1.4, bevel: 0.5 });
  slab(b, 296, 312, 0, 47, -45, -30, lead, { round: 3, bevel: 5 });

  // The bridge house, with a window row down each side and a mast.
  sweep(b, bridge, cabin, ash, { step: 14, cap: gun });
  windows(b, bridge, 338, 464, 51, 12, { size: 2.2, skip: 4 });
  slab(b, 350, 420, 0, 24, 55, 59.4, crimson, { round: 1, bevel: 2 });
  pillar(
    b,
    [
      { z: 56, s0: 432, s1: 468, y: 0, w: 26 },
      { z: 66, s0: 438, s1: 464, y: 0, w: 18 },
      { z: 73, s0: 444, s1: 458, y: 0, w: 11 },
    ],
    lead,
    { cap: soot },
  );
  slab(b, 447, 455, 0, 5, 72.4, 73.8, ember, { round: 0.5, glow: 1.6 });

  // Fore deck: a hatch abaft each forward turret, and the troop doors low on
  // the flanks.
  slab(b, 421.2, 422.8, 0, 2 * beam(422) - 26, 46.4, 47.8, gun, {
    round: 0.3,
    bevel: 0.2,
  });
  for (const side of sides) {
    slab(b, 428, 466, side * 58, 34, 45.6, 48.8, crimson, {
      round: 1.2,
      bevel: 1.4,
    });
    slab(b, 330, 344, side * 66, 20, 45, 49.4, gun, { round: 1.2, bevel: 2 });
    band(b, body, 332, 470, 20, 28, side, crimson, { cap: blood });
    band(b, body, 346, 396, -18, 8, side, crimson, { lift: 1, cap: blood });
    band(b, body, 349, 393, -15, 5, side, pit, { lift: 1.6 });
    band(b, body, 352, 390, 1.4, 2.8, side, flame, { lift: 2.2, glow: 1.4 });
    for (let i = 0; i < 3; i++)
      band(b, body, 355 + i * 12, 362 + i * 12, -12, -8, side, i === 1 ? lamp : flame, { lift: 2.2, glow: 1.6 });
  }

  // The missile deck: two fields of launch cells either side of a spine, on
  // a raised deck.
  sweep(
    b,
    [
      [486, 82, 64.6],
      [492, 85, 65.2],
      [632, 91, 65.2],
      [638, 88, 64.6],
    ],
    ([, half, top]) =>
      fillet(
        mirror([
          [half, top - 5],
          [half, top - 1.2],
          [half - 2.6, top],
        ]),
        1,
        2,
      ),
    ash,
    { step: 30, cap: gun },
  );
  for (const side of sides) {
    slab(b, 497, 603, side * 50, 54, 62, 66.6, gun, { round: 1.6, bevel: 2 });
    slab(b, 500, 600, side * 50, 49.6, 63, 67.4, soot, { round: 1, bevel: 1 });
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 5; j++)
        lid(b, 507.7 + i * 9.4, side * (50 + (j - 2) * 9.4), 67.2, 7.6, (i * 3 + j * 2) % 11 === 0 ? crimson : pale);
    // A stripe above the flank turret and a window row under the deck edge.
    band(b, body, 488, 636, 22, 30, side, crimson, { cap: blood });
    band(b, body, 522, 574, -24, 20, side, gun, { lift: 2.4, cap: soot });
    band(b, body, 486, 744, -45.5, -42, side, ash, { lift: 1 });
    turret(b, 548, side * (beam(548) + 2), -2, 18, { normal: [side, 0] });
  }
  slab(b, 500, 600, 0, 14, 62, 68, lead, { round: 1.2, bevel: 2.4 });
  slab(b, 520, 580, 0, 8, 65, 69, soot, { round: 0.8, bevel: 1.4 });
  slab(b, 608, 630, 0, 60, 62, 67.2, crimson, { round: 1.2, bevel: 2 });
  windows(b, body, 496, 632, 39, 18, { size: 1.8, skip: 6 });
  windows(b, body, 446, 636, -34, 26, { size: 1.3, skip: 5 });

  // The after deck: hatches, and a stepped vent house ahead of the drives.
  for (const side of sides) {
    for (const s of [760, 812])
      slab(b, s, s + 44, side * 62, 30, 78.6, 81.8, crimson, {
        round: 1.2,
        bevel: 1.4,
      });
    slab(b, 836, 868, side * 36, 12, 79, 84, gun, { round: 1.4, bevel: 2 });
    band(b, body, 656, 746, 6, 52, side, crimson, { cap: blood });
  }
  for (const s of [754, 808])
    slab(b, s - 0.8, s + 0.8, 0, 2 * beam(s) - 26, 79.4, 80.8, gun, {
      round: 0.3,
      bevel: 0.2,
    });
  pillar(
    b,
    [
      { z: 79, s0: 748, s1: 882, y: 0, w: 52 },
      { z: 88, s0: 756, s1: 882, y: 0, w: 42 },
      { z: 95, s0: 768, s1: 882, y: 0, w: 30 },
    ],
    ash,
    { cap: gun },
  );
  slab(b, 780, 860, 0, 16, 94, 96.4, soot, { round: 0.8, bevel: 1 });
  windows(b, body, 660, 744, -20, 12, { size: 1.3, skip: 4 });

  // Stern shoulders, the widest part of the ship, plated in crimson.
  for (const side of sides) {
    const y = side * berth,
      starboard = side < 0;
    sweep(b, shoulder, blister, lead, { step: 12, cap: gun, y });
    plate(b, shoulder, blister, 786, 906, wall(starboard), crimson, {
      lift: 0.5,
      cap: blood,
      y,
    });
    plate(b, shoulder, blister, 786, 906, chamfer(starboard), crimson, {
      lift: 0.5,
      cap: blood,
      y,
    });
    lights(b, 806, 886, side * (berth + 13.3), 20, 12, 1.4);
  }

  // The drive block: two pods with a pair of nozzles each, crimson on top,
  // and the saddle between them with a radiator in its after face.
  for (const side of sides) {
    const y = side * engine;
    sweep(b, pod, cowl, lead, { step: 9, cap: gun, y });
    plate(b, pod, cowl, 896, 984, [15, 16], crimson, {
      lift: 0.5,
      cap: blood,
      y,
    });
    for (const starboard of [false, true])
      plate(b, pod, cowl, 896, 984, chamfer(starboard), crimson, {
        lift: 0.5,
        cap: blood,
        y,
      });
    for (const offset of [-14.5, 14.5]) nozzle(b, 1000, y + offset, 89, 26, 52, 14, ash);
  }
  sweep(b, saddle, yoke, gun, { step: 9, cap: soot });
  slab(b, 894, 942, 0, 34, 110, 114, soot, { round: 1.2, bevel: 1.6 });
  for (let s = 902; s < 940; s += 8) slab(b, s - 1.4, s + 1.4, 0, 28, 113, 115, gun, { round: 0.5, bevel: 0.5 });
  for (const z of [70, 78, 86, 94])
    slab(b, 954, 960.6, 0, 62, z - 1.6, z + 1.6, lead, {
      round: 0.6,
      bevel: 0.6,
    });

  // Two fins on the pods, canted outboard, with crimson leading edges.
  const cant = Math.atan2(24, 92);
  for (const side of sides) {
    pillar(
      b,
      [
        { z: 120, s0: 888, s1: 984, y: side * 69.4, w: 20 },
        { z: 132, s0: 893, s1: 982, y: side * 72.6, w: 14.6 },
      ],
      lead,
      { cap: gun, round: 4 },
    );
    blade(
      b,
      [
        {
          lead: point(892, side * 70, 122),
          trail: point(978, side * 70, 122),
          thick: 13 * U,
        },
        {
          lead: point(915, side * 79.4, 158),
          trail: point(981, side * 79.4, 158),
          thick: 10 * U,
        },
        {
          lead: point(946, side * 92, 206),
          trail: point(986, side * 92, 206),
          thick: 6.4 * U,
        },
        {
          lead: point(953, side * 94, 214),
          trail: point(983, side * 94, 214),
          thick: 5 * U,
        },
      ],
      [0, Math.cos(cant), -side * Math.sin(cant)],
      lead,
      crimson,
      0.18,
    );
    slab(b, 960, 978, side * 94.4, 3, 213.4, 215, ember, {
      round: 0.5,
      glow: 1.8,
    });
  }

  // The transom and the bay cut into it.
  b.patch([loop(hull.at(-1)!), loop(door(transom))], lead);
  b.patch([loop(door(transom)), loop(door(bay.back))], soot);
  face(b, door(bay.back), pit);
  // Its crimson frame: a pylon up each side that spreads into a brace under
  // the pod, and a lintel between them.
  for (const side of sides)
    pillar(
      b,
      [
        {
          z: -33,
          s0: transom - 5,
          s1: transom + 4,
          y: side * (bay.half + 5.6),
          w: 12,
        },
        {
          z: 34,
          s0: transom - 5,
          s1: transom + 6,
          y: side * (bay.half + 5.6),
          w: 12,
        },
        {
          z: 56,
          s0: transom - 5,
          s1: transom + 44,
          y: side * (bay.half + 6),
          w: 12.8,
        },
      ],
      crimson,
      { cap: blood, round: 2.4 },
    );
  slab(b, transom - 3, transom + 4.6, 0, 2 * bay.half + 4, bay.roof - 0.4, bay.roof + 7.6, crimson, {
    round: 1.6,
    bevel: 1.2,
  });
  // The flight deck runs out over a sill with a crimson edge. Light strips up
  // both jambs and overhead, and the inner door at the back.
  slab(b, bay.back + 2, transom + 4, 0, 2 * bay.half - 6, bay.deck - 3, bay.deck + 0.8, gun, { round: 1, bevel: 1.5 });
  pillar(
    b,
    [
      {
        z: bay.deck - 14,
        s0: transom - 6,
        s1: transom + 3,
        y: 0,
        w: 2 * bay.half - 8,
      },
      {
        z: bay.deck - 1.4,
        s0: transom - 6,
        s1: transom + 18,
        y: 0,
        w: 2 * bay.half - 4,
      },
      {
        z: bay.deck + 1.5,
        s0: transom - 6,
        s1: transom + 16.6,
        y: 0,
        w: 2 * bay.half - 6,
      },
    ],
    gun,
    { cap: soot, round: 2 },
  );
  slab(b, transom + 15.4, transom + 18.8, 0, 2 * bay.half - 8, bay.deck - 2.4, bay.deck + 0.4, crimson, {
    round: 0.8,
    bevel: 0.6,
  });
  for (const side of sides) {
    slab(b, 916, 925, side * (bay.half - 0.8), 2, bay.deck + 7, bay.roof - 7, lamp, {
      round: 0.4,
      bevel: 0.6,
      glow: 1.5,
    });
    slab(b, 884, 910, side * 22, 3, bay.roof - 1.7, bay.roof - 0.7, flame, {
      round: 0.4,
      bevel: 0.3,
      glow: 1.3,
    });
    for (let i = 0; i < 5; i++)
      slab(b, 886 + i * 12, 889 + i * 12, side * 40, 2, bay.deck + 0.4, bay.deck + 1.7, flame, {
        round: 0.4,
        glow: 1.5,
      });
  }
  slab(b, bay.back - 1, bay.back + 2, 0, 76, bay.deck + 1, bay.roof - 4, soot, {
    round: 1.6,
    bevel: 0.5,
  });
  slab(b, bay.back, bay.back + 2.8, 0, 1.6, bay.deck + 1, bay.roof - 4, pit, {
    round: 0.3,
    bevel: 0.3,
  });

  // Two short keels under the after body.
  for (const side of sides) {
    pillar(
      b,
      [
        { z: -64, s0: 664, s1: 792, y: side * 58, w: 26 },
        { z: -92, s0: 682, s1: 784, y: side * 61, w: 19 },
        { z: -114, s0: 702, s1: 774, y: side * 64, w: 13 },
      ],
      lead,
      { cap: gun, round: 3 },
    );
    slab(b, 700, 770, side * 71.4, 1.4, -100, -84, crimson, {
      round: 0.5,
      bevel: 0.5,
    });
  }

  // Under the body: a ventral pair of turrets on pads, two troop hatches and
  // an armor plate under the bay.
  for (const side of sides) {
    slab(b, 518, 564, side * 40, 44, -80, -75.6, gun, { round: 9, bevel: 2 });
    turret(b, 541, side * 40, -79.8, 18, { normal: [0, -1] });
    slab(b, 592, 646, side * 32, 36, floor(620) - 2, floor(620) + 1, crimson, {
      round: 1.4,
      bevel: 1.2,
    });
    slab(b, 340, 404, side * 30, 34, floor(372) - 1.6, floor(372) + 2, crimson, { round: 1.4, bevel: 1.4 });
  }
  plate(b, body, box, 812, 904, [31, 0], gun, {
    lift: 0.45,
    cap: soot,
    step: 14,
  });
  slab(b, 452, 760, 0, 16, -81.6, -74, gun, { round: 2, bevel: 3 });
  for (let s = 470; s < 750; s += 22)
    slab(b, s, s + 6, 0, 3, -82.6, -81, s % 3 ? flame : lamp, {
      round: 0.4,
      glow: 1.5,
    });

  for (const [s, y, z] of dorsal)
    for (const side of sides) {
      slab(b, s - 23, s + 21, side * y, 45, z - 3, z, gun, {
        round: 9,
        bevel: 1.2,
      });
      turret(b, s, side * y, z - 0.2, size);
    }
  return b.geometry();
}
