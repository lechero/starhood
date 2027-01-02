import type { Vec3 } from '../../../lib/astro/kepler';
import { black, HullBuilder, ice, navy, red, silver, slate, steel } from '../../aurora/mesh';
import { block, body, coarse, level, spin, wing } from '../../aurora/surfaces';
import { gunLength } from '../../gun-points';
import { shutDoors } from '../bay-kit';
import {
  barrel,
  blended,
  cockpit,
  decal,
  decals,
  duct,
  hatch,
  jet,
  lamp,
  lay,
  moved,
  nozzle,
  numerals,
  openBay,
  openCockpit,
  seam,
  seams,
  sides,
  type Cockpit,
  type On,
} from '../others-kit';
import { reaper as plan } from '../plans/reaper';
import type { HullOptions } from '../types';

// The Reaper, a jump craft that carries her work between two hulls. The name
// is from the books and the shape is Starhood's own. A cab for two stands ahead, a hull with an engine
// and a deep bay runs aft from each of its shoulders, and a tail on two fins
// ties them together behind. The pod hangs in the open between them on four
// latches. It is built by itself, so another pod can take its place.
const moss = 0x55654f,
  pine = 0x2f3a33,
  bone = 0xc8c9b4,
  signal = 0xf06a26,
  sand = 0xc2a273,
  violet = 0xa48cff;

const HULL = 2.45;
/** Her cab, with the shoulders that the two hulls grow out of. */
export const reaperCab = blended(
  [
    {
      crown: 2.6,
      belly: 3.4,
      knots: [
        [2.4, 1.42, 1.08, 0.94],
        [3.6, 1.48, 1.22, 0.96],
        [5, 1.5, 1.16, 0.92],
        [6.6, 1.4, 0.94, 0.8],
        [8, 1.16, 0.62, 0.62],
        [9, 0.82, 0.32, 0.4],
        [9.5, 0.5, 0.06, 0.16],
      ],
    },
    {
      y: HULL,
      crown: 2.5,
      belly: 5,
      knots: [
        // They grow out of the cab and reach their own line at its after end.
        [2.4, 1.06, 0.92, 1.1, 2.45],
        [3.6, 1.02, 0.87, 1.05, 2.4],
        [5, 0.88, 0.7, 0.84, 2.02],
        [6.2, 0.62, 0.4, 0.52, 1.5],
        [7.4, 0.3, 0, 0, 0.9],
      ],
    },
  ],
  0,
  3.6,
);
/** One of the two hulls, drawn about its own middle line. */
export const reaperHull = blended([
  {
    crown: 2.5,
    belly: 5,
    knots: [
      [-7.4, 0.92, 0.9, 0.9],
      [-6, 1.04, 0.98, 1.02],
      [-4.2, 1.12, 1.0, 1.12],
      [-1, 1.14, 1.0, 1.12],
      [1.6, 1.1, 0.95, 1.12],
      [2.4, 1.06, 0.92, 1.1],
    ],
  },
]);

const pit: Cockpit = {
  canopy: [
    [3.5, 0, 0, 1.24],
    [4.3, 0.66, 0.34, 1.12],
    [5.3, 0.96, 0.56, 0.96],
    [6.5, 0.94, 0.54, 0.82],
    [7.5, 0.7, 0.32, 0.64],
    [8.3, 0.16, 0.05, 0.48],
  ],
  clear: [4.8, 8.1],
  bows: [5.75, 6.9],
  seats: [
    [6.15, 0.43],
    [6.15, -0.43],
  ],
  floor: 0.02,
  scale: 1.3,
  trim: moss,
  frame: pine,
  helmet: signal,
  spine: true,
};

/** Where a pod stands: its ends, its greatest half beam, its roof and its floor. */
export const podSeat = { aft: -5, fore: 2.3, half: 1.2, top: 1.05, bottom: -1.5 };
/** The latches that hold it, one in each corner. */
export const podLatches: Vec3[] = [1.2, -4.1].flatMap((x) => sides.map((s): Vec3 => [x, s * 1.28, 0.42]));

/** The pod she is drawn with: a cabin for twelve, with a ramp at the after end. */
export function reaperPod(b: HullBuilder) {
  const { aft, fore, half, top, bottom } = podSeat;
  const pod = blended([
    {
      crown: 4.2,
      belly: 3.6,
      knots: [
        [aft, half - 0.16, top - 0.2, -bottom - 0.5],
        [aft + 0.7, half, top, -bottom - 0.12],
        [aft + 1.6, half, top, -bottom],
        [fore - 1.6, half, top, -bottom],
        [fore - 0.6, half - 0.06, top - 0.06, -bottom - 0.2],
        [fore, half - 0.34, top - 0.32, -bottom - 0.62],
      ],
    },
  ]);
  lay(b, pod, (x, _, up) => (x > fore - 0.6 || x < aft + 0.7 ? pine : up ? sand : bone), {
    n: 64,
    step: 0.3,
    aft: pine,
    fore: pine,
  });
  const roof: On = { z: pod.z },
    floor: On = { z: pod.z, face: -1 };
  // Two straps hold the shell, and a walkway runs along the roof.
  for (const x of [1, -1.35, -3.7])
    decal(
      b,
      roof,
      [
        [x - 0.1, -1.12],
        [x + 0.1, -1.12],
        [x + 0.1, 1.12],
        [x - 0.1, 1.12],
      ],
      signal,
    );
  decal(
    b,
    roof,
    [
      [-3.5, -0.3],
      [0.8, -0.3],
      [0.8, 0.3],
      [-3.5, 0.3],
    ],
    slate,
    { lift: 0.02 },
  );
  for (const x of [0.5, -0.1, -0.7, -2, -2.6, -3.2])
    decal(
      b,
      roof,
      [
        [x, -0.24],
        [x + 0.07, -0.24],
        [x + 0.07, 0.24],
        [x, 0.24],
      ],
      black,
      { lift: 0.03 },
    );
  hatch(b, roof, -0.3, 0.72, 0.9, 0.5);
  hatch(b, roof, -2.6, -0.72, 0.9, 0.5);
  numerals(b, roof, '12', [-0.2, -0.9], 0.46, -1, pine, 0.025);
  numerals(b, roof, '12', [-2.6, 0.9], 0.46, 1, pine, 0.025);
  hatch(b, floor, -1.4, 0, 2.2, 1.2);
  for (const s of sides) {
    // A row of small windows, lit from inside, and a handrail under them.
    for (let i = 0; i < 6; i++)
      block(b, 0.3 - i * 0.62, s * 1.185, 0.34, 0.26, 0.05, 0.2, 0xffd28a, { n: 12, round: 3, glow: 0.9 });
    block(b, -1.25, s * 1.2, 0, 3.9, 0.06, 0.07, pine, { n: 8 });
  }
  // The ramp: a flat door in the after end with warning bars round it.
  block(b, aft - 0.02, 0, -0.16, 0.16, 1.5, 1.3, steel, { n: 16, round: 7, bevel: 0.05 });
  for (let i = 0; i < 5; i++) b.box(aft - 0.11, -0.56 + i * 0.28, 0.38, 0.02, 0.14, 0.1, i % 2 ? black : signal);
  lamp(b, [aft - 0.06, 0, 0.64], 0.08, 0.5, 0.07, 0xfff0c8, 1.4);
}

/** The Reaper with her pod. */
export const reaperGeometry = ({ detail = 1, openBays = false }: HullOptions = {}) =>
  coarse(detail, () => {
    const b = new HullBuilder();
    frame(b, openBays);
    reaperPod(b);
    return b.geometry();
  });

function frame(b: HullBuilder, openBays: boolean) {
  const fine = level() >= 0.6;
  const top: On = { z: reaperCab.z },
    belly: On = { z: reaperCab.z, face: -1 };
  lay(b, reaperCab, (x, _, up) => (x > 8.9 ? pine : x > 8.76 ? signal : up ? moss : bone), {
    n: 100,
    step: 0.26,
    at: [8.76, 8.9],
    aft: black,
    fore: pine,
  });
  for (const s of sides)
    lay(b, reaperHull, (x, _, up) => (x < -6.5 ? steel : x < -6.36 ? signal : up ? moss : bone), {
      n: 48,
      step: 0.34,
      at: [-6.5, -6.36],
      aft: black,
      y: s * HULL,
    });
  openCockpit(b, pit);
  if (openBays) for (const bay of plan.bays) openBay(b, bay);
  else for (const bay of plan.bays) shutDoors(b, bay);
  cockpit(b, pit);

  // Cab markings: a glare panel, a pale brow and the joints of the nose.
  decal(
    b,
    top,
    [
      [8.35, -0.5],
      [8.74, -0.42],
      [8.74, 0.42],
      [8.35, 0.5],
    ],
    pine,
  );
  decals(
    b,
    top,
    [
      [2.5, 0.2],
      [3.5, 0.2],
      [3.5, 1.2],
      [2.5, 1.2],
    ],
    pine,
  );
  decals(
    b,
    top,
    [
      [3.6, 1.72],
      [4.5, 1.72],
      [3.5, 3.1],
      [2.7, 3.1],
    ],
    bone,
  );
  decals(
    b,
    top,
    [
      [4.5, 1.72],
      [4.7, 1.72],
      [3.7, 3.1],
      [3.5, 3.1],
    ],
    signal,
  );
  seam(b, belly, [
    [8.4, -0.8],
    [8.4, 0.8],
  ]);
  seams(b, top, [
    [7.6, 0.84],
    [5, 1.12],
    [3.5, 1.12],
  ]);
  seams(b, top, [
    [3.55, 0.1],
    [3.55, 1.5],
  ]);
  for (const s of sides) {
    hatch(b, top, 4.05, s * 1.42, 0.6, 0.32);
    hatch(b, belly, 3.5, s * 2.4, 0.9, 0.9);
    hatch(b, top, 3, s * 0.62, 0.7, 0.7);
  }
  // The nose: a broad sensor chin with three eyes.
  block(b, 8.35, 0, -0.56, 1.1, 0.94, 0.28, navy, { n: 20, round: 3 });
  for (const [y, paint] of [
    [-0.28, 0x1f6f9c],
    [0, 0xc24d2a],
    [0.28, 0x1f6f9c],
  ])
    spin(
      b,
      [8.86, y, -0.56],
      [
        [0.1, 0],
        [0.1, 0.06],
        [0.1, 0.06],
        [0.07, 0.09],
        [0, 0.1],
      ],
      (k) => (k < 2 ? silver : paint),
      {
        n: 12,
        glow: (k) => (k < 2 ? 0 : 0.5),
      },
    );
  // Feet, drawn up into their wells with the soles showing: one under the
  // cab, and one under each engine.
  const foot = ([x, y, z]: Vec3, l: number, w: number) => {
    b.box(x, y, z + 0.02, l + 0.22, w + 0.22, 0.03, black);
    block(b, x, y, z, l, w, 0.12, slate, { n: 16, round: 5, bevel: 0.04 });
    for (let i = -2; i <= 2; i++) b.box(x + (i * l) / 6, y, z - 0.066, 0.05, w * 0.8, 0.02, black);
  };
  foot([6.5, 0, reaperCab.z(6.5, 0, -1)], 1, 0.6);

  // The bar behind the pod, and the tail: two fins with a plane across their tips.
  wing(
    b,
    [-1.7, 0, 1.7].map((y) => ({ le: [-5.2, y, 0.72] as Vec3, te: [-6.8, y, 0.72] as Vec3, t: 0.5 })),
    (_, chord) => (chord < 0.12 ? signal : pine),
    { up: [0, 0, 1], m: 12, cut: 0.5, tip: 0 },
  );
  wing(
    b,
    [
      { le: [-6.5, -3.5, 2.86], te: [-7.9, -3.5, 2.86], t: 0.1 },
      { le: [-6.1, -2.2, 2.9], te: [-7.95, -2.2, 2.9], t: 0.18 },
      { le: [-5.95, 0, 2.92], te: [-7.95, 0, 2.92], t: 0.2 },
      { le: [-6.1, 2.2, 2.9], te: [-7.95, 2.2, 2.9], t: 0.18 },
      { le: [-6.5, 3.5, 2.86], te: [-7.9, 3.5, 2.86], t: 0.1 },
    ],
    (span, chord, upper) =>
      Math.abs(span - 0.5) > 0.44
        ? signal
        : chord < 0.07
          ? pine
          : chord > 0.7 && chord < 0.73
            ? black
            : upper
              ? moss
              : bone,
    { up: [0, 0, 1], m: 14, cut: 0.2, tip: 0.05, root: signal },
  );
  lamp(b, [-7.96, 0, 2.92], 0.1, 0.5, 0.07, 0xe7fbff, 1.5);
  for (const [x, y, z] of podLatches) {
    // A claw on the hull holds a lug on the pod.
    block(b, x, y, z, 0.5, 0.3, 0.34, steel, { n: 12, round: 4 });
    block(b, x, y * 0.97, z + 0.2, 0.26, 0.34, 0.1, signal, { n: 8 });
  }

  for (const s of sides) {
    const y = s * HULL,
      hull: On = { z: moved(reaperHull, y) },
      keel: On = { z: moved(reaperHull, y), face: -1 };
    const at = (x: number, out: number): [number, number] => [x, y + s * out];
    // Hull markings: a pale band, plates, hatches and her number.
    decal(b, hull, [at(0.9, -0.74), at(1.5, -0.74), at(0.9, 0.84), at(0.3, 0.84)], bone);
    decal(b, hull, [at(1.5, -0.74), at(1.66, -0.74), at(1.06, 0.84), at(0.9, 0.84)], signal);
    for (const x of [-0.6, -2.5, -4.4]) seam(b, hull, [at(x, -0.96), at(x, 0.96)]);
    for (const o of [-0.56, 0.56]) seam(b, hull, [at(0.2, o), at(-6.3, o)]);
    seam(b, keel, [at(-4.6, -0.8), at(-4.6, 0.8)]);
    // The joint where the hull is bolted to the cab.
    for (const on of [hull, keel]) seam(b, on, [at(2.37, -0.98), at(2.37, 0.98)], 0.06);
    hatch(b, hull, -1.55, y, 1.1, 0.7);
    numerals(b, hull, '34', at(-3.45, 0.3), 0.6, s, bone);
    for (const x of [-7.2, -6.98, -6.76])
      decal(b, hull, [at(x, -0.46), at(x + 0.1, -0.46), at(x + 0.1, 0.46), at(x, 0.46)], black, { lift: 0.018 });
    foot([-5.7, y, reaperHull.z(-5.7, 0, -1)], 1.1, 0.7);

    // The jump field stands on a row of small domes along each hull.
    for (const x of [-4.95, -3, -1, 0.5])
      spin(
        b,
        [x, y - s * 0.78, reaperHull.z(x, 0.78, 1) - 0.02],
        [
          [0.15, 0],
          [0.15, 0.05],
          [0.15, 0.05],
          [0.11, 0.05],
          [0.09, 0.11],
          [0, 0.14],
        ],
        (k) => (k < 3 ? steel : violet),
        {
          axis: 'z',
          n: 12,
          glow: (k) => (k < 3 ? 0 : 1.1),
        },
      );

    // Intake: a trunk on the outer flank, with a splitter between it and the hull.
    const trunk = body(
      b,
      [
        [-2.6, 0.2, 0.5, -0.4],
        [-1.2, 0.4, 0.6, -0.56],
        [0.6, 0.46, 0.6, -0.58],
        [1.9, 0.43, 0.54, -0.54],
      ],
      (_, up) => (up > 0.5 ? moss : bone),
      { y: s * 3.98, n: 32, crown: 4, step: 0.3, aft: 0.4 },
    );
    duct(b, trunk.rings.at(-1)!, {
      lead: ([, py]) => 0.55 * (1 - (Math.abs(py) - 3.55) / 0.86),
      depth: 1.6,
      lip: signal,
    });
    block(b, 1.3, s * 3.56, 0, 1.7, 0.1, 0.94, steel, { n: 8 });
    nozzle(b, [-7.38, y, 0], 0.83, -9.3, { collar: signal, petal: slate, fire: 0x5a78ff, core: 0xcfe2ff });

    // Wing: short, thick and drooped, with a rail for stores on its tip.
    const rib = (out: number, le: number, te: number, z: number, t: number) => ({
      le: [le, s * out, z] as Vec3,
      te: [te, s * out, z] as Vec3,
      t,
    });
    wing(
      b,
      [
        rib(3.3, 0.1, -5.2, 0.34, 0.6),
        rib(4.6, -1, -5.1, 0.14, 0.44),
        rib(5.9, -2.25, -5, -0.14, 0.28),
        rib(6.5, -2.8, -4.95, -0.28, 0.2),
      ],
      (span, chord, upper) =>
        chord < 0.06
          ? pine
          : chord > 0.74 && chord < 0.765
            ? black
            : !upper
              ? bone
              : span > 0.62 && span < 0.7
                ? signal
                : chord > 0.765
                  ? pine
                  : moss,
      { up: [0, 0, 1], m: 18, cut: 0.16, tip: 0 },
    );
    body(
      b,
      [
        [-5.5, 0.1, -0.2, -0.4],
        [-4.8, 0.22, -0.08, -0.54],
        [-2.8, 0.24, -0.06, -0.56],
        [-1.7, 0.16, -0.14, -0.46],
      ],
      (x) => (x > -2.1 ? signal : pine),
      { y: s * 6.56, n: 20, step: 0.24, aft: 0.3, fore: 0.5 },
    );
    lamp(b, [-5.72, s * 6.56, -0.3], 0.16, 0.14, 0.12, s > 0 ? red : 0x3dff9a, 2);
    block(b, -3.3, s * 5.3, -0.2, 1.7, 0.14, 0.3, pine, { n: 12 });

    // Fin, from the back of the hull up to the plane.
    wing(
      b,
      [
        { le: [-4.3, y, 0.8], te: [-7.1, y, 0.8], t: 0.34 },
        { le: [-5.3, y, 1.8], te: [-7.5, y, 1.8], t: 0.26 },
        { le: [-6.2, y, 2.86], te: [-7.9, y, 2.86], t: 0.2 },
      ],
      (span, chord) =>
        chord < 0.07 ? pine : span > 0.44 && span < 0.66 ? bone : span >= 0.66 && span < 0.7 ? signal : moss,
      { up: [0, 1, 0], m: 14, cut: 0.1, tip: 0 },
    );

    // Two guns in a cheek on each side of the cab.
    body(
      b,
      [
        [3.9, 0.14, 0.04, -0.3],
        [5, 0.4, 0.1, -0.62],
        [6.2, 0.44, 0.08, -0.64],
        [6.9, 0.36, 0.02, -0.54],
      ],
      (x, up) => (x > 6.5 ? pine : up > 0.5 ? moss : bone),
      { y: s * 1.62, n: 28, crown: 2.8, step: 0.2, aft: 0.3, capFore: black },
    );
    for (const o of [1.45, 1.79])
      barrel(b, [6.6, s * o, -0.26], gunLength, 0.088, { band: signal, sleeve: pine, n: 12 });

    // Turning jets, in fours, at the corners.
    jet(b, [5.9, s * 0.5, reaperCab.z(5.9, 0.5, -1)], 'z', -1, 0.12);
    for (const x of [-6.1, -5.2]) jet(b, [x, y - s * 0.62, reaperHull.z(x, 0.62, 1)], 'z', 1, 0.1);
    jet(b, [-5.9, s * 3.5, 0], 'y', s, 0.12);
    lamp(b, [7.9, s * 1.17, 0.06], 0.7, 0.06, 0.07, ice, 1.1);
    lamp(b, [-2, s * 1.34, 0.72], 2.2, 0.05, 0.06, ice, fine ? 1 : 1.4);
  }
  lamp(b, [3.9, 0, 1.63], 0.22, 0.14, 0.1, ice, 1.3);
}
