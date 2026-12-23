import type { Vec3 } from '../../lib/astro/kepler';
import { ease, stops } from '../jung/kit';
import { fighterCannons } from './fighter-armament';
import { blue, bronze, gold, HullBuilder, ice, navy, pearl, silver, slate, steel, white } from './mesh';
import { sides } from './shell';
import { block, body, bubble, coarse, spin, wing, type Cell, type Rib } from './surfaces';

const violet = 0x8663da,
  lavender = 0x9a8bff,
  glass = 0x1672a6,
  sky = 0x53cafa,
  deep = 0x0e527c;

// How high the upper surface of a body stands at a station, a given distance
// off its centre line. Whatever stands on a body takes its footing from this.
const deck = (knots: number[][], x: number, off: number, power: number, waist = 0.5) => {
  const [, half, top, bottom, crown = power] = ease(knots, x),
    mid = bottom + (top - bottom) * waist,
    c = Math.min(1, Math.abs(off) / half) ** (crown / 2);
  return mid + (top - mid) * (1 - c * c) ** (1 / crown);
};

// The two cells either side of the crown of a body, however many cells its
// ring has at this level of detail: there, i + 1 is about half the ring.
const crest = (up: number, i: number) => up > 0.8 && up > 1 - 0.9 / (i + 1);

// A lozenge standing proud of a surface: an emitter, a louvre or a lug. It is
// open underneath, so its sill goes just below the surface it stands on.
const pill = (
  b: HullBuilder,
  [x, y, sill]: Vec3,
  length: number,
  width: number,
  height: number,
  paint: number | Cell,
  o: { glow?: number | Cell; round?: boolean } = {},
) => {
  const end = length / 2,
    lip = Math.min(0.07, length / 4),
    full = [width / 2, height, sill],
    // A rounded shoulder at each end, for the larger ones seen close to.
    shoulder = o.round ? [[lip * 0.3, width * 0.4, height * 0.7, sill]] : [];
  bubble(
    b,
    [
      [x - end, 0, 0, sill],
      ...shoulder.map(([d, ...rest]) => [x - end + d, ...rest]),
      [x - end + lip, ...full],
      [x + end - lip, ...full],
      ...shoulder.map(([d, ...rest]) => [x + end - d, ...rest]),
      [x + end, 0, 0, sill],
    ],
    paint,
    { y, n: 8, step: length, power: 3.4, glow: o.glow },
  );
};

// The Falcon: a deep slate hull under a tandem canopy, slung between two
// pearl field spines that each end in a jump engine. Nine emitters stand in a
// row along the top of each spine. The broad wings droop outboard of the
// spines and turn up again at the tips. It rests on its belly, with no legs.
export function falconGeometry(detail = 1) {
  return coarse(detail, () => airframe(detail));
}
function airframe(detail: number) {
  const b = new HullBuilder();
  // Central hull: a flat belly to rest on, drawn forward to a blunt, drooped nose.
  const hull = [
    [-7.3, 1.15, 0.85, -0.25],
    [-5.6, 2.05, 1.42, -1.25],
    [-3, 2.36, 1.62, -1.62],
    [-0.2, 2.2, 1.5, -1.52],
    [2.6, 1.78, 1.2, -1.24],
    [5, 1.38, 0.82, -1.1],
    [6.9, 1, 0.45, -0.98],
    [8, 0.62, 0.1, -0.85],
    [8.3, 0.44, -0.08, -0.76],
  ];
  body(
    b,
    hull,
    (x, up, i) =>
      x > 8.25 || x < -7.3
        ? navy
        : x > 6.2 && crest(up, i)
          ? gold
          : x > 4.5 && x < 7.3 && up > 0.56 && up < 0.68
            ? violet
            : up < 0.09 && x > -5.6 && x < 1
              ? steel
              : up < 0.3
                ? navy
                : up > 0.83 && x > -6.6 && x < 1.6
                  ? silver
                  : slate,
    { n: 24, crown: 2.4, belly: 3.2, waist: 0.45, step: 0.7, aft: 0.45, fore: 0.4 },
  );
  // Dorsal spine, running forward into the cockpit tub. Its point lies on the nose strip.
  const spine = [
    [-6.5, 0.12, 1.1, 0.7, 3],
    [-6.15, 0.38, 1.46, 0.5, 3],
    [-5.7, 0.54, 1.7, 0.4, 3],
    [-5, 0.64, 1.88, 0.4, 3],
    [-2.6, 0.72, 2, 0.4, 3],
    [-0.3, 0.8, 2.04, 0.3, 3],
    [1.3, 1.02, 2, 0, 2.6],
    [3.4, 1.22, 1.6, -0.3, 2.5],
    [5, 1, 1.24, -0.4, 2.5],
    [6.2, 0.6, 0.84, -0.4, 2.5],
    [6.7, 0.34, 0.6, -0.2, 2.5],
    [7.05, 0.08, 0.34, 0.1, 2.5],
  ];
  const lit = (x: number, up: number) => x > 2 && x < 4.5 && up > 0.54 && up < 0.6;
  body(b, spine, (x, up) => (lit(x, up) ? ice : navy), {
    n: 16,
    step: 0.8,
    glow: (x, up) => (lit(x, up) ? 1.4 : 0),
  });
  // Tandem canopy: violet sill trim, a lit hoop between the seats and a windscreen bow.
  bubble(
    b,
    [
      [0.7, 0, 0],
      [1.5, 0.62, 2.2],
      [2.6, 0.86, 2.4],
      [3.6, 0.9, 2.36],
      [4.8, 0.74, 1.98],
      [5.6, 0.46, 1.5],
      [6.25, 0, 0],
    ].map(([x, half, top]) => {
      const sill = deck(spine, x, half + 0.04, 2.5) - 0.04;
      return [x, half, Math.max(0, top - sill), sill];
    }),
    (x, up) =>
      up < 0.1
        ? violet
        : Math.abs(x - 3.475) < 0.1
          ? ice
          : Math.abs(x - 4.93) < 0.1
            ? navy
            : up > 0.8
              ? sky
              : x > 3.6
                ? deep
                : glass,
    { n: 16, step: 0.3, glow: (x, up) => (up >= 0.1 && Math.abs(x - 3.475) < 0.1 ? 0.66 : 0) },
  );
  // Eight louvres along the spine: the two aft ones violet.
  for (let j = 0; j < 8; j++) {
    const x = -4.33 + j * 0.52,
      sill = deck(spine, x, 0.46, 3) - 0.03;
    pill(b, [x, 0, sill], 0.3, 0.87, deck(spine, x, 0, 3) + 0.1 - sill, j < 2 ? violet : steel);
  }
  // Blade aerial between the louvres and the canopy.
  wing(
    b,
    [
      { le: [0.55, 0, 1.9], te: [-0.15, 0, 1.9], t: 0.08 },
      { le: [0.05, 0, 2.52], te: [-0.3, 0, 2.52], t: 0.05 },
    ],
    steel,
    { m: 4, cut: 1, tip: 0.06 },
  );
  for (const s of sides) {
    const y = s * 3.92;
    // Field spine: a pearl boom from the engine to the guns in its nose.
    body(
      b,
      [
        [-7.9, 1.19, 1.19, -1.19, 2, 2],
        [-7.55, 1.2, 1.2, -1.2, 2, 2],
        [-7.25, 1.22, 1.22, -1.22, 2, 2],
        [-6.2, 1.33, 1.29, -1.28, 2.2, 2.2],
        [-4.1, 1.44, 1.33, -1.33, 2.3, 2.4],
        [-1.2, 1.3, 1.34, -1.22, 2.3, 2.4],
        [1.65, 0.98, 1.22, -0.95, 2.3, 2.4],
        [3, 0.9, 0.84, -0.5, 2.4, 2.4],
        [3.7, 0.6, 0.5, -0.18, 2.4, 2.4],
        [4.8, 0.36, 0.36, -0.02, 2.4, 2.4],
        [5.3, 0.24, 0.3, 0.06, 2.4, 2.4],
        [5.54, 0.16, 0.26, 0.1, 2.4, 2.4],
        [5.65, 0.03, 0.195, 0.165, 2.4, 2.4],
      ],
      (x, up) => (x < -7.55 ? violet : x < -7.25 ? steel : x > 3 ? slate : up < 0.21 ? navy : pearl),
      { y, n: 20, step: 0.95, capFore: slate },
    );
    // Its upper fairing, and the nine emitters standing along it.
    const fairing = [
      [-7.3, 0.15, 1, 0.7],
      [-7.1, 0.46, 1.38, 0.5],
      [-6.75, 0.62, 1.6, 0.4],
      [-6.2, 0.74, 1.76, 0.4],
      [-4.8, 0.84, 1.86, 0.4],
      [-1.5, 0.76, 1.76, 0.4],
      [1, 0.6, 1.56, 0.4],
      [2.4, 0.42, 1.2, 0.3],
      [3.2, 0.25, 0.55, 0.1],
    ];
    body(b, fairing, (_, up) => (up > 0.7 ? slate : navy), { y, n: 12, crown: 3, step: 0.9 });
    for (let j = 0; j < 9; j++) {
      const x = -5.89 + j * 0.78,
        sill = deck(fairing, x, 0.44, 3) - 0.03;
      pill(b, [x, y, sill], 0.52, 0.8, deck(fairing, x, 0, 3) + 0.2 - sill, j % 3 ? lavender : ice, {
        glow: 1.76,
        round: detail > 0.6,
      });
    }
    // Jump engine: a violet band, a petalled nozzle and the plasma in its throat.
    spin(
      b,
      [-7.86, y, 0],
      [
        [1.2, 0.02],
        [1.21, -0.2],
        [1.17, -0.44],
        [1.04, -0.72],
        [0.93, -0.85],
        [0.93, -0.85],
        [0.86, -0.83],
        [0.82, -0.55],
      ],
      (k, i) => (k === 0 ? violet : i % 3 === 0 ? navy : slate),
      { n: 24 },
    );
    spin(
      b,
      [-8.7, y, 0],
      [
        [0.86, 0.22],
        [0.84, 0.05],
        [0.68, 0],
      ],
      blue,
      { n: 24, glow: 1.2 },
    );
    spin(
      b,
      [-8.7, y, 0],
      [
        [0.68, 0],
        [0.42, -0.04],
        [0, -0.065],
      ],
      ice,
      { n: 24, glow: 2 },
    );
    // Inner wing, from the hull to the spine.
    const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
      le: [le, s * out, z],
      te: [te, s * out, z],
      t,
    });
    wing(
      b,
      [at(1.3, 4.6, -5.7, 0.08, 0.54), at(3.92, 1.9, -6.7, 0, 0.5)],
      (_, chord, upper) => (chord < 0.04 ? slate : upper && chord > 0.86 ? silver : steel),
      { up: [0, 0, 1], m: 8, cut: 1.4, tip: 0 },
    );
    // Outer panel: it droops as far as the crank, then turns up to the tip.
    // Its ribs are read off one curve, so the edges and the crank run smooth.
    const panel = [
      [4.6, 1.13, -6.46, -0.1, 0.5],
      [5.2, 0.45, -6.25, -0.2, 0.44],
      [6.4, -0.85, -5.75, -0.48, 0.34],
      [7.2, -1.65, -5.4, -0.62, 0.27],
      [7.8, -2.05, -4.75, -0.52, 0.21],
      [8.25, -2.25, -4, -0.33, 0.16],
      [8.5, -2.35, -3.5, -0.2, 0.12],
    ];
    wing(
      b,
      stops(panel, 0.42 / detail).map((out) => {
        const [, le, te, z, t] = ease(panel, out);
        return at(out, le, te, z, t);
      }),
      (span, chord, upper) =>
        chord < 0.04
          ? slate
          : !upper
            ? steel
            : span > 0.27 && span < 0.7 && chord > 0.22 && chord < 0.36
              ? white
              : span > 0.16 && span < 0.82 && chord > 0.1 && chord < 0.76
                ? violet
                : chord > 0.86
                  ? silver
                  : steel,
      { up: [0, 0, 1], m: 9, cut: 9, tip: 0.14 },
    );
    block(b, -2.95, s * 8.5, -0.19, 1, 0.14, 0.14, ice, { n: 8, glow: 2 });
    // Tall fin, canted out from the hull shoulder, under a gold cap.
    wing(
      b,
      [
        { le: [-2.2, s * 1.25, 0.5], te: [-6.7, s * 1.25, 0.5], t: 0.34 },
        { le: [-6.11, s * 2.386, 3.2], te: [-8.154, s * 2.386, 3.2], t: 0.14 },
        { le: [-6.5, s * 2.5, 3.47], te: [-8.3, s * 2.5, 3.47], t: 0.12 },
      ],
      (span, chord) => (span > 0.88 ? gold : chord < 0.07 ? navy : violet),
      { m: 6, cut: 0.75, tip: 0.15 },
    );
    // Bronze lugs on the hull shoulder.
    for (let j = 0; j < 3; j++) {
      const x = -2.87 + j * 0.84;
      spin(
        b,
        [x, s * 1.72, deck(hull, x, 1.72, 2.4, 0.45) - 0.05],
        [
          [0, -0.3],
          [0.14, -0.21],
          [0.18, 0],
          [0.14, 0.21],
          [0, 0.3],
        ],
        bronze,
        { n: 8 },
      );
    }
  }
  fighterCannons(b, 'falcon', violet);
  return b.geometry();
}
