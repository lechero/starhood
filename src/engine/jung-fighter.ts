import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder, ice, red, white } from './aurora/mesh';
import { sides } from './aurora/shell';
import { jungFighter, type Corner } from './canon-craft';
import { fighterGuns, gunLength } from './fleet-arsenal';

// The Jung fighter from the author's five-view sheet. Positions are typed in
// thousandths of the length, as measured in canon-craft.ts: station from the
// nose, distance from the centreline, height above the waterline through the
// nose tip. The frame is 14 units long with the cockpit ahead of the origin,
// like the other fighters, nose towards +X.
const U = 0.014,
  origin = 560,
  waterline = 30;
export const jungFrame = { unit: U, origin, waterline };
const P = (s: number, y: number, z: number): Vec3 => [(origin - s) * U, y * U, (z - waterline) * U];
// Grey upper works over a red belly, as drawn. The belly starts at the belt.
const ash = 0x858a92,
  cinder = 0x4a4e57,
  rust = 0xa8361f,
  soot = 0x0d1016,
  glass = 0x161b24,
  ember = 0xff6a2a,
  belt = -12;

// Station, half width, top and bottom, then the offset from the centreline,
// the half width of the flat deck, the height of the shoulder, the half width
// of the flat keel and the height of the bilge.
type Knot = [
  s: number,
  half: number,
  top: number,
  bottom: number,
  y?: number,
  deck?: number,
  shoulder?: number,
  keel?: number,
  bilge?: number,
];
function outline([s, half, top, bottom, y = 0, deck, shoulder, keel, bilge]: Knot) {
  const quarter = 0.25 * (top - bottom);
  return {
    s,
    y,
    half,
    top,
    bottom,
    deck: deck ?? 0.6 * half,
    shoulder: shoulder ?? top - quarter,
    keel: keel ?? 0.6 * half,
    bilge: bilge ?? bottom + quarter,
  };
}
// Faceted plating: flat keel, bilge, upright side, chamfered shoulder, flat
// deck. With a belly paint the section is split at the belt.
function body(b: HullBuilder, knots: Knot[], paint: number, belly?: number, cap = paint) {
  const frames = knots.map(outline);
  const loft = (shape: (k: (typeof frames)[number]) => number[][], color: number) =>
    b.loft(
      frames.map((k) => shape(k).map(([v, z]) => P(k.s, k.y + v, z))),
      color,
      cap,
    );
  if (belly === undefined) {
    loft(
      (k) => [
        [-k.keel, k.bottom],
        [k.keel, k.bottom],
        [k.half, k.bilge],
        [k.half, k.shoulder],
        [k.deck, k.top],
        [-k.deck, k.top],
        [-k.half, k.shoulder],
        [-k.half, k.bilge],
      ],
      paint,
    );
    return;
  }
  loft(
    (k) => [
      [-k.half, belt],
      [k.half, belt],
      [k.half, Math.max(belt, k.shoulder)],
      [k.deck, k.top],
      [-k.deck, k.top],
      [-k.half, Math.max(belt, k.shoulder)],
    ],
    paint,
  );
  loft(
    (k) => [
      [-k.keel, k.bottom],
      [k.keel, k.bottom],
      [k.half, Math.min(belt, k.bilge)],
      [k.half, belt],
      [-k.half, belt],
      [-k.half, Math.min(belt, k.bilge)],
    ],
    belly,
  );
}
// A box between two stations, two distances out and two heights.
function block(
  b: HullBuilder,
  [s0, s1]: number[],
  [y0, y1]: number[],
  [z0, z1]: number[],
  paint: number,
  glow = 0,
) {
  const [x, y, z] = P((s0 + s1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  b.box(x, y, z, Math.abs(s1 - s0) * U, Math.abs(y1 - y0) * U, Math.abs(z1 - z0) * U, paint, glow);
}

// A wing, canard or fin as flat slabs between chords. Each chord runs from a
// leading to a trailing corner. Thickness lies across the span: up for a
// wing, outboard for a fin. A second paint covers the lower or inner half.
type Chord = { le: Corner; te: Corner; t: number };
function slab(b: HullBuilder, side: number, chords: Chord[], axis: 1 | 2, paint: number, under = paint) {
  const shift = ([s, y, z]: Corner, d: number): Vec3 =>
    axis === 2 ? P(s, side * y, z + d) : P(s, side * (y + d), z);
  const layer = (from: number, to: number, color: number) =>
    b.loft(
      chords.map(({ le, te, t }) => [shift(le, from * t), shift(te, from * t), shift(te, to * t), shift(le, to * t)]),
      color,
    );
  if (under === paint) layer(-1, 1, paint);
  else {
    layer(0, 1, paint);
    layer(-1, 0, under);
  }
}
const mix = (a: Corner, b: Corner, t: number): Corner => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function fuselage(b: HullBuilder) {
  // Gun block behind an open shroud, with the chin fairing under it.
  body(
    b,
    [
      [10, 26, 14, -37],
      [22, 29, 15, -40],
      [143, 38, 23, -50],
    ],
    ash,
    rust,
    soot,
  );
  for (const [y0, y1, z0, z1] of [
    [-26, 26, 6, 15],
    [-26, 26, -38, -29],
    [18, 26, -29, 6],
    [-26, -18, -29, 6],
  ])
    block(b, [0, 12], [y0, y1], [z0, z1], rust);
  for (const [x, y, z] of fighterGuns.jung) {
    const muzzle = x + gunLength;
    b.lathe(
      muzzle - 0.19,
      y,
      z,
      [
        [0.105, 0],
        [0.105, 0.17],
        [0.085, 0.17],
      ],
      cinder,
      0,
      'x',
      10,
    );
    b.lathe(
      muzzle - 0.045,
      y,
      z,
      [
        [0.085, 0],
        [0, 0],
      ],
      ember,
      1.8,
      'x',
      10,
    );
  }
  b.loft(
    [
      [40, 14, -44, -46],
      [95, 18, -44, -73],
      [128, 18, -44, -73],
      [150, 14, -44, -50],
    ].map(([s, w, top, bottom]) => [P(s, -w, top), P(s, w, top), P(s, w * 0.6, bottom), P(s, -w * 0.6, bottom)]),
    rust,
  );
  // Sight on the gun block, and the slots drawn along both flanks.
  block(b, [70, 92], [-3, 3], [20, 25], cinder);
  block(b, [70, 76], [-9, 9], [20, 25], cinder);
  for (const s of sides) {
    for (const [from, to, y] of [
      [62, 84, 32.6],
      [95, 112, 34.3],
      [258, 282, 35.4],
      [292, 312, 40.4],
      [322, 348, 45.6],
    ])
      block(b, [from, to], [s * (y - 2), s * (y + 1.2)], [-8, -2], soot);
  }

  body(
    b,
    [
      [143, 28, 21, -47],
      [157, 28, 22, -47],
    ],
    cinder,
  );
  // Collar that carries the canards, under a grey chevron.
  body(
    b,
    [
      [157, 52, 27, -48],
      [215, 52, 33, -47],
      [236, 36, 38, -46],
    ],
    rust,
  );
  for (const s of sides)
    b.quad(P(165, 0, 28.6), P(165, s * 9, 28.6), P(212, s * 30, 33.6), P(196, s * 30, 32), ash);

  // Wedge forebody, widening aft to the shoulders.
  body(
    b,
    [
      [236, 33, 38, -45],
      [318, 44, 50, -43],
      [528, 77, 62, -47],
      [645, 77, 40, -50],
    ],
    ash,
    rust,
  );
  // Canopy: a raked windscreen and a long hood, on a grey sill.
  const { fore, aft } = jungFighter.canopy;
  const arch = (s: number, w: number, top: number, grow = 0): Vec3[] => {
    const sill = 49 + ((s - fore) / (aft - fore)) * 13 - 1,
      rise = top - sill + grow;
    return [
      [-w - grow, sill],
      [w + grow, sill],
      [w * 0.94 + grow, sill + rise * 0.55],
      [w * 0.52, sill + rise],
      [-w * 0.52, sill + rise],
      [-w * 0.94 - grow, sill + rise * 0.55],
    ].map(([y, z]) => P(s, y, z));
  };
  const hood = [
    [fore, 3, 52],
    [350, 14, 63],
    [375, 20, 78],
    [400, 25, 92],
    [425, 29, 103],
    [450, 32, 110],
    [475, 34, 113],
    [500, 36, 113],
    [aft, 37, 115],
  ];
  b.loft(
    hood.map(([s, w, top]) => arch(s, w, top)),
    glass,
  );
  b.loft([arch(398, 24.6, 91, 1.4), arch(405, 25.8, 95, 1.4)], ash);
  b.loft([arch(aft - 6, 36.8, 114.6, 1.4), arch(aft + 2, 37, 115, 1.4)], ash);
  for (const s of sides) block(b, [362, aft], [s * 37, s * 41], [57, 62], rust);

  // Spine behind the canopy, between the two side pods.
  body(
    b,
    [
      [aft, 40, 115, 36, 0, 26, 96, 40, 36],
      [600, 40, 118, 36, 0, 26, 98, 40, 36],
      [664, 40, 124, 36, 0, 30, 104, 40, 36],
    ],
    ash,
  );
  for (const s of sides)
    body(
      b,
      [
        [528, 32, 32, -42, s * 88],
        [545, 36, 38, -47, s * 86],
        [645, 36, 38, -47, s * 86],
      ],
      ash,
      rust,
    );

  // Centre section. Its raked front carries the two intake grilles, set into
  // the shoulders that slope from the spine to the pods.
  body(
    b,
    [
      [640, 120, 42, -55, 0, 40, 38, 80, -30],
      [664, 120, 124, -55, 0, 40, 40, 80, -30],
      [700, 120, 127, -55, 0, 40, 40, 80, -30],
      [760, 120, 123, -60, 0, 40, 40, 80, -32],
      [778, 113, 122, -62, 0, 40, 40, 78, -34],
    ],
    ash,
    rust,
  );
  for (const s of sides) {
    // Corners of the raked shoulder panel: low at the front, high at the back.
    const face = (u: number, v: number, lift = 0): Vec3 => {
      const out = 46 + u * 62,
        low = 39,
        high = 124 - ((out - 40) / 80) * 84;
      return P(640 + v * 24 - lift * 0.9, s * out, low + v * (high - low) + lift * 0.3);
    };
    b.quad(face(0, 0.12, 1.2), face(1, 0.12, 1.2), face(1, 0.94, 1.2), face(0, 0.94, 1.2), soot);
    for (let i = 0; i < 4; i++) {
      const v = 0.2 + i * 0.2;
      b.quad(face(0.04, v, 2.4), face(0.96, v, 2.4), face(0.96, v + 0.09, 2.4), face(0.04, v + 0.09, 2.4), cinder);
    }
    b.quad(face(-0.06, 0.94, 1.6), face(1.06, 0.94, 1.6), face(1.06, 1.06, 1.6), face(-0.06, 1.06, 1.6), rust);
  }

  body(
    b,
    [
      [778, 98, 108, -60, 0, 40, 40, 70, -34],
      [798, 98, 102, -58, 0, 44, 40, 70, -34],
      [805, 98, 78, -56, 0, 60, 40, 70, -34],
    ],
    cinder,
  );
  // Three boxed drives. The outer pair flare towards their nozzles.
  body(
    b,
    [
      [805, 63, 77, -45, 0, 55, 66, 55, -34],
      [925, 63, 77, -45, 0, 55, 66, 55, -34],
    ],
    ash,
  );
  for (const s of sides) {
    body(
      b,
      [
        [805, 44.5, 68, -40, s * 102.5, 36, 56, 36, -30],
        [900, 49, 68, -40, s * 107, 40, 56, 40, -30],
        [925, 49, 68, -40, s * 107, 40, 56, 40, -30],
      ],
      ash,
    );
    block(b, [806, 826], [s * 57, s * 149.5], [56, 69.2], rust);
    block(b, [806, 826], [s * 144, s * 149.5], [-28, 56], rust);
  }
  const nozzle = (y: number, w: number, top: number, bottom: number, core: number[]) => {
    const rim = 9;
    block(b, [925, 937], [y - w, y + w], [top - rim, top], ash);
    block(b, [925, 937], [y - w, y + w], [bottom, bottom + rim], ash);
    for (const s of sides) block(b, [925, 937], [y + s * w, y + s * (w - rim)], [bottom + rim, top - rim], ash);
    block(b, [924.6, 925.4], [y - w + rim, y + w - rim], [bottom + rim, top - rim], soot);
    block(b, [925.4, 927], [y - core[0], y + core[0]], [core[1], core[2]], ember, 1.8);
    block(b, [927, 929], [y - core[0] * 0.5, y + core[0] * 0.5], [core[1] + 8, core[2] - 8], white, 2.2);
  };
  nozzle(0, 63, 75, -45, [30, -8, 52]);
  for (const s of sides) nozzle(s * 107, 49, 68, -40, [24, -18, 30]);

  // Keel strakes, canted outboard and deepest under the drives.
  for (const s of sides)
    b.loft(
      [
        [730, -56],
        [900, -88],
        [928, -46],
      ].map(([at, foot]) => {
        const lean = (-40 - foot) * 0.55;
        return [P(at, s * 77, -40), P(at, s * 83, -40), P(at, s * (83 + lean), foot), P(at, s * (79 + lean), foot)];
      }),
      rust,
    );
}

function surfaces(b: HullBuilder) {
  const { wing, kink, canard, fin } = jungFighter;
  for (const s of sides) {
    // Gull wing: the root panel droops to the break, the outer panel rises.
    const [rootLe, rootTe, tipLe, tipTe] = wing;
    const along = (out: number, up: number, t: number): Chord => ({
      le: [...mix(rootLe, tipLe, (out - rootLe[1]) / (tipLe[1] - rootLe[1])).slice(0, 2), up] as Corner,
      te: [...mix(rootTe, tipTe, (out - rootTe[1]) / (tipTe[1] - rootTe[1])).slice(0, 2), up] as Corner,
      t,
    });
    slab(
      b,
      s,
      [along(118, rootLe[2], 8), along(kink[0], kink[1], 6), { le: tipLe, te: tipTe, t: 2.5 }],
      2,
      ash,
      rust,
    );
    const lamp = mix(tipLe, tipTe, 0.3);
    block(b, [lamp[0] - 10, lamp[0] + 10], [s * (lamp[1] - 3), s * (lamp[1] + 2)], [13, 19.5], s > 0 ? red : ice, 2);

    slab(
      b,
      s,
      [
        { le: mix(canard[0], canard[2], -0.05), te: mix(canard[1], canard[3], -0.05), t: 3 },
        { le: canard[2], te: canard[3], t: 1.5 },
      ],
      2,
      ash,
    );

    // Tail fin, canted outboard, with a red leading edge.
    const foot: Chord = { le: [fin[0][0], fin[0][1] - 4, 88], te: [fin[1][0], fin[1][1] - 4, 44], t: 4 };
    const root: Chord = { le: fin[0], te: fin[1], t: 4 },
      tip: Chord = { le: fin[2], te: fin[3], t: 2.5 };
    slab(b, s, [foot, root, tip], 1, ash);
    slab(
      b,
      s,
      [root, tip].map(({ le, te, t }) => ({ le, te: mix(le, te, 0.2), t: t + 0.8 })),
      1,
      rust,
    );
    block(b, [fin[3][0] - 14, fin[3][0] - 4], [s * (fin[3][1] - 1.5), s * (fin[3][1] + 1.5)], [238, 247], white, 1.6);
  }
}

// Without its wings, canards and tail fins the body can be laid against the
// stations measured from the sheet.
export function jungFighterGeometry(bare = false) {
  const b = new HullBuilder();
  fuselage(b);
  if (!bare) surfaces(b);
  return b.geometry();
}
