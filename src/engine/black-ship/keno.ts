import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { yard } from '../new-species/craft-kit';

// The Keno Mk2, an ancestor of the Raptor so old that only models of her are
// left. This is one of those: 20 cm long, carved and painted by hand, on a
// stand, with the letters LT under one wing. Our own design. Lengths are in
// centimetres.
const GREEN = 0x5f7359,
  CREAM = 0xd9cfae,
  GLASS = 0x2b3b46,
  WOOD = 0x6a4a30,
  BRASS = 0xb08d4a,
  INK = 0x2a2420;

export function geometry() {
  const { x, m, done } = yard(20);
  /** Six flat faces: station, half beam, height and middle. */
  const six = ([s, half, high, middle]: number[]): Vec3[] =>
    [[1, 0], [0.5, 0.9], [-0.5, 0.9], [-1, 0], [-0.5, -0.9], [0.5, -0.9]].map(([y, z]) => [x(s), y * half, middle + z * high]); // prettier-ignore
  m.loft([[0, 0.12, 0.12, 0], [2.4, 0.62, 0.6, 0], [8, 1.15, 1.15, 0.1], [16.5, 0.9, 0.95, 0.1], [20, 0.62, 0.66, 0.1]].map(six), GREEN, INK); // prettier-ignore
  m.loft(
    [
      [5.2, 0.1, 0.1, 1.1],
      [6.8, 0.55, 0.62, 1.25],
      [9.4, 0.5, 0.5, 1.2],
      [11, 0.1, 0.1, 1.05],
    ].map(six),
    GLASS,
  );
  // A slab with its own thickness, from root to tip.
  const slab = (root: Vec3[], tip: Vec3[], thick: Vec3, tint: number) => {
    const ring = (edge: Vec3[]): Vec3[] =>
      [...edge, ...[...edge].reverse().map((p) => p.map((v, i) => v + thick[i]) as Vec3)]; // prettier-ignore
    m.loft([ring(root), ring(tip)], tint);
  };
  for (const side of sides) {
    slab([[x(8.4), side * 0.8, 0], [x(14.6), side * 0.8, 0]], [[x(11), side * 8.2, 0.35], [x(14), side * 8.2, 0.35]], [0, 0, 0.32], GREEN); // prettier-ignore
    slab([[x(11), side * 8.2, 0.3], [x(14), side * 8.2, 0.3]], [[x(11.5), side * 8.9, 0.33], [x(14), side * 8.9, 0.33]], [0, 0, 0.42], CREAM); // prettier-ignore
    // Two fins that lean outward.
    slab([[x(16.2), side * 0.6, 0.7], [x(19.4), side * 0.6, 0.7]], [[x(18.4), side * 2, 3.5], [x(20), side * 2, 3.5]], [0, side * 0.18, 0], CREAM); // prettier-ignore
    m.box(x(8), side * 3.1, 0.05, 4.6, 0.26, 0.26, INK);
  }
  // LT, as somebody cut it into the wood under the port wing.
  const cut = (s: number, y: number, long: number, wide: number) => m.box(x(s), y, 0.02, long, wide, 0.14, CREAM);
  cut(12.4, 3.4, 1.7, 0.26);
  cut(13.12, 3.75, 0.26, 0.9);
  cut(12.4, 5.2, 1.7, 0.26);
  cut(11.68, 5.2, 0.26, 1.1);
  // The stand.
  m.box(x(11.5), 0, -2.6, 0.3, 0.3, 3.4, BRASS);
  m.lathe(-4.9, x(11.5), 0, [[0, 0], [2.7, 0], [2.7, 0.35], [2.3, 0.7], [0, 0.7]], WOOD, 0, 'z', 12); // prettier-ignore
  return done();
}
