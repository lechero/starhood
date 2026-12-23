import type { Vec3 } from '../../lib/astro/kepler';
import { ease } from '../jung/kit';
import { fighterCannons } from './fighter-armament';
import { black, blue, gold, HullBuilder, ice, navy, pearl, silver, slate, steel } from './mesh';
import { sides } from './shell';
import { block, body, bubble, coarse, foil, spin, wing, type Rib } from './surfaces';

const jade = 0x1facb2,
  glass = 0x156792,
  shade = 0x0e4f74,
  sky = 0x53cafa;

// A point just above the skin of a wing section, where a marking is laid.
const upon = (r: Rib, c: number, lift = 0.012): Vec3 => [
  r.le[0] + (r.te[0] - r.le[0]) * c,
  r.le[1] + (r.te[1] - r.le[1]) * c,
  r.le[2] + (r.te[2] - r.le[2]) * c + r.t * foil(c) + lift,
];
const between = (a: Rib, c: Rib, u: number): Rib => ({
  le: a.le.map((v, i) => v + (c.le[i] - v) * u) as Vec3,
  te: a.te.map((v, i) => v + (c.te[i] - v) * u) as Vec3,
  t: a.t + (c.t - a.t) * u,
});

// An intake mouth on the open end of a duct. The lip leads at its inboard
// edge and trails at its crown, so the mouth looks forward, up and outward,
// and the throat darkens to its floor.
function mouth(b: HullBuilder, ring: Vec3[], s: number) {
  const ys = ring.map((p) => p[1]),
    zs = ring.map((p) => p[2]);
  const low = Math.min(...zs),
    depth = Math.max(...zs) - low,
    width = Math.max(...ys) - Math.min(...ys);
  const x = ring[0][0],
    cy = (Math.max(...ys) + Math.min(...ys)) / 2,
    cz = low + depth / 2;
  const lead = ([, y, z]: Vec3) => 0.55 * (0.5 - (s * (y - cy)) / width) + 0.22 * (1 - (z - low) / depth);
  const at = (scale: number, reach: number): Vec3[] =>
    ring.map((p) => [p[0] + reach + lead(p), cy + (p[1] - cy) * scale, cz + (p[2] - cz) * scale]);
  const flat = (scale: number): Vec3[] =>
    ring.map((p) => [x - 0.3, cy + (p[1] - cy) * scale, cz + (p[2] - cz) * scale]);
  const edge = at(1, 0.06);
  const tones = [pearl, pearl, jade, jade, navy, black];
  b.shell([ring, edge, edge, at(0.97, 0.13), at(0.87, 0.1), flat(0.78), flat(0)], (j) => tones[j]);
}

// The Takaran: a navy needle between two pearl intake shoulders on a cranked
// jade delta. Each shoulder carries a gun in its nose under a swept intake
// mouth, and ends in a jade-banded nozzle. The engines, guns and shoes stand
// where the catapult and the tubes expect them.
export function takaranGeometry(detail = 1) {
  return coarse(detail, airframe);
}
function airframe() {
  const b = new HullBuilder();
  // Fuselage: a beaver tail between the nozzles, drawn out to a needle that
  // lifts a little towards its tip. The forebody is pearl over a navy keel.
  body(
    b,
    [
      [-5.7, 0.7, 0.34, -0.32],
      [-4.6, 0.98, 0.62, -0.58],
      [-1.6, 1.16, 0.96, -0.9],
      [1, 1.06, 0.92, -0.86],
      [3.3, 0.74, 0.66, -0.64],
      [5.2, 0.42, 0.42, -0.3],
      [6.8, 0.17, 0.29, -0.01],
      [7.91, 0.035, 0.212, 0.168],
    ],
    (x, up) => (x > 7.5 || x < 3.4 || up < 0.5 || (up > 0.9 && x < 6.3) ? navy : pearl),
    { n: 24, crown: 2.3, belly: 2.9, waist: 0.46, step: 0.55, aft: 0.45, fore: 0.09 },
  );
  // Turtle deck: the cockpit tub, faired aft into the root of the fin and
  // forward into the glare strip along the crown of the nose.
  body(
    b,
    [
      [-5.2, 0.16, 0.6, 0.1],
      [-3.2, 0.46, 0.98, 0.15],
      [-1, 0.72, 1.26, 0.2],
      [1.2, 0.8, 1.36, 0.2],
      [2.9, 0.62, 1.08, 0.2],
      [4.3, 0.28, 0.6, 0.12],
      [5.3, 0.1, 0.42, 0.2],
    ],
    navy,
    { n: 16, crown: 2.4, step: 0.55, aft: 0.3, fore: 0.25 },
  );
  bubble(
    b,
    [
      [-0.7, 0, 0, 1.2],
      [0.2, 0.46, 0.44, 1.14],
      [1.3, 0.58, 0.76, 1.1],
      [2.4, 0.5, 0.52, 0.98],
      [3.2, 0.3, 0.3, 0.84],
      [3.7, 0, 0, 0.74],
    ],
    (x, up) => (up < 0.14 ? jade : Math.abs(x - 2.05) < 0.09 ? navy : up > 0.8 ? sky : x > 2.05 ? shade : glass),
    { n: 12, step: 0.25, glow: (_, up) => (up < 0.14 ? 0.45 : 0) },
  );
  // Beacon behind the canopy.
  spin(
    b,
    [-0.95, 0, 1.22],
    [
      [0.075, 0],
      [0.075, 0.1],
      [0.05, 0.15],
      [0, 0.17],
    ],
    (k) => (k ? ice : slate),
    { axis: 'z', n: 8, glow: (k) => (k ? 1.4 : 0) },
  );
  // One tall fin. A rib stands where its gold cap begins, so the cap keeps
  // its depth however coarsely the fin is cut.
  const fin: Rib[] = [
    { le: [-0.8, 0, 0.3], te: [-5.3, 0, 0.3], t: 0.28 },
    { le: [-4.3, 0, 2.49], te: [-5.2, 0, 2.49], t: 0.1 },
  ];
  wing(b, [fin[0], between(fin[0], fin[1], 0.88), fin[1]], (span) => (span > 0.85 ? gold : navy), {
    up: [0, 1, 0],
    m: 8,
    cut: 0.35,
    tip: 0.1,
  });
  // Blade aerial under the cockpit.
  wing(
    b,
    [
      { le: [2.3, 0, -0.7], te: [1.7, 0, -0.7], t: 0.05 },
      { le: [1.95, 0, -1.08], te: [1.6, 0, -1.08], t: 0.03 },
    ],
    steel,
    { up: [0, 1, 0], m: 4, cut: 0.5, tip: 0.03 },
  );
  for (const s of sides) {
    const y = s * 1.72;
    // Engine shoulder, drawn forward and down into a fairing round the gun.
    body(
      b,
      [
        [-5.7, 0.84, 0.82, -0.82],
        [-4.7, 1.04, 1, -1],
        [-3.5, 1.18, 1.13, -1.1],
        [-2.16, 1.12, 1.06, -1.02],
        [-0.6, 0.96, 0.84, -0.86],
        [0.8, 0.74, 0.5, -0.62],
        [1.8, 0.5, 0.38, -0.46],
        [2.6, 0.36, 0.33, -0.38],
      ],
      (_, up) => (up < 0.3 ? silver : pearl),
      { y, n: 24, crown: 2.1, step: 0.5, fore: 0.3, capAft: navy },
    );
    // Intake trunk over the gun, opening in a swept mouth.
    const trunk = body(
      b,
      [
        [-2.4, 0.5, 1, 0.3],
        [-1, 0.62, 1, 0.3],
        [0.4, 0.62, 0.96, 0.3],
        [0.95, 0.6, 0.94, 0.32],
      ],
      pearl,
      { y, n: 16, crown: 2.8, step: 0.5 },
    );
    mouth(b, trunk.rings.at(-1)!, s);
    // Dorsal fairing with its gills, lit vent and gold strip. Its tail runs
    // under the nozzle band and its nose under the skin of the trunk. The
    // attitude jet fires between the gills.
    const fairing = [
      [-5.55, 0.06, 0.88, 0.5],
      [-4.7, 0.34, 1.22, 0.5],
      [-3.6, 0.6, 1.52, 0.5],
      [-2.5, 0.54, 1.2, 0.5],
      [-0.9, 0.42, 1.1, 0.5],
      [-0.1, 0.25, 0.93, 0.6],
    ];
    const crest = (x: number) => ease(fairing, x)[2];
    body(b, fairing, jade, { y, n: 12, crown: 2.3, step: 0.5 });
    for (let j = 0; j < 4; j++) {
      const x = -3.05 + j * 0.37;
      block(b, x, y, crest(x) - 0.005, 0.17, 0.58, 0.1, navy, { n: 6 });
    }
    body(
      b,
      [-4.3, -4.15, -3.6, -3.25, -3.18].map((x, i) => [x, 0.055, crest(x) + (i % 4 ? 0.03 : -0.01), crest(x) - 0.05]),
      ice,
      { y, n: 6, step: 0.6, glow: 1.6 },
    );
    block(b, 0.55, y, 0.955, 1.1, 0.26, 0.07, gold, { n: 6 });
    // Petalled nozzle behind a jade band, then the plasma: a blue throat
    // round a pale core.
    spin(
      b,
      [-5.62, y, 0],
      [
        [0.9, 0.14],
        [0.9, -0.12],
        [0.9, -0.12],
        [0.86, -0.16],
        [0.84, -0.42],
        [0.78, -0.64],
        [0.71, -0.8],
        [0.71, -0.8],
        [0.65, -0.78],
        [0.6, -0.5],
      ],
      (k, i) => (k === 0 ? jade : k === 2 ? steel : i % 3 === 0 ? navy : slate),
      { n: 24 },
    );
    spin(
      b,
      [-6.36, y, 0],
      [
        [0.62, 0.24],
        [0.6, 0.04],
        [0.5, 0],
      ],
      blue,
      { n: 24, glow: 1 },
    );
    spin(
      b,
      [-6.36, y, 0],
      [
        [0.5, 0],
        [0.3, -0.07],
        [0, -0.115],
      ],
      ice,
      { n: 24, glow: 2 },
    );
    // Cranked delta: a strake and a broad inner panel as far as the crank,
    // then a raked outer panel that curls up to its tip.
    const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
      le: [le, s * out, z],
      te: [te, s * out, z],
      t,
    });
    const crank = at(2.9, 2.1, -4.3, 0.06, 0.46);
    wing(
      b,
      [at(0.3, 5.45, -4.92, 0.04, 0.28), at(1.05, 4.3, -4.8, 0.05, 0.42), at(1.72, 3.25, -4.68, 0.05, 0.48), crank],
      jade,
      { up: [0, 0, 1], m: 10, cut: 0.6, tip: 0 },
    );
    // A rib stands where the pearl panel ends, short of the tip.
    const tip = at(4.59, -3.7, -5.72, 0.66, 0.12),
      bend = at(4.1, -2.02, -5.31, 0.33, 0.24);
    const outer = [crank, at(3.5, 0.04, -4.81, 0.13, 0.36), bend, between(bend, tip, 0.66), tip];
    wing(b, outer, (span, chord, upper) => (upper && span < 0.87 && chord > 0.09 && chord < 0.8 ? pearl : jade), {
      up: [0, 0, 1],
      m: 10,
      cut: 0.42,
      tip: 0.1,
    });
    // Thin gold stripe along the pearl panel.
    for (let i = 0; i < 3; i++)
      b.quad(upon(outer[i], 0.3), upon(outer[i], 0.345), upon(outer[i + 1], 0.345), upon(outer[i + 1], 0.3), gold);
    // Running light on the tip.
    block(b, -4.85, s * 4.5, 0.69, 1.1, 0.11, 0.09, ice, { n: 6, round: 2.4, glow: 1.8 });
    // Ventral fin, angled down and out from the belly of the shoulder.
    wing(
      b,
      [
        { le: [-1.3, s * 1.58, -0.55], te: [-4.5, s * 1.58, -0.55], t: 0.2 },
        { le: [-3.15, s * 2.27, -1.35], te: [-5.35, s * 2.27, -1.35], t: 0.09 },
      ],
      navy,
      { m: 7, cut: 0.4, tip: 0.06 },
    );
    // Sill light.
    block(b, 0.9, s * 0.77, 0.95, 0.7, 0.07, 0.1, ice, { n: 6, glow: 1.4 });
    // Attitude jets: a lift port in the belly of the shoulder, a braking port
    // under the strake and a side port on the crank.
    spin(
      b,
      [-2.16, s * 1.73, -1.03],
      [
        [0.2, 0.03],
        [0.215, -0.04],
        [0.16, -0.035],
        [0.14, -0.005],
        [0, -0.005],
      ],
      (k) => (k ? black : steel),
      { axis: 'z', n: 8 },
    );
    spin(
      b,
      [3.44, s * 0.71, -0.16],
      [
        [0.085, -0.22],
        [0.1, 0.1],
        [0.066, 0.09],
        [0.056, 0.02],
        [0, 0.02],
      ],
      (k) => (k ? black : steel),
      { n: 8 },
    );
    spin(
      b,
      [-1.55, s * 2.9, 0.2],
      [
        [0.065, -0.16 * s],
        [0.08, 0.06 * s],
        [0.054, 0.05 * s],
        [0.048, 0],
        [0, 0],
      ],
      (k) => (k ? black : steel),
      { axis: 'y', n: 8 },
    );
  }
  fighterCannons(b, 'takaran', jade);
  return b.geometry();
}
