import type { Vec3 } from '../../lib/astro/kepler';
import { ball, block, rod } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, panel, yard, type Cut } from '../new-species/craft-kit';
import { dark, limb, run, shingle, wide } from './civil-kit';

// The Mantis, 10 m: a low black tank on six legs, with two gun arms folded in
// front of her like those of the insect. She rides under a shuttle, so her
// back is flat. Everything is in metres.
const tail: Cut[] = [
  [5.4, 0.86, 0.86, -0.42, 0.12, 2.6, 0],
  [6.4, 1.22, 0.98, -0.56, 0.14, 2.6, 0],
  [8, 1.16, 0.9, -0.48, 0.16, 2.6, 0],
  [9.3, 0.68, 0.62, -0.16, 0.2, 2.4, 0],
  [9.86, 0.24, 0.36, 0.06, 0.22, 2.2, 0],
];
const chest: Cut[] = [
  [2.5, 0.42, 0.62, -0.2, 0.2, 2.6, 0],
  [3.1, 0.78, 0.9, -0.4, 0.16, 2.8, 0],
  [4.4, 1.04, 1.06, -0.52, 0.14, 3, 0],
  [5.7, 0.98, 1.02, -0.5, 0.14, 3, 0],
];
const head: Cut[] = [
  [0.95, 0.12, 0.2, -0.06, 0.08, 2.4, 0],
  [1.4, 0.4, 0.44, -0.16, 0.14, 2.6, 0],
  [2, 0.72, 0.62, -0.18, 0.22, 2.4, 0],
  [2.45, 0.56, 0.6, -0.08, 0.24, 2.4, 0],
];

export function geometry() {
  const y = yard(10),
    { x, pen, m } = y;
  const aft = body(y, tail),
    mid = body(y, chest),
    face = body(y, head);
  lay(y, aft, dark.void, { seams: [6.5, 7.5, 8.5], seam: 0.04, n: 24, step: 0.6, bow: dark.void, tail: dark.rim });
  lay(y, mid, dark.void, { n: 24, step: 0.6, bow: dark.slate, tail: dark.slate });
  lay(y, face, dark.slate, { n: 24, step: 0.3, bow: dark.rim, tail: dark.void });
  rod(pen, [x(2.2), 0, 0.22], [x(2.9), 0, 0.22], 0.36, dark.void, { n: 12 });

  // ── The shell ──
  // Broad plates over her back, each one sharp in the middle toward the stern.
  for (const [s0, s1, tint] of [
    [5.95, 6.9, dark.slate],
    [7, 7.94, dark.void],
    [8.04, 9.05, dark.slate],
  ])
    for (const side of sides) {
      const near = (t: number) => (side > 0 ? 0.25 - t : 0.25 + t);
      shingle(y, aft, [s0, s1], (u) => [near(0.012), near(0.235 - 0.13 * u * u)], 0.06, tint, dark.rim, { rows: 5 });
    }
  for (const side of sides) {
    const near = (t: number) => (side > 0 ? 0.25 - t : 0.25 + t);
    shingle(y, mid, [2.95, 5.5], (u) => [near(0.1 + 0.03 * u), near(0.23 - 0.02 * u)], 0.06, dark.slate, dark.rim, { rows: 5 }); // prettier-ignore
    // Two narrow eyes that glow like the slot of an engine.
    shingle(y, face, [1.42, 1.98], (u) => [near(0.135 - 0.01 * u), near(0.16 + 0.004 * u)], 0.03, dark.fire.drive, dark.rim, { rows: 3, glow: 1.3 }); // prettier-ignore
    limb(y, [[[x(1.5), side * 0.26, 0.42], 0.05, 0.05], [[x(1.1), side * 0.4, 0.72], 0.035, 0.035], [[x(0.62), side * 0.46, 0.8], 0.01, 0.01]], [0, 1, 0], dark.rim); // prettier-ignore
    // Jaws: the winch under her chin has two hooks.
    limb(y, [[[x(1.7), side * 0.34, -0.12], 0.14, 0.12], [[x(1.2), side * 0.3, -0.34], 0.1, 0.1], [[x(0.95), side * 0.1, -0.3], 0.02, 0.03]], [0, 1, 0], dark.rim); // prettier-ignore
    // The eyes that the shuttle hangs her by.
    for (const s of [3.7, 6.3]) block(pen, run(y, s - 0.16, s + 0.16), wide(side, 0.62, 0.74), [0.8, 1.2], dark.rim, { cut: 0.05 }); // prettier-ignore
    // Hot slots on her flanks, over the motors of the legs.
    for (const s of [5.62, 7.62]) panel(y, aft.spot(s + 0.5, side > 0 ? 0.985 : 0.515), 0.62, 0.07, [-0.05, 0.03], dark.ember, { glow: 0.8 }); // prettier-ignore
  }
  // The ring for the turret, on the flat of her back.
  block(pen, run(y, 4.05, 5.45), [-0.62, 0.62], [0.9, 1.14], dark.slate, { cut: 0.14 });

  for (const side of sides) {
    const at = (s: number, v: number, z: number): Vec3 => [x(s), side * v, z];

    // ── Three legs ──
    for (const [hip, knee, foot] of [
      [3.35, 2.75, 2.3],
      [4.9, 4.9, 4.95],
      [6.3, 7.1, 7.75],
    ]) {
      const lean = (foot - hip) * 0.35;
      const along: Vec3 = [Math.cos(lean * 0.6), side * Math.sin(lean * 0.6), 0];
      ball(pen, ...at(hip, 0.98, -0.12), 0.27, dark.slate, 0, 8);
      limb(y, [[at(hip, 0.9, -0.12), 0.34, 0.26], [at((hip + knee) / 2, 1.4, 0.34), 0.42, 0.3], [at(knee, 1.82, 0.56), 0.26, 0.22]], along, dark.slate, dark.rim); // prettier-ignore
      ball(pen, ...at(knee, 1.82, 0.54), 0.17, dark.rim, 0, 8);
      limb(y, [[at(knee, 1.8, 0.62), 0.24, 0.2], [at((knee + foot) / 2, 2.02, -0.4), 0.3, 0.2], [at(foot, 2.06, -1.62), 0.12, 0.1]], along, dark.void, dark.rim); // prettier-ignore
      limb(y, [[at(knee, 1.95, 0.44), 0.08, 0.05], [at((knee + foot) / 2, 2.15, -0.4), 0.09, 0.05], [at(foot, 2.13, -1.3), 0.04, 0.03]], along, dark.rim); // prettier-ignore
      block(pen, [x(foot) - 0.24, x(foot) + 0.24], wide(side, 1.87, 2.25), [-1.75, -1.6], dark.slate, { cut: 0.08 });
    }

    // ── A gun arm, folded ──
    // The shoulder, the thick upper arm that hides the gun, and the forearm
    // folded back against it with its toothed edge inside.
    ball(pen, ...at(2.95, 0.84, 0.2), 0.3, dark.slate, 0, 10);
    limb(y, [[at(3, 0.84, 0.2), 0.34, 0.3], [at(2.5, 1.2, -0.12), 0.34, 0.32], [at(2.15, 1.3, -0.12), 0.26, 0.26]], [0, 0.35 * side, 0.94], dark.slate, dark.rim); // prettier-ignore
    limb(y, [[at(2.5, 1.3, -0.34), 0.26, 0.24], [at(1.7, 1.33, 0.32), 0.42, 0.56], [at(0.75, 1.36, 1.14), 0.38, 0.52], [at(0.34, 1.36, 1.44), 0.28, 0.34]], [0, 1, 0], dark.void, dark.slate); // prettier-ignore
    ball(pen, ...at(0.42, 1.36, 1.4), 0.24, dark.rim, 0, 10);
    limb(y, [[at(0.3, 1.36, 1.52), 0.2, 0.22], [at(0.26, 1.36, 1.0), 0.2, 0.24], [at(0.72, 1.34, 0.28), 0.14, 0.18], [at(1.42, 1.3, -0.5), 0.03, 0.04]], [0, 1, 0], dark.slate, dark.rim); // prettier-ignore
    for (const t of [0.2, 0.4, 0.6, 0.8]) limb(y, [[at(0.32 + t * 1, 1.35, 0.92 - t * 1.32), 0.07, 0.14], [at(0.56 + t * 0.98, 1.35, 1.02 - t * 1.3), 0.02, 0.02]], [0, 1, 0], dark.rim); // prettier-ignore
    // The lid over the muzzle. It slides aside when she raises the arm.
    block(pen, run(y, 0, 0.36), wide(side, 1.24, 1.48), [1.26, 1.62], dark.slate, { cut: 0.06 });
    m.box(x(0.18), side * 1.36, 1.64, 0.3, 0.05, 0.06, dark.rim);
    limb(y, [[at(2.1, 1.36, 0.42), 0.08, 0.06], [at(1.2, 1.38, 1.16), 0.1, 0.06], [at(0.62, 1.37, 1.6), 0.05, 0.05]], [0, 1, 0], dark.rim); // prettier-ignore
  }
  // The tail, with the slot her motors breathe through.
  limb(
    y,
    [
      [[x(9.6), 0, 0.3], 0.5, 0.2],
      [[x(9.996), 0, 0.24], 0.16, 0.06],
    ],
    [0, 1, 0],
    dark.rim,
  );
  panel(y, aft.spot(9.42, 0.25), 0.3, 0.5, [-0.05, 0.04], dark.fire.drive, { glow: 1.2 });
  return y.done();
}
