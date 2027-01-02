import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, figures, moved, mounted, paint, patch, ports, sides, type Ctx, type Hull } from '../kit';
import { decoys } from './decatur-ii-arms';
import { block, bulb, hatch, louvers } from './decatur-ii-parts';

// What lies on her skin: lines, hatches, lamps and plates, above and below alike.

/** A line of paint along the edge of her deck or her keel, so far in from it. */
function edgeLine(c: Ctx, hull: Hull, face: 'deck' | 'keel', s0: number, s1: number, inset: number, wide: number, hex: number) {
  const n = Math.max(1, Math.round((s1 - s0) / (c.fine ? 6 : 18))),
    corner = (s: number) => hull.frame(s)[face === 'deck' ? hull.frame(s).length - 1 : 0],
    lift = face === 'deck' ? 0.06 : -0.06;
  for (const side of sides)
    for (let i = 0; i < n; i++) {
      const p = (s: number, k: number): Vec3 => {
        const [y, z] = corner(s);
        return [at(s), side * (y - inset - k), z + lift];
      };
      const [a, b] = [s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n];
      c.b.quad(p(a, 0), p(b, 0), p(b, wide), p(a, wide), hex, coat(1));
    }
}
/** A frame of paint round a block of cells. */
function frame(c: Ctx, hull: Hull, face: 'deck' | 'keel', s: number, long: number, wide: number, hex: number) {
  for (const k of [-1, 1]) {
    patch(c, moved(hull[face](s), (k * wide) / 2, 0), 0.35, long, hex, coat(1), 0.07);
    patch(c, moved(hull[face](s), 0, (k * long) / 2), wide, 0.35, hex, coat(1), 0.08);
  }
}
/** Two posts to make a rope fast to. Every harbor has somebody who throws one. */
function bollards(c: Ctx, hull: Hull, face: 'deck' | 'keel', s: number, y: number) {
  if (!c.fine) return;
  for (const side of sides)
    mounted(c, hull[face](s, side * y), (b) => {
      b.b.box(0, 0, 0.12, 2.2, 0.9, 0.3, paint.shaded);
      for (const x of [-0.65, 0.65]) kit.spin(b, 120 + x, 0, 0.2, [[0.3, 0], [0.3, 0.7], [0.42, 0.75], [0.42, 0.95], [0, 0.98]], paint.pale, { seg: 10 });
    });
}

export function deck(c: Ctx, above: Hull) {
  edgeLine(c, above, 'deck', 87, 228, 0.9, 0.3, paint.white);
  frame(c, above, 'deck', 176, 18.6, 11.2, paint.yellow);
  bollards(c, above, 'deck', 217, 2.4);
  bollards(c, above, 'deck', 89, 9.6);
  const staff = above.deck(235)(0, 0, 0);
  kit.tube(c, staff, [staff[0], 0, staff[2] + 2], 0.14, paint.shaded, { seg: 5 });
  bulb(c, [staff[0], 0, staff[2] + 2.2], 0.36, paint.white);
  if (!c.fine) return;
  for (let s = 208; s < 226; s += 4) patch(c, above.deck(s), 0.35, 2.4, paint.white, coat(1), 0.07);
  for (const side of sides) {
    hatch(c, above.deck(188, side * 5), 2.2, 2.2);
    hatch(c, above.deck(163, side * 7.2), 2, 2.6);
    hatch(c, above.deck(211, side * 2.8), 1.6, 1.8);
    mounted(c, above.deck(93.5, side * 8.6), decoys);
  }
  // The store hatch between tower and hangar, and the crane that serves it, folded.
  const store = above.deck(91);
  block(c, store, 8, 6.4, 0.5, paint.shaded, { bevel: 0.25, top: paint.belt });
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) patch(c, moved(store, (i - 2.5) * 1.3, k * 3.9), 0.7, 0.5, paint.yellow, coat(1), 0.07);
  const z = above.deck(91)(0, 0, 0)[2];
  const [hip, knee, hand]: Vec3[] = [
    [at(87.6), 6.4, z + 2.6],
    [at(87.8), -3.4, z + 3.4],
    [at(88), 3.8, z + 1.7],
  ];
  kit.spin(c, 87.6, 6.4, z, [[1, 0], [0.9, 0.5], [0.7, 0.6], [0.7, 2.6], [0, 2.8]], paint.yellow, { seg: 12 });
  kit.tube(c, hip, knee, 0.5, paint.yellow, { r2: 0.36, seg: 6 });
  kit.tube(c, knee, hand, 0.3, paint.pale, { r2: 0.22, seg: 6 });
}

export function flanks(c: Ctx, above: Hull, below: Hull, number: string) {
  for (const side of sides) {
    figures(c, number, 7.4, above.on(2, side, 207, 0.52));
    ports(c, above.on(2, side, 145, 0.36), 32, 24, 0.5);
    if (!c.fine) continue;
    ports(c, above.on(2, side, 136, 0.7), 14, 10, 0.45);
    // Doors for stores, hatches, and a fuel point with its yellow frame.
    for (const s of [119, 130.5, 142]) hatch(c, below.on(1, side, s, 0.5), 9.4, 3.6, paint.haze);
    louvers(c, below.on(1, side, 170, 0.5), 5, 2.6, 5);
    block(c, above.on(2, side, 169.5, 0.45), 3, 3, 0.2, paint.yellow);
    block(c, above.on(2, side, 169.5, 0.45), 2.3, 2.3, 0.32, paint.shaded, { bevel: 0.15 });
    for (const s of [180, 184.5]) hatch(c, above.on(2, side, s, 0.72), 2.6, 1.6, paint.haze);
    for (const s of [128, 176]) bulb(c, above.on(1, side, s, 0.5)(0, 0, 0.2), 0.22, paint.warm, 1.8);
  }
}

export function belly(c: Ctx, below: Hull, number: string) {
  // Most ships that come to her look at her from below, so her number is there too.
  figures(c, number, 7.2, below.keel(61));
  frame(c, below, 'keel', 158.5, 18.6, 10.8, paint.yellow);
  frame(c, below, 'keel', 80, 18.6, 11.2, paint.yellow);
  bulb(c, below.keel(69.5)(0, 0, 0.3), 0.4, paint.white);
  if (!c.fine) return;
  edgeLine(c, below, 'keel', 54, 142, 0.4, 0.28, paint.shaded);
  for (const side of sides) {
    // Armor over what is soft in her.
    for (const [s, long] of [
      [66, 17],
      [85, 17],
      [104, 17],
      [123, 17],
      [141.5, 16],
    ])
      hatch(c, below.on(0, side, s, 0.5), long, 4.6, paint.belt);
    hatch(c, below.keel(97.4, side * 4.6), 2.2, 2.6);
    hatch(c, below.keel(147, side * 4.2), 1.8, 2.4);
  }
}
