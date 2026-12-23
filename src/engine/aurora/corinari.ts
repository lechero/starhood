import type { Vec3 } from '../../lib/astro/kepler';
import { ease, stops } from '../jung/kit';
import { fighterCannons } from './fighter-armament';
import { blue, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { sides } from './shell';
import { block, body, bubble, coarse, foil, oval, spin, wing, type Form, type Rib } from './surfaces';

const vermilion = 0xe75431,
  glass = 0x156792,
  sky = 0x53cafa,
  deep = 0x0e527c;

// The Corinari strike fighter: a pearl fuselage drawn out to a drooped
// vermilion nose, an armored spine running back from the canopy, and two
// engine nacelles under canted fins. Its fixed wings sweep forward to the
// strike pods that carry the guns. The engines, the guns and the catapult
// shoes stand where the Eagle's do. A parked row is built coarser: see
// surfaces.ts.
export function corinariGeometry(detail = 1) {
  return coarse(detail, () => airframe(detail));
}

// Stations run from tail to nose: half beam, top and bottom, then the
// squareness of the crown.
const hull = [
  [-5.55, 0.52, 0.34, -0.36],
  [-4.4, 1, 0.74, -0.78],
  [-2.2, 1.45, 1.08, -1.1],
  [0.4, 1.4, 1, -1.04],
  [2.2, 1.06, 0.84, -0.9],
  [3.6, 0.8, 0.62, -0.74],
  [5.6, 0.54, 0.28, -0.58],
  [6.9, 0.3, 0, -0.45],
  [7.62, 0.12, -0.14, -0.35],
];
const hullForm = { crown: 2.4, belly: 2.9, waist: 0.48 };
// The spine is nearly square across its top. It rounds off into the tub
// that the canopy stands on.
const dorsal = [
  [-4.6, 0.34, 0.9, 0.3, 4.5],
  [-4, 0.56, 1.22, 0.3, 4.5],
  [-0.3, 0.62, 1.34, 0.3, 4.5],
  [0.9, 0.7, 1.3, 0.3, 3],
  [2.2, 0.74, 1.14, 0.2, 2.4],
  [3.6, 0.6, 0.84, 0.1, 2.4],
  [4.7, 0.34, 0.5, -0.05, 2.4],
];
const nacelle = [
  [-5.5, 0.97, 0.97, -0.97],
  [-4.3, 1.06, 1.08, -1.03],
  [-2.4, 1.1, 1.15, -1.04],
  [-0.4, 1, 1.04, -0.94],
  [0.9, 0.8, 0.82, -0.74],
  [1.75, 0.6, 0.62, -0.58],
];
const pod = [
  [-2.25, 0.2, 0.3, -0.08],
  [-1.3, 0.36, 0.5, -0.28],
  [0.4, 0.44, 0.58, -0.36],
  [1.9, 0.44, 0.57, -0.36],
  [2.75, 0.38, 0.5, -0.3],
];

// The section of a body at a station, a point to the degree. It starts on
// the keel, reaches the port waterline at 90 and the crown at 180.
type Lines = Form & { y?: number };
function section(knots: number[][], x: number, form: Lines) {
  const k = ease(knots, x);
  const ring = oval(k[1], k[2], k[3], {
    n: 360,
    crown: k[4] ?? form.crown,
    belly: k[5] ?? k[4] ?? form.belly ?? form.crown,
    waist: k[6] ?? form.waist,
  });
  return { ring, middle: (k[2] + k[3]) / 2 };
}
// A lamp, a slot or a marking laid on the skin of a body, between two
// stations and two angles above the waterline of its outboard side. It
// follows the skin just clear of it, which a block could not do.
function inlay(
  b: HullBuilder,
  knots: number[][],
  form: Lines,
  side: number,
  [x0, x1]: number[],
  [a0, a1]: number[],
  paint: number,
  glow: number,
  fine: number,
) {
  const across = Math.max(1, Math.round((Math.abs(a1 - a0) / 12) * fine));
  const rows = stops([[x0], [x1]], 0.25 / fine).map((x) => {
    const { ring, middle } = section(knots, x, form);
    return Array.from({ length: across + 1 }, (_, i): Vec3 => {
      const [y, z] = ring[(Math.round(a0 + ((a1 - a0) * i) / across) + 450) % 360],
        lift = 1 + 0.012 / (Math.hypot(y, z - middle) || 1);
      return [x, side * ((form.y ?? 0) + y * lift), middle + (z - middle) * lift];
    });
  });
  b.shell(rows, paint, { open: true, glow });
}

// The wing at a distance out from the centreline: its leading and trailing
// edges, the level of its chord and its thickness.
function chordAt(ribs: Rib[], out: number) {
  let i = 1;
  while (i < ribs.length - 1 && Math.abs(ribs[i].le[1]) < out) i++;
  const a = ribs[i - 1],
    c = ribs[i],
    u = (out - Math.abs(a.le[1])) / (Math.abs(c.le[1]) - Math.abs(a.le[1]));
  return {
    le: a.le[0] + (c.le[0] - a.le[0]) * u,
    te: a.te[0] + (c.te[0] - a.te[0]) * u,
    z: a.le[2] + (c.le[2] - a.le[2]) * u,
    t: a.t + (c.t - a.t) * u,
  };
}
// The height of the upper face of a wing whose thickness stands straight up.
function camber(ribs: Rib[], x: number, out: number) {
  const { le, te, z, t } = chordAt(ribs, out);
  return z + t * foil(Math.min(1, Math.max(0, (le - x) / (le - te))));
}
type Edge = (out: number, le: number, te: number) => number;
// A marking painted on the upper face of a wing between two edges that may
// run at any angle. It follows the camber just clear of the skin, which a
// flat plate could not do.
function marking(
  b: HullBuilder,
  ribs: Rib[],
  from: number,
  to: number,
  fore: Edge,
  aft: Edge,
  paint: number,
  fine: number,
) {
  const side = Math.sign(ribs.at(-1)!.le[1]),
    across = Math.max(2, Math.round(6 * fine));
  const rows = stops(
    ribs.map((r) => [Math.abs(r.le[1])]),
    0.2 / fine,
    from,
    to,
  ).map((out) => {
    const { le, te } = chordAt(ribs, out),
      x0 = fore(out, le, te),
      x1 = aft(out, le, te);
    return Array.from({ length: across + 1 }, (_, k): Vec3 => {
      const x = x0 + ((x1 - x0) * k) / across;
      return [x, side * out, camber(ribs, x, out) + 0.015];
    });
  });
  b.shell(rows, paint, { open: true });
}

function airframe(fine: number) {
  const b = new HullBuilder();
  // Fuselage: pearl over a navy belly with a slate keel, a sensor window in
  // the nose cone and a white light in the tail.
  body(
    b,
    hull,
    (x, up) =>
      x > 5.6
        ? x > 6.1 && x < 6.4 && up > 0.9
          ? silver
          : vermilion
        : x < -5.92
          ? white
          : up < 0.08 && x > -4.4 && x < 3.6
            ? slate
            : up < 0.3
              ? navy
              : pearl,
    { n: 28, ...hullForm, step: 0.45, aft: 0.4, fore: 0.22, glow: (x) => (x < -5.92 ? 1.4 : 0) },
  );
  // Armored spine, then the cockpit tub: the sill trim is painted under the
  // glass and an anti-glare panel ahead of it.
  const trim = (x: number, up: number) => x > 0.9 && x < 3.6 && up > 0.6 && up < 0.8;
  body(
    b,
    dorsal,
    (x, up) => (x < 0.5 ? slate : x > 4.15 ? (up > 0.7 ? navy : pearl) : trim(x, up) ? vermilion : pearl),
    { n: 20, step: 0.55, aft: 0.3, fore: 0.5, glow: (x, up) => (trim(x, up) ? 0.3 : 0) },
  );
  // Canopy: a framed sill, a hoop behind the seat and a windscreen bow.
  bubble(
    b,
    [
      [0.55, 0, 0, 1.28],
      [1.25, 0.46, 0.42, 1.14],
      [2.2, 0.58, 0.66, 0.96],
      [3.2, 0.48, 0.44, 0.8],
      [4.15, 0, 0, 0.6],
    ],
    (x, up) =>
      up < 0.14 || Math.abs(x - 1.5) < 0.09 || Math.abs(x - 3.1) < 0.09
        ? navy
        : up > 0.85
          ? sky
          : x > 3.1 || x < 1.5
            ? deep
            : glass,
    { n: 16, step: 0.2 },
  );
  // Seven louvres along the spine, the two over the reactor in gold.
  for (let i = 0; i < 7; i++) {
    const x = -3.76 + i * 0.52;
    block(b, x, 0, ease(dorsal, x)[2] + 0.02, 0.27, 0.86, 0.14, i < 2 ? gold : steel, { n: 8 });
  }
  // Beacon behind the canopy.
  spin(
    b,
    [0.2, 0, ease(dorsal, 0.2)[2] - 0.03],
    [
      [0.11, 0],
      [0.11, 0.07],
      [0.11, 0.07],
      [0.08, 0.12],
      [0, 0.145],
    ],
    (k) => (k < 2 ? steel : ice),
    { axis: 'z', n: 10, glow: (k) => (k < 2 ? 0 : 1.2) },
  );
  // A thruster port: a collar round a dark throat, whose floor stands just
  // clear of the skin it is set on.
  const port = (at: Vec3, axis: 'y' | 'z', out: number) =>
    spin(
      b,
      at,
      [
        [0.11, -0.05 * out],
        [0.11, 0.03 * out],
        [0.075, 0.03 * out],
        [0.06, 0.01 * out],
        [0, 0.01 * out],
      ],
      (k) => (k < 2 ? steel : navy),
      { axis, n: 10 },
    );
  for (const s of sides) {
    const y = s * 1.72,
      round = { crown: 2, y: 1.72 };
    // Engine nacelle: slate, with a vermilion hood over the intake and a
    // steel door along the keel.
    body(
      b,
      nacelle,
      (x, up) => (x > -1.45 && up > 0.7 ? vermilion : up < 0.09 && x > -4.3 && x < -0.4 ? steel : slate),
      { y, n: 24, crown: 2, step: 0.5 },
    );
    // Intake lip round a dark throat, with a spike in it.
    spin(
      b,
      [1.75, y, 0.02],
      [
        [0.6, -0.12],
        [0.61, 0],
        [0.58, 0.1],
        [0.52, 0.14],
        [0.46, 0.1],
        [0.43, -0.05],
        [0.4, -0.5],
        [0, -0.55],
      ],
      (k) => (k < 4 ? steel : navy),
      { n: 24 },
    );
    spin(
      b,
      [1.75, y, 0.02],
      [
        [0.26, -0.54],
        [0.2, -0.22],
        [0.1, -0.02],
        [0, 0.06],
      ],
      steel,
      { n: 12 },
    );
    // A white line closes the hood, and cooling slots cut the inboard shoulder.
    inlay(b, nacelle, round, s, [-1.52, -1.4], [36, 144], white, 0, fine);
    for (const x of [-4.5, -4.15, -3.8]) inlay(b, nacelle, round, s, [x, x + 0.15], [98, 140], navy, 0, fine);
    // Gold collar and petalled nozzle, then the plasma: a blue throat round
    // a pale core, whose tip is the aft end of the craft.
    spin(
      b,
      [-5.5, y, 0],
      [
        [0.9, 0.22],
        [1.01, 0.14],
        [1.01, -0.1],
        [1.01, -0.1],
        [0.96, -0.16],
        [0.96, -0.16],
        [0.93, -0.45],
        [0.87, -0.72],
        [0.8, -0.92],
        [0.8, -0.92],
        [0.73, -0.9],
        [0.69, -0.66],
      ],
      (k, i) => (k < 2 ? gold : k < 4 ? steel : k > 7 ? navy : i % 3 === 0 ? navy : steel),
      { n: 24 },
    );
    spin(
      b,
      [-6.38, y, 0],
      [
        [0.7, 0.2],
        [0.68, 0.04],
        [0.5, 0],
      ],
      blue,
      { n: 24, glow: 1 },
    );
    spin(
      b,
      [-6.38, y, 0],
      [
        [0.5, 0],
        [0.3, -0.055],
        [0, -0.095],
      ],
      ice,
      { n: 24, glow: 2 },
    );
    // Wing: cranked, swept forward, and buried in the nacelle and the pod.
    const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
      le: [le, s * out, z],
      te: [te, s * out, z],
      t,
    });
    const ribs = [at(2.2, 0.55, -4.43, 0.04, 0.52), at(2.9, 0.85, -3.75, 0.08, 0.44), at(4, 2.05, -1.7, 0.16, 0.24)];
    wing(b, ribs, (_, chord, upper) => (chord < 0.07 ? slate : upper ? silver : steel), {
      up: [0, 0, 1],
      m: 9,
      cut: 0.4,
      tip: 0,
    });
    // Vermilion panel over the aft wing, edged by a white stripe that widens
    // towards the pod.
    const edge: Edge = (out) => -2.55 + 2.43 * (out - 2.6);
    marking(b, ribs, 2.6, 3.95, edge, (_, le, te) => te + 0.05 * (le - te), vermilion, fine);
    marking(b, ribs, 2.6, 3.95, (out, le, te) => edge(out, le, te) + 0.1 + 0.36 * (out - 2.6), edge, white, fine);
    // Canted fin with a white tip.
    wing(
      b,
      [
        { le: [-1.2, s * 1.88, 0.55], te: [-5.25, s * 1.88, 0.55], t: 0.32 },
        { le: [-4.4, s * 2.85, 2.89], te: [-5.92, s * 2.85, 2.89], t: 0.11 },
      ],
      (span) => (span > 0.84 ? white : vermilion),
      { m: 7, cut: 0.4, tip: 0.08 },
    );
    // Strike pod: it runs the length of the wingtip and closes round the
    // breech of its gun. A running light ends its tail and a lamp stands
    // on its outboard flank.
    body(
      b,
      pod,
      (x, up) =>
        x < -2.38 ? (s > 0 ? red : ice) : x > 2.75 ? slate : x > 0.4 && x < 1.9 && up > 0.85 ? vermilion : pearl,
      { y: s * 4, n: 16, step: 0.45, aft: 0.35, fore: 0.4, glow: (x) => (x < -2.38 ? 2 : 0) },
    );
    block(b, 2.1, s * 4.465, 0.12, 0.6, 0.13, 0.17, ice, { n: 8, glow: 2 });
    // Sill light under the trim, and a formation strip on the flank.
    inlay(b, dorsal, {}, s, [1.6, 2.2], [5, 14], ice, 1.4, fine);
    inlay(b, hull, hullForm, s, [4.15, 4.95], [3, 11], ice, 0.9, fine);
    // Thruster ports where the flares are drawn.
    port([-2.5, y, ease(nacelle, -2.5)[2]], 'z', 1);
    port([-2.16, y, ease(nacelle, -2.16)[3]], 'z', -1);
    port([-1.55, s * 2.98, camber(ribs, -1.55, 2.98) + 0.012], 'z', 1);
    port([3.54, s * section(hull, 3.54, hullForm).ring[85][0], -0.16], 'y', s);
  }
  fighterCannons(b, 'corinari', vermilion);
  return b.geometry();
}
