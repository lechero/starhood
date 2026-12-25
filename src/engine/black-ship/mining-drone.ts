import type { Vec3 } from '../../lib/astro/kepler';
import { ball, block, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, lay, yard } from '../new-species/craft-kit';
import { band, bell, dark, disc, limb, round, run, shingle } from './civil-kit';

// The mining drone, 6 m: a cage round a tank, with a drill laser in front and
// eight arms round it. Two hundred of them feed the workshops of one black
// ship. Everything is in metres.
/** The cage in section, from the keel up the port side. */
const CAGE: [number, number][] = [
  [0.85, -1.3],
  [1.5, -0.62],
  [1.5, 0.62],
  [0.85, 1.3],
];

/** Where the elbows of the arms on one side are, across and up. */
const ARMS: [number, number][] = [
  [0.72, 1.36],
  [1.84, 0.5],
  [1.84, -0.5],
  [0.72, -1.36],
];

export function geometry() {
  const y = yard(6),
    { x, pen, m } = y;

  // ── The tank ──
  const tank = body(y, [disc(1.75, 0.45), disc(1.95, 0.76), disc(2.3, 0.95), disc(4.1, 0.95), disc(4.6, 0.8)]);
  lay(y, tank, (s) => (s > 2.9 && s < 3.3 ? dark.slate : dark.void), { seams: [2.3, 2.9, 3.3, 4.1], seam: 0.02, n: 24, bow: dark.slate, tail: dark.slate }); // prettier-ignore
  for (let i = 0; i < 6; i++) shingle(y, tank, [3.36, 4.02], [0.02 + i / 6, 0.14 + i / 6], 0.03, dark.slate, dark.rim, { rows: 1 }); // prettier-ignore
  // The hatch that the ore goes in by, on top and ahead.
  shingle(y, tank, [2.36, 2.84], [0.18, 0.32], 0.05, dark.slate, dark.rim, { rows: 2 });

  // ── The cage ──
  for (const s of [1.6, 3.1, 4.75]) {
    const r = s === 3.1 ? 0.05 : 0.07;
    const ring = [...CAGE, ...CAGE.map(([v, z]): [number, number] => [-v, z]).reverse()].map(([v, z]): Vec3 => [x(s), v, z]); // prettier-ignore
    ring.forEach((p, i) => {
      rod(pen, p, ring[(i + 1) % ring.length], r, dark.slate, { n: 6 });
      ball(pen, ...p, r * 1.5, dark.rim, 0, 6);
    });
  }
  for (const side of sides) {
    for (const [v, z] of CAGE) rod(pen, [x(1.45), side * v, z], [x(4.95), side * v, z], 0.06, dark.rim, { n: 6 });
    // Stays that hold the tank in the middle.
    for (const s of [2.4, 4])
      for (const z of sides) rod(pen, [x(s), side * 0.49, z * 0.76], [x(s), side * 0.85, z * 1.3], 0.05, dark.slate, { n: 5 }); // prettier-ignore
    rod(pen, [x(2.3), side * 1.5, -0.62], [x(2.3), side * 1.5, 0.62], 0.07, dark.slate, { n: 6 });
    rod(pen, [x(1.6), side * 1.5, 0.62], [x(3.1), side * 1.5, -0.62], 0.035, dark.slate, { n: 5 });
    rod(pen, [x(3.1), side * 1.5, -0.62], [x(4.75), side * 1.5, 0.62], 0.035, dark.slate, { n: 5 });
    // Runners to sit down on a rock with.
    limb(y, [[[x(1.5), side * 0.85, -1.36], 0.1, 0.06], [[x(1.8), side * 0.85, -1.45], 0.2, 0.1], [[x(4.6), side * 0.85, -1.45], 0.2, 0.1], [[x(4.9), side * 0.85, -1.36], 0.1, 0.06]], [0, 1, 0], dark.slate); // prettier-ignore
  }
  // The flat plate on top, where a small eye or tool can sit.
  block(pen, run(y, 2.55, 4.45), [-0.6, 0.6], [1.24, 1.42], dark.slate, { cut: 0.1 });
  for (const s of [2.75, 4.25]) m.box(x(s), 0, 1.3, 0.12, 1.75, 0.08, dark.rim);

  // ── The drill ──
  // A long tube through the front of the cage, with a hot lens between three fingers.
  round(y, [0, 0], [[0.62, 0.17], [0.66, 0.24], [1.1, 0.26], [1.14, 0.34], [1.8, 0.4]], [dark.rim, dark.slate, dark.rim, dark.slate], { n: 14, cap: dark.void }); // prettier-ignore
  for (const s of [0.78, 0.92, 1.3, 1.5]) band(y, s, 0, 0, s < 1.1 ? 0.25 : 0.36, 0.025, 0.05, dark.rim, 14);
  m.lathe(x(0.6), 0, 0, [[0.12, 0], [0.07, -0.02], [0, 0.05]], dark.ember, 1.9, 'x', 14); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3,
      across: Vec3 = [0, -Math.sin(a), Math.cos(a)];
    const at = (s: number, r: number): Vec3 => [x(s), r * Math.cos(a), r * Math.sin(a)];
    limb(
      y,
      [
        [at(1, 0.28), 0.14, 0.08],
        [at(0.55, 0.34), 0.12, 0.08],
        [at(0.18, 0.2), 0.03, 0.03],
      ],
      across,
      dark.rim,
    );
  }

  for (const side of sides) {
    // ── Four of the eight arms ──
    // Each folds out from the front of the cage and closes on the rock with two fingers.
    for (const [v, z] of ARMS) {
      const r = Math.hypot(v, z),
        out: Vec3 = [0, (side * v) / r, z / r],
        flat: Vec3 = [0, -out[2], out[1]];
      const at = (s: number, k: number): Vec3 => [x(s), side * v * k, z * k];
      limb(y, [[at(1.75, 0.78), 0.2, 0.18], [at(1.3, 1), 0.22, 0.2], [at(1.1, 0.98), 0.18, 0.16]], flat, dark.slate, dark.rim); // prettier-ignore
      ball(pen, ...at(1.3, 0.98), 0.13, dark.rim, 0, 8);
      limb(y, [[at(1.14, 0.98), 0.12, 0.1], [at(0.72, 0.92), 0.14, 0.1], [at(0.5, 0.84), 0.11, 0.09]], flat, dark.void, dark.rim); // prettier-ignore
      ball(pen, ...at(0.5, 0.84), 0.09, dark.rim, 0, 8);
      for (const k of [0.95, 0.68])
        limb(y, [[at(0.5, 0.84), 0.09, 0.07], [at(0.26, k), 0.08, 0.06], [at(0.012, 0.8), 0.03, 0.03]], flat, dark.void, dark.rim); // prettier-ignore
    }

    // ── Two small engines ──
    for (const z of [-0.62, 0.62]) {
      round(y, [side * 1.05, z], [[4.6, 0.12], [4.8, 0.26], [5.5, 0.27], [5.7, 0.2]], [dark.slate, dark.void, dark.slate], { n: 14 }); // prettier-ignore
      band(y, 5.15, side * 1.05, z, 0.27, 0.02, 0.08, dark.rim, 14);
      bell(y, 6, side * 1.05, z, 0.25, 0.5, { ...dark.fire, n: 14 });
    }
  }
  // The box that thinks and the cell that feeds her, between the engines.
  block(pen, run(y, 4.55, 5.55), [-0.72, 0.72], [-0.62, 0.62], dark.slate, { cut: 0.14 });
  for (const z of spread(4, -0.36, 0.36)) m.box(x(5.56), 0, z, 0.05, 1, 0.06, dark.rim);
  for (const side of sides)
    for (const z of sides)
      rod(pen, [x(5.1), side * 0.66, z * 0.4], [x(5.1), side * 1.05, z * 0.62], 0.08, dark.rim, { n: 5 });
  return y.done();
}
