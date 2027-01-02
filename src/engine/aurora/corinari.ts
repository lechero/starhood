import type { Vec3 } from '../../lib/astro/kepler';
import { shutDoors } from '../craft/bay-kit';
import {
  barrel,
  blended,
  cockpit,
  decals,
  duct,
  hatch,
  jet,
  lamp,
  lay,
  nozzle,
  numerals,
  openBay,
  openCockpit,
  openDuct,
  roundel,
  seam,
  seams,
  sides,
  type Cockpit,
} from '../craft/others-kit';
import { corinari as plan } from '../craft/plans/corinari';
import { gunLength } from '../gun-points';
import { black, HullBuilder, ice, navy, red, silver, slate, steel } from './mesh';
import { block, body, coarse, foil, level, spin, wing, type Rib } from './surfaces';

// The Corinari, the strike fighter of Aurora's allies from Corinair. The name
// is from the books and the shape is Starhood's own: an axe. The haft is a flat-nosed fuselage that
// spreads into one skin with the engines. Her wings sweep forward to two gun
// pods, and each pod stands between an upper and a lower blade. The engines,
// the guns and the catapult shoes stand where Aurora's tubes expect them.
const bone = 0xd9d2c0,
  ash = 0x8d9297,
  coal = 0x30353d,
  marigold = 0xf0a11f,
  ember = 0x9c3d1c;

/** Her skin: the fuselage, the two engines, the spine and the shoulders that join them. */
export const corinariSkin = blended([
  {
    crown: 2.3,
    belly: 4.4,
    knots: [
      [-5.6, 0.62, 0.46, 0.56],
      [-4.4, 0.92, 0.72, 0.92],
      [-3, 1.1, 0.86, 1.04],
      [0, 1.14, 0.88, 1.04],
      [1.9, 1, 0.84, 1.02],
      [3.5, 0.74, 0.7, 0.72],
      [5.2, 0.62, 0.45, 0.5],
      [6.6, 0.5, 0.24, 0.3],
      [7.5, 0.36, 0.09, 0.14],
      [7.84, 0.2, 0.02, 0.03],
    ],
  },
  {
    y: 1.72,
    crown: 2.1,
    belly: 2.3,
    knots: [
      [-5.6, 0.94, 0.94, 0.94],
      [-4.5, 1.05, 1.04, 1],
      [-3, 1.1, 1.08, 1.03],
      [-1.2, 1.04, 0.94, 0.98],
      [0.4, 0.86, 0.58, 0.86],
      [1.5, 0.6, 0.16, 0.5],
      [2.1, 0.4, 0, 0.1],
    ],
  },
  {
    crown: 2.6,
    knots: [
      [-5.6, 0.16, 0.5, 0],
      [-4.6, 0.3, 0.98, 0],
      [-2.4, 0.46, 1.3, 0],
      [0.2, 0.56, 1.44, 0],
      [1.6, 0.6, 1.24, 0],
      [3, 0.56, 0.9, 0],
      [4.6, 0.36, 0.5, 0],
      [6, 0.16, 0, 0],
    ],
  },
  {
    crown: 2,
    belly: 2,
    knots: [
      [-5.6, 2.68, 0.1, 0.1],
      [-3.4, 2.96, 0.2, 0.18],
      [-0.6, 2.96, 0.24, 0.2],
      [1, 2.66, 0.22, 0.16],
      [2.2, 2.1, 0.18, 0.1],
      [3, 1.3, 0.13, 0.06],
      [3.5, 0.78, 0.08, 0.04],
    ],
  },
]);

const pit: Cockpit = {
  canopy: [
    [-0.1, 0, 0, 1.38],
    [0.7, 0.4, 0.3, 1.16],
    [1.5, 0.5, 0.56, 0.98],
    [2.5, 0.52, 0.6, 0.82],
    [3.5, 0.42, 0.4, 0.68],
    [4.5, 0.06, 0.02, 0.5],
  ],
  clear: [1.1, 4.3],
  bows: [2.1, 3.35],
  seats: [[2.05, 0]],
  floor: 0.12,
  scale: 1.3,
  trim: bone,
  frame: coal,
  helmet: marigold,
};

const podKnots = [
  [-2.5, 0.16, 0.2, -0.04],
  [-1.5, 0.34, 0.42, -0.28],
  [0.2, 0.43, 0.52, -0.38],
  [1.8, 0.44, 0.53, -0.38],
  [2.9, 0.34, 0.42, -0.27],
];

/** The Corinari fighter. A parked row asks for a coarser build: see surfaces.ts. */
export function corinariGeometry(detail = 1, openBays = false) {
  return coarse(detail, () => airframe(openBays));
}

function airframe(openBays: boolean) {
  const b = new HullBuilder(),
    fine = level() >= 0.6;
  const top = { z: corinariSkin.z },
    belly = { z: corinariSkin.z, face: -1 as const };
  lay(b, corinariSkin, (x, _, up) => (x > 6.9 ? marigold : x > 6.78 ? coal : up ? bone : x > 5.2 ? ash : coal), {
    n: 120,
    step: 0.22,
    at: [5.2, 6.78, 6.9],
    aft: black,
    fore: marigold,
  });
  openCockpit(b, pit);
  for (const s of sides) openDuct(b, [1.5, s * 1.72, -0.48], 0.9, 0.72, 1.6);
  if (openBays) for (const bay of plan.bays) openBay(b, bay);
  else for (const bay of plan.bays) shutDoors(b, bay);

  cockpit(b, pit);

  // The axe head in paint: a marigold blade across each shoulder, edged in
  // ember, and a dark glare panel ahead of the windscreen.
  decals(
    b,
    top,
    [
      [-0.9, 1.05],
      [0.15, 1.0],
      [-1.1, 2.9],
      [-2.5, 2.9],
    ],
    marigold,
  );
  decals(
    b,
    top,
    [
      [-1.14, 1.05],
      [-0.9, 1.05],
      [-2.5, 2.9],
      [-2.8, 2.9],
    ],
    ember,
  );
  decals(
    b,
    top,
    [
      [4.62, 0.02],
      [6.72, 0.02],
      [6.72, 0.17],
      [4.62, 0.34],
    ],
    coal,
  );
  decals(
    b,
    top,
    [
      [4.62, 0.36],
      [6.72, 0.19],
      [6.72, 0.23],
      [4.62, 0.41],
    ],
    marigold,
  );
  // The engine bays: bare metal over the hot section, with cooling slots.
  decals(
    b,
    top,
    [
      [-5.58, 1.0],
      [-4.62, 1.0],
      [-4.62, 2.46],
      [-5.58, 2.46],
    ],
    ash,
  );
  for (const x of [-5.36, -5.14, -4.92])
    decals(
      b,
      top,
      [
        [x, 1.3],
        [x + 0.11, 1.3],
        [x + 0.11, 2.14],
        [x, 2.14],
      ],
      black,
      { lift: 0.018 },
    );
  // Plates: across the hull, along the engines and round the covers.
  for (const x of [5.2, 4.55])
    seam(b, top, [
      [x, -0.58],
      [x, 0.58],
    ]);
  for (const x of [-0.35, -2.9, -4.6]) {
    seams(b, top, [
      [x, 0.5],
      [x, 2.9],
    ]);
    seams(b, belly, [
      [x, 1.15],
      [x, 2.9],
    ]);
  }
  seams(b, top, [
    [0.6, 0.62],
    [-4.6, 0.62],
  ]);
  seams(b, top, [
    [1.5, 1.2],
    [0.4, 1.3],
    [-4.6, 1.3],
  ]);
  seams(b, top, [
    [1.9, 2.0],
    [-0.35, 2.5],
    [-4.6, 2.5],
  ]);
  for (const s of sides) {
    hatch(b, top, -3.7, s * 1.9, 0.9, 0.62);
    hatch(b, top, -1.7, s * 0.86, 0.7, 0.36);
    hatch(b, top, 4.9, s * 0.36, 0.42, 0.2);
    hatch(b, belly, 0.9, s * 0.76, 0.6, 0.3);
    numerals(b, top, '21', [0.75, s * 2.06], 0.44, s, coal);
    roundel(b, top, [-2.05, s * 1.86], 0.24, 0.34, coal);
    roundel(b, top, [-2.05, s * 1.86], 0.001, 0.13, marigold);
  }
  // Doors over the gear: one under the nose, and one under each engine.
  seam(b, belly, [
    [2.7, -0.3],
    [4, -0.3],
    [4, 0.3],
    [2.7, 0.3],
    [2.7, -0.3],
  ]);
  seam(b, belly, [
    [2.7, 0],
    [4, 0],
  ]);
  seams(b, belly, [
    [-3.7, 1.42],
    [-2.3, 1.42],
    [-2.3, 2.06],
    [-3.7, 2.06],
    [-3.7, 1.42],
  ]);
  // A sensor window under the nose, and the aerials.
  block(b, 5.9, 0, -0.38, 0.62, 0.3, 0.2, navy, { n: 12, round: 2.6 });
  lamp(b, [6.12, 0, -0.42], 0.22, 0.2, 0.14, 0x1f6f9c, 0.35);
  wing(
    b,
    [
      { le: [-0.9, 0, 1.36], te: [-1.5, 0, 1.36], t: 0.05 },
      { le: [-1.24, 0, 1.78], te: [-1.56, 0, 1.78], t: 0.03 },
    ],
    coal,
    { up: [0, 1, 0], m: 4, tip: 0.02 },
  );
  // Louvres over the reactor, along the spine.
  for (let i = 0; i < 5; i++) {
    const x = -2.1 - i * 0.42;
    block(b, x, 0, corinariSkin.z(x, 0, 1) + 0.01, 0.2, 0.54, 0.1, i % 2 ? steel : slate, { n: 8 });
  }
  lamp(b, [-0.35, 0, 1.46], 0.2, 0.13, 0.12, ice, 1.3);
  // The tail between the engines: a faired boom with the fuel port and a white lamp.
  body(
    b,
    [
      [-6.3, 0.14, 0.16, -0.12],
      [-5.9, 0.34, 0.32, -0.34],
      [-5.4, 0.5, 0.42, -0.5],
    ],
    (_, up) => (up > 0.5 ? ash : coal),
    { n: 16, step: 0.2, aft: 0.1 },
  );
  lamp(b, [-6.36, 0, 0.02], 0.1, 0.12, 0.12, 0xe7fbff, 1.5);

  for (const s of sides) {
    const y = s * 1.72;
    // The intake hangs under the shoulder, which feeds it clean flow. Its
    // trunk runs back into the skin of the engine.
    const trunk = body(
      b,
      [
        [-1.5, 0.66, -0.1, -0.94],
        [0, 0.6, -0.06, -0.96],
        [1.5, 0.54, -0.05, -0.92],
      ],
      (_, up) => (up < 0.34 ? coal : bone),
      { y, n: 32, crown: 4.4, step: 0.4 },
    );
    duct(b, trunk.rings.at(-1)!, { lead: ([, , z]) => 0.62 * ((z + 0.95) / 0.9), depth: 1.5, lip: marigold });
    // A splitter keeps the slow air of the fuselage out of the duct.
    block(b, 1.5, s * 1.13, -0.46, 1.1, 0.05, 0.84, steel, { n: 8 });
    nozzle(b, [-5.56, y, 0], 0.9, -6.475, { collar: marigold, petal: slate });
    // The after bulkhead shows a ring of ribs round each engine.
    if (fine)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        block(b, -5.63, y + 0.9 * Math.cos(a), 0.9 * Math.sin(a), 0.1, 0.1, 0.1, steel, { n: 8 });
      }

    // Canard: a short blade beside the cockpit.
    wing(
      b,
      [
        { le: [5.35, s * 0.5, 0.06], te: [4, s * 0.58, 0.06], t: 0.13 },
        { le: [4.5, s * 1.5, 0.16], te: [3.86, s * 1.5, 0.16], t: 0.08 },
        { le: [4.1, s * 1.98, 0.21], te: [3.74, s * 1.98, 0.21], t: 0.05 },
      ],
      (span, chord) => (span > 0.8 ? marigold : chord < 0.08 ? coal : chord > 0.74 ? ash : bone),
      { up: [0, 0, 1], m: 9, cut: 0.2, tip: 0.05 },
    );

    // Wing: swept forward from deep in the shoulder out to the gun pod.
    const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
      le: [le, s * out, z],
      te: [te, s * out, z],
      t,
    });
    const ribs = [
      at(2.3, 0.5, -4.9, 0.02, 0.42),
      at(2.9, 0.82, -3.75, 0.05, 0.36),
      at(3.4, 1.36, -2.55, 0.08, 0.3),
      at(4, 2.2, -1.5, 0.1, 0.24),
    ];
    wing(b, ribs, (_, chord, upper) => (chord < 0.06 ? coal : !upper ? coal : chord > 0.76 ? ash : bone), {
      up: [0, 0, 1],
      m: 14,
      cut: 0.16,
      tip: 0,
    });
    const chordAt = (out: number) => {
      let i = 1;
      while (i < ribs.length - 1 && Math.abs(ribs[i].le[1]) < out) i++;
      const [a, c] = [ribs[i - 1], ribs[i]],
        u = (out - Math.abs(a.le[1])) / (Math.abs(c.le[1]) - Math.abs(a.le[1]));
      const mix = (p: number, q: number) => p + (q - p) * u;
      return { le: mix(a.le[0], c.le[0]), te: mix(a.te[0], c.te[0]), z: mix(a.le[2], c.le[2]), t: mix(a.t, c.t) };
    };
    const camber = {
      z: (x: number, out: number) => {
        const { le, te, z, t } = chordAt(Math.abs(out));
        return z + t * foil(Math.min(1, Math.max(0, (le - x) / (le - te))));
      },
    };
    // The blade runs on over the wing, and the flap has a joint of its own.
    const spot = (out: number, c: number): [number, number] => {
      const { le, te } = chordAt(out);
      return [le + (te - le) * c, s * out];
    };
    seam(b, camber, [spot(3.0, 0.76), spot(3.25, 0.76), spot(3.5, 0.76)]);
    seam(b, camber, [spot(3.28, 0.06), spot(3.28, 0.5), spot(3.28, 0.99)]);
    for (const c of [0.3, 0.37]) seam(b, camber, [spot(3.0, c), spot(3.55, c)], 0.05, c < 0.35 ? marigold : ember);

    // The gun pod, and the blades above and below it: the head of the axe.
    const py = s * 4;
    const pod = body(b, podKnots, (x, up) => (x > 2.42 ? coal : x > 2.3 ? marigold : up < 0.3 ? coal : bone), {
      y: py,
      n: 28,
      crown: 2.3,
      step: 0.24,
      aft: 0.4,
      capFore: black,
    });
    void pod;
    const blade = (z0: number, z1: number, tip: number, paint: number) =>
      wing(
        b,
        [
          { le: [1.5, py, z0], te: [-2.1, py, z0], t: 0.2 },
          { le: [1.66, py, z0 + (z1 - z0) * 0.5], te: [-1.5, py, z0 + (z1 - z0) * 0.5], t: 0.14 },
          { le: [1.2 + tip, py, z1], te: [-1.5, py, z1], t: 0.06 },
        ],
        (span, chord) => (span > 0.72 ? marigold : chord < 0.07 ? silver : paint),
        { up: [0, 1, 0], m: 12, cut: 0.14, tip: 0.05 },
      );
    blade(0.3, 1.22, 0, bone);
    blade(-0.2, -1.05, -0.3, coal);
    for (const dz of [0.13, -0.13])
      barrel(b, [3.37 - 0.5, py, 0.08 + dz], gunLength + 0.5, 0.088, { band: ember, n: 12 });
    block(b, 2.9, py, 0.08, 0.6, 0.5, 0.56, coal, { n: 16, round: 3 });
    block(b, 4.2, py, 0.08, 0.12, 0.26, 0.46, steel, { n: 8 });
    // One brake holds both muzzles, so a shot leaves on the line of the pod.
    block(b, 3.26 + gunLength, py, 0.08, 0.2, 0.28, 0.54, ember, { n: 16, round: 3.4 });
    for (const dz of [0.13, -0.13])
      spin(
        b,
        [3.37 + gunLength, py, 0.08 + dz],
        [
          [0.1, -0.03],
          [0.1, 0.006],
          [0.1, 0.006],
          [0.07, 0.006],
          [0.07, 0.006],
          [0, 0.002],
        ],
        (k) => (k < 3 ? silver : ice),
        { n: 12, glow: (k) => (k < 3 ? 0 : 1.9) },
      );
    lamp(b, [-2.86, py, 0.08], 0.16, 0.16, 0.14, s > 0 ? red : 0x3dff9a, 2);
    lamp(b, [0.9, s * 4.43, 0.1], 0.9, 0.05, 0.08, ice, 1.3);

    // Canted tail fins with cropped tips, and a rudder joint.
    wing(
      b,
      [
        { le: [-1.9, s * 1.96, 0.6], te: [-5.3, s * 1.96, 0.6], t: 0.3 },
        { le: [-3.1, s * 2.36, 1.7], te: [-5.6, s * 2.36, 1.7], t: 0.2 },
        { le: [-4.05, s * 2.72, 2.72], te: [-5.86, s * 2.72, 2.72], t: 0.1 },
      ],
      (span, chord) =>
        span > 0.86
          ? marigold
          : span > 0.8
            ? ember
            : chord < 0.07
              ? coal
              : chord > 0.68 && chord < 0.72
                ? coal
                : chord > 0.72
                  ? ash
                  : bone,
      { m: 16, cut: 0.14, tip: 0.05 },
    );
    lamp(b, [-5.5, s * 2.76, 2.76], 0.34, 0.07, 0.07, ice, 1.5);

    // Turning jets stand where their flares are drawn.
    jet(b, [-2.5, y, corinariSkin.z(-2.5, y, 1)], 'z', 1);
    jet(b, [-2.16, y, corinariSkin.z(-2.16, y, -1)], 'z', -1);
    jet(b, [-1.55, s * 2.98, 0.16], 'y', s, 0.09);
    jet(b, [3.54, s * 0.8, -0.16], 'x', 1, 0.09);
    block(b, 3.3, s * 0.78, -0.16, 0.44, 0.2, 0.2, coal, { n: 8 });
    // Formation strips.
    const strip: [Vec3, number][] = [
      [[4.1, s * 0.69, 0.1], 0.6],
      [[-3.9, s * 2.9, 0.05], 0.8],
    ];
    for (const [p, l] of strip) lamp(b, p, l, 0.05, 0.08, ice, 1.1);
  }
  return b.geometry();
}
