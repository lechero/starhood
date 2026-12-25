import type { Vec3 } from '../../lib/astro/kepler';
import { wedge, type Metric } from './clamps';
import { standing, type Bay } from './docking';
import { HullBuilder, strand } from './parts';

// A landing pad for small craft, in metres about its middle: X ahead, Z away
// from the deck. Nothing stands above the pad, because a craft rests on it. The
// clamps that hold her feet lie in wells, and so do the lamps.
export type Pad = {
  // Half the length and half the width.
  long: number;
  wide: number;
  paint: number;
  deck: number;
  metal: number;
  dark: number;
  lit: number;
  lamp: number;
  // How far the stalks reach down to the hull, and how far apart they stand.
  drop?: number;
  // The mirror image, for a pad to starboard.
  flip?: boolean;
};
export function landingPad(b: HullBuilder, bay: Pick<Bay, 'at' | 'out' | 'ahead'>, host: number, o: Pad) {
  const { long: l, wide: w, paint, deck, metal, dark, lit, lamp, drop = 6 } = o,
    side = o.flip ? -1 : 1;
  const one = new HullBuilder(),
    m: Metric = (x, y, z) => [x, side * y, z];
  const ring = (grow: number, z: number): Vec3[] =>
    (
      [
        [-l, -w * 0.5],
        [-l * 0.72, -w],
        [l * 0.72, -w],
        [l, -w * 0.5],
        [l, w * 0.5],
        [l * 0.72, w],
        [-l * 0.72, w],
        [-l, w * 0.5],
      ] as const
    ).map(([x, y]) => m(x + Math.sign(x) * grow, y + Math.sign(y) * grow, z));
  // The deck, its bright kerb and the belly.
  const kerb = [ring(-1.4, -0.95), ring(-1.2, -0.15), ring(-0.5, -0.15), ring(0, -0.6), ring(0, -1.6), ring(-2, -2.8)];
  for (let i = 0; i < 8; i++) one.patch(kerb.map((r) => [r[i], r[(i + 1) % 8]]), paint);
  for (const [r, hue] of [[kerb[0], deck], [kerb[5], dark]] as const) for (let i = 1; i < 7; i += 2) one.quad(r[0], r[i], r[i + 1], r[(i + 2) % 8], hue);
  const flat = (x0: number, x1: number, y0: number, y1: number, hue: number, glow = 0, z = -0.6) => one.quad(m(x0, y0, z), m(x1, y0, z), m(x1, y1, z), m(x0, y1, z), hue, glow);
  // A ring of light in the middle, arrows from both ends and a line of lamps
  // along each side.
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      p = (r: number, d: number) => m(r * Math.cos(a + d), r * Math.sin(a + d), -0.55);
    one.quad(p(w * 0.48, -0.11), p(w * 0.55, -0.11), p(w * 0.55, 0.11), p(w * 0.48, 0.11), i % 5 ? lamp : lit, 1.5);
  }
  flat(-0.5, 0.5, -w * 0.3, w * 0.3, lamp, 1);
  flat(-w * 0.3, w * 0.3, -0.5, 0.5, lamp, 1, -0.5);
  for (const d of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = d * (w * 0.7 + k * (l - w) * 0.26);
      for (const e of [-1, 1]) one.quad(m(x, 0, -0.55), m(x + d * 0.9, 0, -0.55), m(x + d * 2.2, e * 1.9, -0.55), m(x + d * 1.3, e * 1.9, -0.55), lit, 1.6);
    }
    for (let k = 0; k < 7; k++) flat((k / 3 - 1) * l * 0.66 - 0.5, (k / 3 - 1) * l * 0.66 + 0.5, d * (w - 1.9), d * (w - 2.5), k % 3 ? lamp : lit, 1.8);
    // Wells with the clamps for four feet, and hatches for hoses and stores.
    for (const e of [-1, 1]) {
      flat(d * l * 0.42 - 1.7, d * l * 0.42 + 1.7, e * w * 0.62 - 1.2, e * w * 0.62 + 1.2, dark);
      flat(d * l * 0.42 - 1.2, d * l * 0.42 + 1.2, e * w * 0.62 - 0.3, e * w * 0.62 + 0.3, metal, 0, -0.35);
    }
    flat(d * l * 0.8 - 1.4, d * l * 0.8 + 1.4, -w * 0.36, -w * 0.12, metal);
    // Stalks down to the hull.
    for (const e of [-1, 1]) {
      strand(one, [m(d * l * 0.66, e * w * 0.6, -2.4), m(d * l * 0.42, e * w * 0.42, -drop)], [0.9, 1.2], metal, { n: 6 });
      strand(one, [m(d * l * 0.2, e * w * 0.7, -2.6), m(d * l * 0.42, e * w * 0.42, -drop)], 0.6, paint, { n: 5 });
    }
  }
  // The gangway, folded under the kerb, and the box of the deck crew.
  for (let i = 0; i < 5; i++) wedge(one, m, [[-4.6, 3 + i * 1.7, 4.5 + i * 1.7, 1.2], [-2.2 - (i % 2) * 0.3, 3 + i * 1.7, 4.5 + i * 1.7, 1.2]], i % 2 ? metal : paint);
  wedge(one, (x, y, z) => m(x, y + w * 0.94, z), [[-5.6, -8, -1.4, 1.4], [-4.6, -8.8, -0.6, 2.1], [-2.6, -8.8, -0.6, 2.1]], paint);
  one.quad(m(-8.4, w * 0.94 + 2.14, -4.2), m(-1, w * 0.94 + 2.14, -4.2), m(-1, w * 0.94 + 2.14, -3.1), m(-8.4, w * 0.94 + 2.14, -3.1), lamp, 1.5);
  b.graft(one, standing(bay, host));
}
