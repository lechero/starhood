import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { black, HullBuilder, ice, navy, red, silver, slate, steel } from '../../aurora/mesh';
import { block, body, coarse, level, spin, wing } from '../../aurora/surfaces';
import { gunLength } from '../../gun-points';
import { shutDoors } from '../bay-kit';
import {
  barrel,
  blended,
  decal,
  decals,
  hatch,
  jet,
  lamp,
  lay,
  nozzle,
  numerals,
  openBay,
  seam,
  seams,
  sides,
  type On,
} from '../others-kit';
import { cobra as plan } from '../plans/cobra';
import type { HullOptions } from '../types';

// The Cobra, a fast attack gunship. The name is from the books and the shape
// is Starhood's own: a guard dog. A broad head holds four torpedo cannons in its cheeks, a narrow neck
// gives the two beam turrets their field of fire, and the haunches are four
// engines. She is a small warship, so she has a bridge with a watch on it, a
// docking collar, ports along her decks and turrets on real mounts.
/** The paint of her numbers. */
export const pale = 0xc4ccd2;
const storm = 0x76838f,
  lead = 0x4b5661,
  pitch = 0x262d35,
  mustard = 0xe2ae33,
  lit = 0xffd797;

/** Her skin: the keel body, the cheeks, the haunches, the bridge deck and the belt. */
export const cobraSkin = blended(
  [
    {
      crown: 3.2,
      belly: 5,
      knots: [
        [-15, 3, 2.3, 2.2],
        [-11, 3.4, 2.8, 2.6],
        [-5, 3.2, 2.8, 2.7],
        [0, 2.8, 2.6, 2.7],
        [6, 2.6, 2.4, 2.7],
        [12.5, 3, 2.3, 2.7],
        [16.5, 2.9, 2, 2.2],
        [19.5, 2.4, 1.4, 1.5],
        [21.6, 1.6, 0.66, 0.74],
        [22.5, 0.9, 0.16, 0.2],
      ],
    },
    {
      y: 3.6,
      crown: 2.5,
      belly: 2.7,
      knots: [
        [4.6, 0.7, 0, 0, 2.2],
        [7.6, 1.3, 1.06, 1.1, 3],
        [10.6, 1.76, 1.6, 1.66, 3.55],
        [14.6, 1.78, 1.6, 1.66, 3.72],
        [17.6, 1.52, 1.34, 1.38, 3.62],
        [18.9, 1.24, 1.08, 1.1, 3.55],
        [19.5, 0.8, 0, 0, 3.3],
      ],
    },
    {
      y: 4.5,
      crown: 2.4,
      belly: 2.6,
      knots: [
        [-15, 2.1, 2.05, 2.05],
        [-11.6, 2.5, 2.4, 2.35],
        [-7, 2.4, 2.1, 2.05],
        [-3, 1.8, 1.2, 1.2, 4.2],
        [0.6, 0.9, 0, 0, 3.4],
      ],
    },
    {
      crown: 3,
      knots: [
        [-15, 0.9, 2.5, 0],
        [-10.5, 1.5, 3.7, 0],
        [-6, 1.8, 4.3, 0],
        [-1.6, 1.75, 4.3, 0],
        [1.4, 1.5, 3.5, 0],
        [4.6, 1.2, 2.5, 0],
        [8.4, 0.8, 0, 0],
      ],
    },
    {
      crown: 1.6,
      knots: [
        [-15, 6.5, 0.36, 0.36],
        [-9.6, 6.96, 0.5, 0.5],
        [-4, 6, 0.48, 0.48],
        [1, 4, 0.42, 0.42],
        [5, 3.4, 0.4, 0.4],
        [9.6, 4.9, 0.46, 0.46],
        [14.6, 5.5, 0.44, 0.44],
        [18, 5, 0.3, 0.3],
        [19.5, 4, 0.1, 0.1],
      ],
    },
  ],
  0,
  3.6,
);

/** A turret on its own mount, built at the origin with its barrels along +X. */
function quadTurret() {
  const t = new HullBuilder(),
    fine = level() >= 0.6;
  // Barbette, training ring with its bolts, and the gun house over it.
  spin(
    t,
    [0, 0, 0],
    [
      [1.34, -1.5],
      [1.34, -0.1],
      [1.34, -0.1],
      [1.46, -0.06],
      [1.46, 0.06],
      [1.46, 0.06],
      [1.24, 0.1],
      [1.2, 0.2],
    ],
    (k, i) => (k < 2 ? lead : k < 5 ? (i % 3 ? steel : silver) : pitch),
    { axis: 'z', n: 36 },
  );
  body(
    t,
    [
      [-1.6, 0.66, 1.16, 0.2],
      [-1.1, 1.06, 1.36, 0.16],
      [0.3, 1.16, 1.4, 0.16],
      [1.1, 0.94, 1.14, 0.18],
      [1.42, 0.78, 0.96, 0.24],
    ],
    (x, up) => (x > 1.1 ? pitch : up > 0.86 && x < -0.4 ? lead : storm),
    { n: 32, crown: 4.4, step: 0.3, aft: 0.2, capFore: pitch },
  );
  block(t, -0.3, 0, 1.44, 0.9, 0.62, 0.14, lead, { n: 12 });
  // The sight, hooded, and a hatch for the crew.
  block(t, 0.6, 0.74, 1.3, 0.5, 0.26, 0.24, pitch, { n: 12 });
  lamp(t, [0.86, 0.74, 1.31], 0.06, 0.16, 0.12, 0xc24d2a, 0.9);
  for (const y of sides) {
    // Each pair of barrels lifts on its own cradle.
    block(t, 1.4, y * 0.42, 0.6, 0.6, 0.5, 0.7, steel, { n: 16, round: 3 });
    for (const z of [0.42, 0.78]) barrel(t, [1.5, y * 0.42, z], 3.3, 0.115, { band: mustard, sleeve: pitch, n: 12 });
    if (fine) {
      block(t, -0.2, y * 1.12, 0.78, 1.3, 0.1, 0.5, lead, { n: 12 });
      for (let i = 0; i < 3; i++) t.box(-0.6 + i * 0.4, y * 1.18, 0.78, 0.2, 0.03, 0.34, black);
    }
  }
  return t;
}
/** A twin gun against missiles: a low dome that can look straight up. */
function pointMount() {
  const t = new HullBuilder();
  spin(
    t,
    [0, 0, 0],
    [
      [0.58, -0.3],
      [0.58, 0.08],
      [0.58, 0.08],
      [0.5, 0.12],
      [0.47, 0.3],
      [0.34, 0.5],
      [0.16, 0.6],
      [0, 0.62],
    ],
    (k) => (k < 3 ? steel : k === 3 ? mustard : k < 6 ? lead : storm),
    { axis: 'z', n: 16 },
  );
  block(t, 0.2, 0, 0.34, 0.62, 0.24, 0.3, pitch, { n: 12 });
  // The barrels are as thick as an arm: a few rings each are enough.
  for (const y of sides)
    spin(
      t,
      [0.3, y * 0.17, 0.36],
      [
        [0.08, 0],
        [0.08, 0.5],
        [0.05, 0.56],
        [0.05, 1],
        [0.075, 1.02],
        [0.075, 1.15],
        [0, 1.1],
      ],
      (k) => (k < 1 ? slate : k < 4 ? pitch : k < 5 ? mustard : ice),
      {
        n: 8,
        glow: (k) => (k < 5 ? 0 : 1.5),
      },
    );
  lamp(t, [0.46, 0, 0.5], 0.08, 0.12, 0.08, 0xc24d2a, 0.9);
  return t;
}
/** Stand a mount on the hull: turned about the upright, and hung under her when `under` is set. */
const stand = ([x, y, z]: Vec3, yaw: number, under = false) => {
  const m = new Matrix4().makeTranslation(x, y, z);
  if (under) m.multiply(new Matrix4().makeRotationX(Math.PI));
  return m.multiply(new Matrix4().makeRotationZ(under ? -yaw : yaw));
};

/** The Cobra. */
export const cobraGeometry = ({ detail = 1, openBays = false }: HullOptions = {}) =>
  coarse(detail, () => {
    const b = new HullBuilder();
    ship(b, openBays);
    return b.geometry();
  });

function ship(b: HullBuilder, openBays: boolean) {
  const { z } = cobraSkin,
    fine = level() >= 0.6;
  const top: On = { z, grain: 3 },
    keel: On = { z, face: -1, grain: 3 };
  lay(
    b,
    cobraSkin,
    (x, _, up) =>
      x > 21.4
        ? pitch
        : x > 21.1
          ? mustard
          : x > 5.3 && x < 6.5
            ? mustard
            : x > 5.1 && x < 6.7
              ? pitch
              : up
                ? storm
                : lead,
    { n: 108, step: 0.8, at: [5.1, 5.3, 6.5, 6.7, 21.1, 21.4], aft: pitch, fore: pitch },
  );
  if (openBays) for (const bay of plan.bays) openBay(b, bay);
  else for (const bay of plan.bays) shutDoors(b, bay);

  // Studs round the collar on her neck.
  for (const on of [top, keel])
    for (const y of [-2.2, -1.35, 0, 1.35, 2.2]) {
      const face = on.face ?? 1;
      if (face < 0 && Math.abs(y) < 1.3) continue;
      spin(
        b,
        [5.9, y, z(5.9, y, face)],
        [
          [0.2, -0.05 * face],
          [0.2, 0.07 * face],
          [0.11, 0.16 * face],
          [0, 0.18 * face],
        ],
        (k) => (k ? silver : steel),
        { axis: 'z', n: 12 },
      );
    }

  // Armour over the cheeks and the haunches, in two tones with a mustard edge.
  const on = { lift: 0.03, step: 0.34 };
  decals(
    b,
    top,
    [
      [9.4, 2.9],
      [15.4, 2.9],
      [16.6, 4.9],
      [10.4, 4.9],
    ],
    lead,
    on,
  );
  decals(
    b,
    top,
    [
      [8.9, 2.9],
      [9.2, 2.9],
      [10.2, 4.9],
      [9.9, 4.9],
    ],
    mustard,
    on,
  );
  decals(
    b,
    top,
    [
      [-13.6, 3.1],
      [-6, 3.1],
      [-4.8, 5.4],
      [-13.6, 5.9],
    ],
    lead,
    on,
  );
  decals(
    b,
    top,
    [
      [-5.7, 3.1],
      [-5.4, 3.1],
      [-4.2, 5.4],
      [-4.5, 5.4],
    ],
    mustard,
    on,
  );
  decal(
    b,
    top,
    [
      [16.4, -1.5],
      [20.4, -1.1],
      [20.4, 1.1],
      [16.4, 1.5],
    ],
    lead,
    on,
  );
  for (const x of [17.1, 17.5, 17.9])
    decal(
      b,
      top,
      [
        [x, -0.9],
        [x + 0.16, -0.9],
        [x + 0.16, 0.9],
        [x, 0.9],
      ],
      black,
      { lift: 0.05 },
    );
  // Plates of several ages, laid in courses along her back and her belly.
  const courses: [number, number, number, number][] = [
    [8.4, 15.8, 0.95, 1.62],
    [-2.8, 4.2, 1.95, 2.45],
    [-13.6, -3.4, 2.28, 2.96],
    [-13.6, -3.4, 1.5, 2.1],
  ];
  const ages = [0x6b7884, 0x828f9b, 0x707d89, 0x5f6b77];
  for (const [row, [x0, x1, y0, y1]] of courses.entries())
    for (let x = x0, i = row; x < x1 - 0.5; i++) {
      const l = Math.min(x1 - x, 0.9 + ((i * 5) % 4) * 0.35);
      decals(
        b,
        top,
        [
          [x + 0.04, y0],
          [x + l - 0.04, y0],
          [x + l - 0.04, y1],
          [x + 0.04, y1],
        ],
        ages[(i * 3 + row) % 4],
        { lift: 0.02 },
      );
      if (row !== 1)
        decals(
          b,
          keel,
          [
            [x + 0.04, y0 + 0.5],
            [x + l - 0.04, y0 + 0.5],
            [x + l - 0.04, y1 + 0.7],
            [x + 0.04, y1 + 0.7],
          ],
          i % 3 ? 0x434d57 : 0x55606b,
          { lift: 0.02 },
        );
      x += l;
    }
  // Pale flashes on the brow, and a warning bar behind each pair of engines.
  decals(
    b,
    top,
    [
      [18.6, 1.9],
      [20.7, 1.25],
      [20.7, 1.5],
      [18.6, 2.3],
    ],
    pale,
    { lift: 0.03 },
  );
  for (let i = 0; i < 9; i++)
    decals(
      b,
      top,
      [
        [-14.7, 2.5 + i * 0.44],
        [-14.3, 2.7 + i * 0.44],
        [-14.3, 2.92 + i * 0.44],
        [-14.7, 2.72 + i * 0.44],
      ],
      i % 2 ? black : mustard,
      { lift: 0.03 },
    );
  // Plates.
  const w = 0.05;
  for (const x of [8.2, 16])
    seam(
      b,
      top,
      [
        [x, -2.3],
        [x, 2.3],
      ],
      w,
    );
  for (const x of [-13.8, -9, -3.2]) {
    seams(
      b,
      top,
      [
        [x, 1.9],
        [x, 6],
      ],
      w,
    );
    seams(
      b,
      keel,
      [
        [x, 0.2],
        [x, 6],
      ],
      w,
    );
  }
  seams(
    b,
    top,
    [
      [8.2, 1.7],
      [16, 1.7],
    ],
    w,
  );
  seams(
    b,
    keel,
    [
      [14.6, 1.4],
      [14.6, 4.8],
    ],
    w,
  );
  seams(
    b,
    keel,
    [
      [19, 0.3],
      [14.6, 1.4],
      [-2.6, 1.4],
      [-3.2, 2],
    ],
    w,
  );
  seams(
    b,
    top,
    [
      [4.6, 1.5],
      [0.4, 1.9],
      [-3.2, 2.2],
      [-13.8, 2.2],
    ],
    w,
  );
  for (const s of sides) {
    for (const [x, y] of [
      [14.4, 1.3],
      [9.2, 1.2],
      [-7.4, 2.6],
      [-10.2, 2.6],
    ])
      hatch(b, top, x, s * y, 0.9, 0.7);
    hatch(b, keel, -6.4, s * 4.2, 2, 1.4);
    hatch(b, keel, 12.4, s * 3.4, 1.6, 1);
    // Clear of the crease at 3.2, where the armor spans it and would cover them.
    numerals(b, { z }, '58', [13, s * 4.72], 1.15, s, pale, 0.05);
    numerals(b, { z, face: -1 }, '58', [-9.6, s * 2.1], 1.2, -s, pale, 0.06);
  }

  bridge(b, fine);

  // Docking collar on her back, abaft the bridge, with guide lamps round it.
  const dock = z(-9.6, 0, 1);
  spin(
    b,
    [-9.6, 0, dock],
    [
      [1.16, -0.4],
      [1.12, 0.34],
      [1.12, 0.34],
      [1.02, 0.42],
      [0.84, 0.42],
      [0.84, 0.42],
      [0.78, 0.2],
      [0.78, 0.2],
      [0.3, 0.2],
      [0.3, 0.2],
      [0, 0.24],
    ],
    (k, i) =>
      k < 2 ? lead : k < 5 ? (i % 6 < 3 ? mustard : black) : k < 7 ? pitch : k < 9 ? (i % 6 ? steel : black) : silver,
    { axis: 'z', n: 36 },
  );
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * (2 * i + 1)) / 4;
    lamp(b, [-9.6 + 1.32 * Math.cos(a), 1.32 * Math.sin(a), dock + 0.06], 0.16, 0.16, 0.14, 0x3dff9a, 1.8);
  }

  // Two quad turrets on the neck, each on a sponson, trained a little outboard.
  const quad = quadTurret();
  for (const s of sides) {
    const at: Vec3 = [2.2, s * 4.35, 1.02];
    spin(
      b,
      [at[0], at[1], -0.5],
      [
        [0, -1.24],
        [0.8, -1.12],
        [1.36, -0.66],
        [1.56, 0],
        [1.56, 0.6],
        [1.56, 0.6],
        [1.4, 0.72],
      ],
      (k) => (k > 3 ? mustard : lead),
      { axis: 'z', n: 32 },
    );
    block(b, at[0] - 0.2, s * 3.1, -0.3, 3.4, 1.9, 1.2, lead, { n: 24, round: 4 });
    b.graft(quad, stand(at, s * 0.3));
  }
  // Eight twin mounts cover every side: head and haunches, back and belly.
  const point = pointMount();
  for (const s of sides)
    for (const [x, y, yaw] of [
      [18.2, 1.5, 0.3],
      [-12.4, 4.5, 2.6],
    ])
      for (const face of [1, -1] as const) b.graft(point, stand([x, s * y, z(x, y, face)], s * yaw, face < 0));

  // A chin of sensors under the head, and the eye of the fire control above it.
  block(b, 20.2, 0, -1.16, 2, 1.5, 0.5, navy, { n: 24, round: 3 });
  for (const y of [-0.45, 0, 0.45])
    spin(
      b,
      [21.12, y, -1.16],
      [
        [0.17, 0],
        [0.17, 0.12],
        [0.17, 0.12],
        [0.11, 0.17],
        [0, 0.19],
      ],
      (k) => (k < 2 ? silver : y ? 0x1f6f9c : 0xc24d2a),
      { n: 14, glow: (k) => (k < 2 ? 0 : 0.6) },
    );

  for (const s of sides) {
    // Torpedo cannons, one over the other in each cheek: a deep dark well, a
    // heavy shroud and a bore as wide as a hatch.
    for (const [x, y, up] of plan.guns.filter((g) => Math.sign(g[1]) === s)) {
      spin(
        b,
        [x, y, up],
        [
          [0.74, -1.6],
          [0.74, 0.5],
          [0.74, 0.5],
          [0.66, 0.62],
          [0.56, 0.62],
          [0.56, 0.62],
          [0.54, -0.1],
        ],
        (k) => (k < 2 ? lead : k < 5 ? mustard : black),
        { n: 24 },
      );
      barrel(b, [x - 0.3, y, up], gunLength + 0.3, 0.33, { band: mustard, sleeve: pitch, bore: 0xff9a5c, n: 24 });
    }
    // Ports along her decks, in short runs with dark ones among them.
    for (const [x0, n, up] of [
      [12.2, 6, 0.72],
      [-4.4, 5, 0.6],
    ])
      for (let i = 0; i < n; i++) {
        const x = x0 - i * 0.72;
        const out = edgeAt(x, up);
        block(b, x, s * (out - 0.02), up, 0.34, 0.14, 0.22, (i * 7 + n) % 4 ? lit : navy, {
          n: 8,
          round: 3,
          glow: (i * 7 + n) % 4 ? 1 : 0,
        });
      }
    // Engines: a great one in each haunch and a lesser one inboard of it.
    nozzle(b, [-14.96, s * 4.5, 0], 1.84, -19.5, { collar: mustard, petal: lead, n: 36, fire: 0x2f8dff });
    nozzle(b, [-14.96, s * 1.42, -0.1], 1.12, -17.8, { collar: lead, petal: pitch, n: 28, fire: 0x2f8dff });
    // A radiator stands on each haunch, hot along its edge.
    wing(
      b,
      [
        { le: [-6.4, s * 5.1, 1.8], te: [-13.4, s * 5.1, 1.8], t: 0.36 },
        { le: [-8.6, s * 5.9, 3.2], te: [-14.2, s * 5.9, 3.2], t: 0.26 },
        { le: [-10.6, s * 6.5, 4.4], te: [-14.8, s * 6.5, 4.4], t: 0.14 },
      ],
      (span, chord) =>
        span > 0.9
          ? mustard
          : chord < 0.06
            ? pale
            : chord > 0.2 && chord < 0.86 && span > 0.12
              ? Math.floor(chord * 22) % 2
                ? pitch
                : 0x7c3a2c
              : storm,
      { m: 26, cut: 0.5, tip: 0.1 },
    );
    // A keel fin under each haunch is also a leg when she lands.
    wing(
      b,
      [
        { le: [-7.4, s * 4.9, -1.7], te: [-12.4, s * 4.9, -1.7], t: 0.5 },
        { le: [-9.4, s * 5.5, -3.3], te: [-12.6, s * 5.5, -3.3], t: 0.3 },
      ],
      (span, chord) => (span > 0.86 ? mustard : chord < 0.08 ? pale : lead),
      { m: 16, cut: 0.3, tip: 0.06 },
    );
    block(b, -11, s * 5.52, -3.42, 2.8, 0.7, 0.22, pitch, { n: 16, round: 4 });
    // Turning jets in pairs, fore and aft.
    for (const [x, y] of [
      [16.6, 3.6],
      [-13.2, 3.4],
    ]) {
      jet(b, [x, s * y, z(x, y, 1)], 'z', 1, 0.24);
      jet(b, [x, s * y, z(x, y, -1)], 'z', -1, 0.24);
    }
    for (const x of [15.6, 15]) jet(b, [x, s * 5.46, 0], 'y', s, 0.2);
    lamp(b, [-9.6, s * 6.98, 0], 1.2, 0.12, 0.16, s > 0 ? red : 0x3dff9a, 2);
    lamp(b, [10.4, s * 5.02, 0], 1.4, 0.08, 0.1, ice, 1.1);
    lamp(b, [-13.2, s * 6.68, 0], 1, 0.08, 0.1, ice, 1.1);
    // Pipes and boxes along the spine, where the crew can reach them.
    if (fine) {
      block(b, -12.4, s * 1.3, z(-12.4, 1.3, 1) + 0.06, 3, 0.18, 0.2, steel, { n: 8 });
      block(b, 3.4, s * 1.5, z(3.4, 1.5, 1) + 0.04, 1.5, 0.5, 0.3, lead, { n: 12 });
      for (let i = 0; i < 3; i++)
        block(b, -6.2 + i * 0.9, s * 2.1, z(-6.2 + i * 0.9, 2.1, 1) + 0.05, 0.6, 0.5, 0.26, i % 2 ? pitch : lead, {
          n: 12,
        });
    }
  }
  // The forward leg, folded flat under the neck.
  block(b, 15.9, 0, z(15.9, 0, -1) - 0.02, 1.8, 0.9, 0.2, pitch, { n: 16, round: 5 });
}

/** How far out the skin stands at a station and a height above the waterline. */
function edgeAt(x: number, up: number) {
  let low = 0,
    high = cobraSkin.half(x);
  // Walk in from the edge to the first place that is high enough.
  for (let y = high; y > 0; y -= 0.05)
    if (cobraSkin.z(x, y, 1) >= up) {
      low = y;
      break;
    }
  high = low + 0.05;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (cobraSkin.z(x, mid, 1) >= up) low = mid;
    else high = mid;
  }
  return low;
}

// The bridge: a raked band of windows round a watch of six, under a roof with
// her masts on it. It is turned level by level, each level one outline.
function bridge(b: HullBuilder, fine: boolean) {
  const n = Math.max(16, 4 * Math.round(14 * Math.min(1, level() * 1.2))),
    at: Vec3 = [-2.4, 0, 3.9];
  const outline = (height: number, k: number, lean = 0): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n,
        c = Math.cos(a),
        q = Math.sin(a),
        bend = (v: number, p: number) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / p));
      return [at[0] + lean + k * (c > 0 ? 2.7 : 2.9) * bend(c, 2.5), k * 1.72 * bend(q, 2.7), at[2] + height];
    });
  const levels: [number, number, number][] = [
    [-0.2, 1.06, 0],
    [0.62, 1.02, 0],
    [0.62, 1.02, 0],
    [0.74, 1.05, 0],
    [0.74, 1.05, 0],
    [1.3, 0.95, -0.12],
    [1.3, 0.95, -0.12],
    [1.36, 1, -0.1],
    [1.48, 0.98, -0.12],
    [1.48, 0.98, -0.12],
    [1.66, 0.8, -0.16],
    [1.74, 0.5, -0.2],
    [1.76, 0.001, -0.2],
  ];
  // Windows look ahead and to both sides. The after part of the band is plated.
  const window = (i: number) => Math.cos((2 * Math.PI * (i + 0.5)) / n) > -0.25;
  b.shell(
    levels.map(([h, k, lean]) => outline(h, k, lean)),
    (j, i) =>
      j < 2
        ? storm
        : j < 4
          ? mustard
          : j < 6
            ? !window(i)
              ? lead
              : i % 4 === 3
                ? pitch
                : i % 8 < 4
                  ? lit
                  : 0xbfe6f5
            : j < 9
              ? pitch
              : storm,
    { glow: (j, i) => (j === 4 && window(i) && i % 4 !== 3 ? 0.62 : 0) },
  );
  // Wings of the bridge, for looking down her sides.
  for (const s of sides) {
    block(b, -1.7, s * 1.96, 4.72, 1.1, 0.72, 0.5, storm, { n: 16, round: 4 });
    block(b, -1.56, s * 2.3, 4.78, 0.7, 0.1, 0.24, lit, { n: 12, glow: 0.8 });
  }
  // Masts: a search array on a pillar, two whips and a dish that looks aft.
  spin(
    b,
    [-3.4, 0, 5.5],
    [
      [0.2, 0],
      [0.16, 0.9],
      [0.16, 0.9],
      [0.1, 0.95],
    ],
    lead,
    { axis: 'z', n: 12 },
  );
  block(b, -3.3, 0, 6.5, 0.24, 2, 0.34, pitch, { n: 12 });
  block(b, -3.16, 0, 6.5, 0.05, 1.8, 0.22, mustard, { n: 8 });
  lamp(b, [-3.4, 0, 6.76], 0.14, 0.14, 0.14, red, 1.8);
  spin(
    b,
    [-4.7, 0, 5.5],
    [
      [0.34, 0],
      [0.34, 0.14],
      [0.3, 0.3],
      [0.18, 0.42],
      [0, 0.46],
    ],
    pale,
    { axis: 'z', n: 20 },
  );
  if (fine)
    for (const s of sides)
      spin(
        b,
        [-4.4, s * 0.9, 5.4],
        [
          [0.05, 0],
          [0.035, 1],
          [0.012, 1.7],
        ],
        silver,
        { axis: 'z', n: 8 },
      );
}
