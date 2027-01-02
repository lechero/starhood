import type { Vec3 } from '../../lib/astro/kepler';
import { shutDoors } from '../craft/bay-kit';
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
  nozzle,
  numerals,
  openBay,
  openCockpit,
  openDuct,
  seam,
  seams,
  sides,
  type Cockpit,
} from '../craft/others-kit';
import { takaran as plan } from '../craft/plans/takaran';
import { gunLength } from '../gun-points';
import { black, HullBuilder, ice, navy, red, silver, slate, steel } from './mesh';
import { block, body, coarse, level, wing } from './surfaces';

// The Takaran, an interceptor. The name is from the books and the shape is
// Starhood's own: a blade. Needle, body, engines and wing are one skin, and its
// edge runs from the nose to the wing tip in a single curve. She breathes
// over her back, carries a lance in the root of each wing, and stands on one
// swept fin. The engines, the guns and the catapult shoes stand where
// Aurora's tubes expect them.
const indigo = 0x3d4684,
  dusk = 0x272c52,
  platinum = 0xb9c0cf,
  mint = 0x35d0b4,
  rose = 0xd4567c;

/** Her skin: the needle, the two engines, the spine and the wing. */
export const takaranSkin = blended(
  [
    {
      crown: 2.2,
      belly: 4,
      knots: [
        [-5.6, 0.46, 0.4, 0.5],
        [-4, 0.72, 0.6, 0.82],
        [-2.4, 0.84, 0.66, 0.92],
        [0.6, 0.82, 0.66, 0.92],
        [2, 0.7, 0.62, 0.82],
        [3.6, 0.55, 0.5, 0.58],
        [5, 0.38, 0.33, 0.37],
        [6.4, 0.21, 0.17, 0.18],
        [7.2, 0.1, 0.08, 0.08],
        [7.5, 0.045, 0.04, 0.04],
        [8, 0.018, 0.016, 0.016],
      ],
    },
    {
      y: 1.72,
      crown: 2.1,
      belly: 2.2,
      knots: [
        [-5.6, 0.92, 0.9, 0.9],
        [-4.4, 1.04, 1.02, 0.99],
        [-2.8, 1.06, 1.02, 1],
        [-1.4, 0.98, 0.76, 0.9],
        [-0.4, 0.84, 0.36, 0.7],
        [0.6, 0.6, 0.04, 0.4],
        [1.8, 0.34, 0, 0.06],
      ],
    },
    {
      crown: 2.4,
      knots: [
        [-5.6, 0.14, 0.6, 0],
        [-3.6, 0.28, 0.98, 0],
        [-1.6, 0.42, 1.14, 0],
        [0.2, 0.52, 1.14, 0],
        [1.8, 0.52, 0.86, 0],
        [3.2, 0.42, 0.62, 0],
        [4.6, 0.22, 0.34, 0],
        [5.8, 0.1, 0, 0],
      ],
    },
    {
      crown: 1.35,
      belly: 1.5,
      knots: [
        [-5.6, 4.46, 0.05, 0.05],
        [-4.2, 4.4, 0.17, 0.13],
        [-2.8, 4.12, 0.24, 0.18],
        [-1.4, 3.62, 0.27, 0.2],
        [0, 2.86, 0.26, 0.19],
        [1.2, 2.08, 0.23, 0.16],
        [2.4, 1.42, 0.18, 0.13],
        [3.6, 0.95, 0.13, 0.09],
        [5, 0.56, 0.08, 0.05],
        [6.2, 0.25, 0.03, 0.02],
      ],
    },
  ],
  0,
  3.2,
);

const pit: Cockpit = {
  canopy: [
    [-1.1, 0, 0, 1.16],
    [-0.2, 0.36, 0.24, 1.02],
    [0.7, 0.44, 0.42, 0.86],
    [1.8, 0.45, 0.47, 0.72],
    [2.9, 0.34, 0.33, 0.58],
    [3.9, 0.05, 0.02, 0.42],
  ],
  clear: [0.35, 3.7],
  bows: [2.4],
  seats: [[1.4, 0]],
  floor: 0,
  scale: 1.2,
  trim: indigo,
  frame: dusk,
  helmet: platinum,
  spine: true,
};

/** The Takaran fighter. A parked row asks for a coarser build: see surfaces.ts. */
export function takaranGeometry(detail = 1, openBays = false) {
  return coarse(detail, () => airframe(openBays));
}

function airframe(openBays: boolean) {
  const b = new HullBuilder(),
    fine = level() >= 0.6;
  const { z, half } = takaranSkin,
    top = { z },
    belly = { z, face: -1 as const };
  lay(
    b,
    takaranSkin,
    (x, _, up) => (x > 5.9 ? (x > 7.2 ? steel : platinum) : x > 5.78 ? mint : up ? indigo : platinum),
    {
      n: 128,
      step: 0.22,
      at: [5.78, 5.9, 7.2],
      aft: black,
      fore: steel,
    },
  );
  openCockpit(b, pit);
  for (const s of sides) openDuct(b, [0.45, s * 1.2, 0.58], 0.86, 0.6, 1);
  if (openBays) for (const bay of plan.bays) openBay(b, bay);
  else for (const bay of plan.bays) shutDoors(b, bay);
  cockpit(b, pit);

  // A line of mint keeps one distance from the edge all the way to the tip,
  // with the bare metal of the leading edge outside it.
  const edging = (x0: number, x1: number, near: number, far: number, paint: number, on = top) => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.34));
    for (let i = 0; i < n; i++) {
      const [p, q] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
      decals(
        b,
        on,
        [
          [p, half(p) - far],
          [q, half(q) - far],
          [q, half(q) - near],
          [p, half(p) - near],
        ],
        paint,
      );
    }
  };
  edging(-5.3, 4.9, 0.03, 0.2, platinum);
  edging(-5.3, 4.9, 0.2, 0.26, mint);
  edging(-5.3, 3.2, 0.03, 0.2, dusk, belly);
  // A pale blade across each wing, with a rose edge. The after end is square to the flaps.
  decals(
    b,
    top,
    [
      [-1.5, 2.78],
      [-0.9, 2.78],
      [-4.6, 4.0],
      [-4.6, 3.6],
    ],
    platinum,
  );
  decals(
    b,
    top,
    [
      [-0.9, 2.78],
      [-0.72, 2.78],
      [-4.6, 4.06],
      [-4.6, 4.0],
    ],
    rose,
  );
  // Glare panel ahead of the windscreen.
  decal(
    b,
    top,
    [
      [3.95, -0.2],
      [5.7, -0.1],
      [5.7, 0.1],
      [3.95, 0.2],
    ],
    dusk,
  );
  // Hot metal over the engines, and slots between the plates.
  decals(
    b,
    top,
    [
      [-5.58, 0.98],
      [-4.7, 0.98],
      [-4.7, 2.44],
      [-5.58, 2.44],
    ],
    steel,
  );
  for (const x of [-5.4, -5.2, -5.0, -4.8])
    decals(
      b,
      top,
      [
        [x, 1.34],
        [x + 0.08, 1.34],
        [x + 0.08, 2.1],
        [x, 2.1],
      ],
      black,
      { lift: 0.018 },
    );
  seams(b, top, [
    [-1.2, 2.66],
    [-4.6, 2.66],
    [-4.6, 4.2],
  ]);
  seams(b, top, [
    [0.5, 2.2],
    [-1.2, 2.66],
    [-1.2, 3.4],
  ]);
  for (const x of [-2.9, -3.8])
    seams(b, top, [
      [x, 0.5],
      [x, 2.66],
    ]);
  for (const x of [5.1, 4.5])
    seam(b, top, [
      [x, -half(x) + 0.06],
      [x, half(x) - 0.06],
    ]);
  seams(b, top, [
    [-2.1, 1.1],
    [-4.6, 1.1],
  ]);
  for (const s of sides) {
    hatch(b, top, -3.35, s * 1.86, 0.7, 0.6);
    hatch(b, top, 1.7, s * 1.06, 0.66, 0.26);
    hatch(b, top, 3.9, s * 0.56, 0.5, 0.2);
    numerals(b, top, '07', [-3.95, s * 3.74], 0.27, s, dusk);
    hatch(b, belly, -3.9, s * 3.1, 0.8, 0.5);
    hatch(b, belly, 1.5, s * 0.5, 0.5, 0.26);
  }
  // Doors over the gear: one under the needle, and one under each engine.
  seam(b, belly, [
    [2.75, -0.26],
    [3.95, -0.26],
    [3.95, 0.26],
    [2.75, 0.26],
    [2.75, -0.26],
  ]);
  seam(b, belly, [
    [2.75, 0],
    [3.95, 0],
  ]);
  seams(b, belly, [
    [-3.7, 1.42],
    [-2.3, 1.42],
    [-2.3, 2.06],
    [-3.7, 2.06],
    [-3.7, 1.42],
  ]);
  seams(b, belly, [
    [-1.9, 2.96],
    [-4.6, 2.96],
    [-4.6, 4.2],
  ]);

  // One fin, swept in a curve like the wing, with its rudder and a lamp at the tip.
  wing(
    b,
    [
      { le: [-1.5, 0, 0.9], te: [-5.35, 0, 0.5], t: 0.3 },
      { le: [-2.95, 0, 1.4], te: [-5.6, 0, 1.2], t: 0.24 },
      { le: [-4.05, 0, 2], te: [-5.86, 0, 1.9], t: 0.16 },
      { le: [-4.95, 0, 2.66], te: [-6.2, 0, 2.62], t: 0.08 },
    ],
    (span, chord) =>
      span > 0.84
        ? mint
        : span > 0.79
          ? rose
          : chord < 0.06
            ? platinum
            : chord > 0.68 && chord < 0.71
              ? black
              : chord > 0.71
                ? dusk
                : indigo,
    { up: [0, 1, 0], m: 18, cut: 0.12, tip: 0.05 },
  );
  lamp(b, [-5.7, 0, 2.7], 0.5, 0.06, 0.06, ice, 1.6);
  lamp(b, [-1.35, 0, 1.2], 0.18, 0.11, 0.1, ice, 1.3);
  // The tail boom, with a white lamp at its end.
  body(
    b,
    [
      [-6.2, 0.1, 0.16, -0.06],
      [-5.8, 0.26, 0.34, -0.26],
      [-5.4, 0.38, 0.42, -0.44],
    ],
    dusk,
    { n: 16, step: 0.2, aft: 0.08 },
  );
  lamp(b, [-6.26, 0, 0.05], 0.08, 0.1, 0.1, 0xe7fbff, 1.5);
  // A blade aerial, and the eye of her sensor under the needle.
  wing(
    b,
    [
      { le: [1.95, 0, -0.78], te: [1.35, 0, -0.78], t: 0.05 },
      { le: [1.6, 0, -1.12], te: [1.28, 0, -1.12], t: 0.03 },
    ],
    dusk,
    { up: [0, 1, 0], m: 4, tip: 0.02 },
  );
  block(b, 5.3, 0, -0.34, 0.5, 0.2, 0.14, navy, { n: 12, round: 2.4 });
  lamp(b, [5.46, 0, -0.37], 0.2, 0.14, 0.1, 0x1f6f9c, 0.35);

  for (const s of sides) {
    const y = s * 1.72;
    // The intakes stand on her back, clear of anything the lances throw off.
    const trunk = body(
      b,
      [
        [-2.6, 0.44, 1.0, 0.5],
        [-1.4, 0.52, 1.06, 0.4],
        [-0.2, 0.54, 1.0, 0.24],
        [0.45, 0.52, 0.94, 0.22],
      ],
      (_, up) => (up > 0.5 ? indigo : dusk),
      { y: s * 1.2, n: 32, crown: 3.4, belly: 4.2, step: 0.2, aft: 0.3 },
    );
    duct(b, trunk.rings.at(-1)!, {
      lead: ([, py, pz]) => 0.5 * (1 - Math.min(1, Math.abs(py) - 0.68)) + 0.3 * (1 - (pz - 0.22) / 0.72),
      depth: 0.95,
      lip: mint,
    });
    // Vanes that bleed slow air off the top of the duct.
    for (let i = 0; i < 4; i++) block(b, -0.5 - i * 0.24, s * 1.2, 1.03, 0.1, 0.6, 0.05, i ? black : mint, { n: 8 });
    nozzle(b, [-5.56, y, 0], 0.87, -6.475, { collar: mint, petal: dusk, fire: 0x2a86ff });

    // The lance: a slim fairing in the wing root, and one long barrel out of it.
    body(
      b,
      [
        [-1.6, 0.1, 0.08, -0.16],
        [-0.2, 0.27, 0.22, -0.34],
        [1.4, 0.31, 0.27, -0.36],
        [2.5, 0.25, 0.2, -0.28],
      ],
      (x, up) => (x > 2.2 ? dusk : x > 2.08 ? mint : up > 0.5 ? indigo : platinum),
      { y, n: 24, crown: 2.1, step: 0.18, capFore: black },
    );
    barrel(b, [2.51 - 0.1, y, -0.04], gunLength + 0.1, 0.1, { band: rose, sleeve: dusk, n: 16 });
    // Cooling fins along the sleeve.
    if (fine)
      for (let i = 0; i < 4; i++) block(b, 2.72 + i * 0.2, y, -0.04, 0.05, 0.36, 0.36, silver, { n: 12, round: 2 });

    // Flaps: two to a side, the outer one longer, so that her tail is a fork.
    for (const [y0, y1, te0, te1] of [
      [2.74, 3.52, -6, -6.12],
      [3.56, 4.44, -6.14, -6.44],
    ])
      wing(
        b,
        [
          { le: [-5.5, s * y0, 0], te: [te0, s * y0, 0], t: 0.1 },
          { le: [-5.5, s * y1, 0], te: [te1, s * y1, 0], t: 0.09 },
        ],
        (_, chord, upper) => (chord > 0.9 ? mint : upper ? dusk : platinum),
        { up: [0, 0, 1], m: 8, cut: 0.3, tip: 0.02, root: dusk },
      );
    lamp(b, [-5, s * 4.45, 0.02], 0.7, 0.07, 0.07, s > 0 ? red : 0x3dff9a, 1.9);

    // A small keel fin under each engine steadies her when the nose is high.
    wing(
      b,
      [
        { le: [-2.9, s * 2.06, -0.7], te: [-5.1, s * 2.06, -0.7], t: 0.16 },
        { le: [-4.2, s * 2.56, -1.34], te: [-5.5, s * 2.56, -1.34], t: 0.07 },
      ],
      (span) => (span > 0.8 ? mint : dusk),
      { m: 10, cut: 0.14, tip: 0.04 },
    );

    // Turning jets stand where their flares are drawn.
    jet(b, [-2.5, y, z(-2.5, y, 1)], 'z', 1);
    jet(b, [-2.16, y, z(-2.16, y, -1)], 'z', -1);
    jet(b, [-1.55, s * 2.98, z(-1.55, 2.98, 1)], 'z', 1, 0.1);
    block(b, 3.3, s * 0.72, -0.12, 0.46, 0.2, 0.18, dusk, { n: 8 });
    jet(b, [3.54, s * 0.72, -0.14], 'x', 1, 0.08);
    // Formation strips along the spine and the engines.
    const strips: [Vec3, number][] = [
      [[4.3, s * (half(4.3) - 0.05), 0.06], 0.6],
      [[-3.9, s * 2.74, 0.34], 0.7],
    ];
    for (const [p, l] of strips) lamp(b, p, l, 0.05, 0.06, ice, 1.1);
    block(b, -2.2, s * 0.44, 1.0, 1.5, 0.1, 0.08, slate, { n: 8 });
  }
  return b.geometry();
}
