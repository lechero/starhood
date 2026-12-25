import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { body, intake, lay, lid, nozzle, panel, thousandths, upon, wing, yard, type Cut, type Rib } from './craft-kit';
import { hullNumber, paint } from './us-kit';

// The ET-21, 16 m: one smooth lifting body from a needle nose to a broad back
// that covers both engines, with short swept wings out of its shoulders. She is the
// only thing the United Systems builds for looks, because she flies in air.
// Everything is in metres.
const spine: Cut[] = [
  [0, 0.03, -0.07, -0.13, -0.1, 2, 0],
  [0.35, 0.17, 0.06, -0.25, -0.1, 2, 0],
  [1.4, 0.42, 0.27, -0.45, -0.12, 2.1, 0],
  [3, 0.68, 0.46, -0.6, -0.12, 2.2, 0],
  [5, 0.94, 0.68, -0.64, -0.06, 2.3, 0],
  [7.5, 1.6, 0.9, -0.55, 0.05, 2.3, 0],
  [10.5, 1.98, 0.94, -0.42, 0.06, 2.3, 0],
  [13, 1.9, 0.8, -0.3, 0.08, 2.2, 0],
  [14.2, 1.4, 0.62, -0.12, 0.12, 2.1, 0],
  [15.2, 0.36, 0.3, 0.02, 0.14, 2, 0],
];
// One engine: a raked mouth under the shoulder, then a long round pod.
const engine: Cut[] = [
  [6.1, 0.56, 0.12, -0.92, -0.38, 3.4, 0.7],
  [7.2, 0.62, 0.3, -0.98, -0.36, 3, 0.3],
  [9.5, 0.74, 0.58, -0.92, -0.14, 2.4, 0],
  [12, 0.76, 0.64, -0.78, -0.06, 2.1, 0],
  [14.75, 0.66, 0.61, -0.71, -0.05, 2, 0],
];
const ENGINE = 1.1;

// The wing, from under the canopy to the tip. Its leading edge is one long
// curve: almost along the body at first, then swept, then turned in.
const sail: Rib[] = [
  [0.4, 2.9, 13.7, 0.5, 0.4, 0.02],
  [0.9, 3.9, 13.8, 0.52, 0.9, 0.04],
  [1.5, 6.1, 13.9, 0.5, 1.5, 0.05],
  [2.2, 8.1, 13.8, 0.42, 2.2, 0.04],
  [3.4, 9.7, 13.5, 0.27, 3.4, 0],
  [4.8, 11.1, 13.35, 0.14, 4.8, -0.07],
  [5.3, 11.75, 13.3, 0.09, 5.3, -0.1],
  [5.5, 12.4, 13.2, 0.03, 5.5, -0.11],
];
// A tail fin, leaning out, and the small fin under the engine.
const LEAN = 0.34;
const fin: Rib[] = [
  [0, 10.9, 14.5, 0.26, 1.72, 0.3],
  [0.5, 11.6, 14.6, 0.22, 1.89, 0.8],
  [2.1, 13.3, 15, 0.1, 2.43, 2.4],
  [2.35, 13.75, 15, 0.05, 2.52, 2.65],
  [2.42, 14.2, 14.95, 0.02, 2.54, 2.72],
];
const strake: Rib[] = [
  [0, 11.6, 14.2, 0.12, 1.45, -0.6],
  [0.4, 12.3, 14.2, 0.08, 1.58, -1],
  [0.66, 12.9, 14.1, 0.03, 1.66, -1.28],
];

const GLASS = 0x16283a;
/** Flown from her cockpit, or from a chair a long way off. */
export function geometry(crewed = true) {
  const y = yard(16);

  // The body: pale above, darker below, with a dark dome over the sensors.
  const hull = body(y, spine);
  lay(
    y,
    hull,
    (s, turn) => {
      if (s < 1.3 || s > 13.6) return paint.deep;
      const under = turn > 0.5;
      // The doors of the nose wheel.
      if (under && s > 3.5 && s < 5 && Math.abs(turn - 0.75) < 0.05) return paint.weathered;
      return under ? paint.plate : paint.pale;
    },
    { seams: [1.3, 3.5, 5, 8.6, 11.8, 13.6], seam: 0.028, n: 56, tail: paint.deep },
  );
  for (const side of sides) {
    const pod = body(y, engine, side * ENGINE);
    lay(
      y,
      pod,
      (s, turn) => (s > 13.9 ? paint.deep : s > 12.9 ? paint.weathered : turn > 0.5 ? paint.plate : paint.pale),
      { seams: [7.6, 10, 12.9, 13.9], seam: 0.028 },
    );
    intake(y, pod, 1.5, 0.08);
    nozzle(y, 16, side * ENGINE, -0.05, 0.6, 1.4);

    // The wing, with a dark leading edge, a flap, an aileron and the fold.
    const across = (ribs: Rib[]) => ribs.map(([o, a, c, h, v, z]): Rib => [o, a, c, h, side * v, z]);
    wing(
      y,
      across(sail),
      [0, 0, 1],
      (out, c, top) => {
        if (out > 5.2) return paint.marking;
        if (out > 1.5 && c < 0.05) return paint.deep;
        if (c > 0.76 && out > 2.1) return top ? paint.plate : paint.deep;
        return top ? paint.pale : paint.plate;
      },
      { seams: [2.1, 3.7, 5.2], seam: 0.028 },
    );
    const out: Vec3 = [0, side * Math.cos(LEAN), -Math.sin(LEAN)];
    wing(
      y,
      across(fin),
      out,
      (o, c) => (c < 0.05 ? paint.deep : o > 1.62 && o < 1.86 ? paint.marking : c > 0.68 ? paint.plate : paint.pale),
      { step: 0.12, hinge: 0.68, seams: [0.24, 1.62, 1.86], seam: 0.024 },
    );
    wing(y, across(strake), out, () => paint.deep, { hinge: 0.9 });

    // The gun lies in a long fairing on the wing root. Its barrel comes out
    // through an open cooling sleeve.
    const GUN = side * 2;
    const fairing = body(
      y,
      [
        [6.5, 0.29, 0.41, -0.17, 0.12, 2, 0],
        [7.1, 0.42, 0.6, -0.3, 0.12, 2.2, 0],
        [8.8, 0.47, 0.72, -0.34, 0.12, 2.9, 0],
        [10.4, 0.34, 0.6, -0.2, 0.1, 2.2, 0],
        [12.4, 0.04, 0.2, 0.02, 0.08, 2, 0],
      ],
      GUN,
    );
    lay(y, fairing, (s, turn) => (s < 7 ? paint.deep : turn > 0.5 ? paint.plate : paint.pale), {
      n: 24,
      seams: [7, 9.4],
      seam: 0.028,
      tail: paint.pale,
    });
    intake(y, fairing, 0.7, 0.1, 24);
    for (let i = 0; i < 4; i++)
      for (const turn of [0.16, 0.34])
        panel(y, fairing.spot(7.5 + i * 0.3, turn), 0.1, 0.24, [-0.02, 0.015], paint.recess);

    // A slim shoe under the wing for each missile, so the missile hangs clear.
    for (const [s, v, z] of [
      [10.88, 3.12, -0.24],
      [11.68, 4.4, -0.24],
    ])
      y.m.box(y.x(s), side * v, z + 0.07, 1.1, 0.16, 0.2, paint.deep);

    // Lamps: one at each wing tip, and a strip on the side of the nose.
    y.m.box(y.x(12.75), side * 5.47, -0.11, 0.3, 0.09, 0.07, paint.dock, 1.6);
    panel(y, hull.spot(2.35, side > 0 ? 0.03 : 0.47), 0.84, 0.06, [-0.02, 0.012], paint.window, { glow: 0.9 });
    hullNumber(y.b, upon(y, 13.1, side * 2.16, 1.38, out), '21', thousandths(y, 0.5));
  }

  // The spine over the engines, with the grille of a small cooler.
  for (let i = 0; i < 6; i++)
    panel(y, hull.spot(9.2 + i * 0.32, 0.25), 0.14, 0.68, [-0.02, 0.015], paint.recess, { round: 0.05 });

  if (crewed) {
    // The canopy: dark glass, a windscreen bow and a frame behind the seat.
    const canopy = body(y, [
      [2.5, 0.05, 0.42, 0.2, 0.34, 2, 0],
      [3.1, 0.36, 0.83, 0.2, 0.42, 2, 0],
      [4.1, 0.49, 1.17, 0.2, 0.5, 2, 0],
      [5.1, 0.5, 1.2, 0.2, 0.56, 2, 0],
      [6.3, 0.42, 1.04, 0.2, 0.6, 2, 0],
      [8.2, 0.12, 0.88, 0.2, 0.7, 2, 0],
    ]);
    const bows = [3.35, 5.45];
    lay(y, canopy, (s) => (bows.some((v) => Math.abs(v - s) < 0.06) ? paint.deep : s > 5.45 ? paint.pale : GLASS), {
      n: 32,
      step: 0.2,
      seams: bows.flatMap((v) => [v - 0.06, v + 0.06]),
      seam: 0.01,
      tail: paint.pale,
    });
  } else {
    // No pilot: a low smooth blister with one eye in front.
    const blister = body(y, [
      [2.6, 0.12, 0.5, 0.2, 0.36, 2, 0],
      [2.9, 0.26, 0.63, 0.2, 0.38, 2, 0],
      [4.2, 0.46, 0.84, 0.2, 0.44, 2, 0],
      [6, 0.44, 0.9, 0.2, 0.5, 2, 0],
      [8, 0.12, 0.88, 0.2, 0.7, 2, 0],
    ]);
    lay(y, blister, (s) => (s < 3.3 ? paint.deep : paint.weathered), { n: 32, step: 0.25, seams: [3.3], tail: paint.pale }); // prettier-ignore
    lid(y.m, Array.from({ length: 24 }, (_, i) => blister.point(2.59, i / 24)), GLASS, 0.3); // prettier-ignore
  }
  return y.done();
}
