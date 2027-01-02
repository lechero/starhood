import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { AFT, FRONT, PORT, STARBOARD, at, coat, moved, paint, patch, sides, type Ctx } from '../kit';
import { block, hatch, keep } from './decatur-ii-parts';

// What she fights with and what she flies. All of it is built standing on station
// 120 with its foot at 0 and its front to the bow, and set down with `mounted`.

const S = 120;
const ringOf = (c: Ctx, z: number, r: number, hex: number, glow = coat(1)) => {
  const n = c.fine ? 36 : 14;
  const round = (k: number) => Array.from({ length: n + 1 }, (_, i): Vec3 => [at(S + k * Math.cos((i * 2 * Math.PI) / n)), k * Math.sin((i * 2 * Math.PI) / n), z]);
  c.b.patch([round(r), round(r - 0.35)], hex, glow);
};

/** The deck gun: a flat-faced house on a ring, and one long barrel. */
export function gun(c: Ctx) {
  const n = c.fine ? 32 : 12;
  kit.spin(c, S, 0, 0, [[4.3, -0.4], [4.3, 0.35], [4, 0.7], [3.4, 0.7]], paint.shaded, { seg: n });
  const house = keep(
    c,
    [
      { z: 0.6, s0: S - 4.6, s1: S + 4.4, w: 6.6, cut: 1.9, aft: 1.3 },
      { z: 2, s0: S - 4.8, s1: S + 4.2, w: 6.8, cut: 2, aft: 1.4 },
      { z: 4.9, s0: S - 3.7, s1: S + 0.6, w: 4, cut: 1.2, aft: 0.9 },
    ],
    paint.haze,
    paint.pale,
    0.2,
  );
  // The slot that the barrel moves in, and the barrel in its sleeve.
  const front = house(1, FRONT);
  patch(c, front.place, 1.5, front.h * 0.8, paint.gap, coat(1), 0.05);
  const along = (x: number): Vec3 => [at(S) + x, 0, 2.9 + x * 0.05];
  const barrel = (x0: number, x1: number, r0: number, r1: number, hex: number) => kit.tube(c, along(x0), along(x1), r0, hex, { r2: r1, seg: c.fine ? 14 : 5 });
  barrel(1.2, 4.6, 0.95, 0.8, paint.shaded);
  barrel(4.4, 8.4, 0.6, 0.54, paint.belt);
  barrel(8.3, 14.6, 0.44, 0.36, paint.shaded);
  barrel(14.4, 15.8, 0.58, 0.58, paint.belt);
  if (c.fine) barrel(15.75, 15.85, 0.36, 0.36, paint.tar);
  if (!c.fine) return;
  for (const side of sides) {
    const wall = house(1, side > 0 ? PORT : STARBOARD);
    hatch(c, moved(wall.place, side * 0.6, -0.3), 1.1, 1.4, paint.pale);
  }
  const back = house(1, AFT);
  patch(c, back.place, 1.5, 1.6, paint.shaded, coat(1), 0.06);
}

/** A close-in gun: a white dome that looks for what comes, over the barrels that stop it. */
export function closeIn(c: Ctx, aim = 1) {
  const n = c.fine ? 20 : 7;
  kit.spin(c, S, 0, 0, c.fine ? [[1.9, -0.3], [1.9, 0.4], [1.55, 0.7], [0, 0.7]] : [[1.9, -0.3], [1.9, 0.6], [0, 0.6]], paint.shaded, { seg: n });
  // The cradle and the barrels in it.
  for (const side of c.fine ? sides : []) c.b.box(at(S) - aim * 0.2, side * 1.05, 1.5, 1.5, 0.4, 1.9, paint.haze);
  const axis = (x: number, a: number, r: number): Vec3 => [at(S) + aim * x, r * Math.cos(a), 1.75 + x * 0.1 + r * Math.sin(a)];
  kit.tube(c, axis(-0.9, 0, 0), axis(1.3, 0, 0), 0.62, paint.belt, { seg: c.fine ? 12 : 5 });
  for (let i = 0; i < (c.fine ? 6 : 1); i++) kit.tube(c, axis(1.2, (i * Math.PI) / 3, c.fine ? 0.26 : 0), axis(4, (i * Math.PI) / 3, c.fine ? 0.26 : 0), c.fine ? 0.12 : 0.3, paint.gap, { seg: c.fine ? 6 : 4 });
  if (c.fine) kit.tube(c, axis(3.2, 0, 0), axis(3.45, 0, 0), 0.44, paint.shaded, { seg: 12 });
  const arc = c.fine ? [0, 0.3, 0.56, 0.78, 0.93, 1] : [0, 0.7, 1];
  kit.spin(c, S, 0, 2.35, [...(c.fine ? [[0.6, 0], [1.15, 0.15]] : [[1.15, 0]]), [1.15, 1.7], ...arc.slice(1).map((t) => [1.15 * Math.sqrt(1 - t * t), 1.7 + 1.15 * t])], paint.white, { seg: n });
}

/** A scout drone, 15 m long: a flat wedge between four small engines on arms. */
export function drone(c: Ctx) {
  const body = keep(
    c,
    [
      { z: 0.8, s0: S - 3.4, s1: S + 4.2, w: 1.6, cut: 0.5 },
      { z: 1.5, s0: S - 4, s1: S + 5, w: 2.9, cut: 1.1 },
      { z: 2.4, s0: S - 3.4, s1: S + 1.6, w: 1.5, cut: 0.5 },
    ],
    (tier) => (tier ? paint.pale : paint.shaded),
    paint.haze,
    0.12,
  );
  if (c.fine) {
    for (const side of sides) patch(c, body(1, side > 0 ? PORT : STARBOARD).place, 2.2, 0.3, paint.yellow, coat(1), 0.05);
    kit.spin(c, S + 3.4, 0, 0.3, [[0, 0], [0.45, 0.16], [0.55, 0.5], [0.4, 0.8]], paint.gap, { seg: 12 });
    c.b.box(at(S + 3.95), 0, 0.72, 0.12, 0.3, 0.3, paint.glass, 1);
  }
  for (const side of sides)
    for (const s of [2, -3]) {
      const hub: Vec3 = [at(S + s + 0.6), side * 3.2, 1.9];
      kit.tube(c, [at(S + s * 0.6), side * 0.9, 1.7], hub, 0.24, paint.shaded, { seg: c.fine ? 5 : 3, open: !c.fine });
      kit.spin(c, S + s + 0.6, side * 3.2, 1.1, c.fine ? [[0.5, 0], [0.8, 0.5], [0.8, 1.2], [0.45, 1.5], [0, 1.5]] : [[0.5, 0], [0.8, 0.8], [0, 1.5]], paint.belt, { seg: c.fine ? 12 : 5 });
      if (c.fine) kit.spin(c, S + s + 0.6, side * 3.2, 1.08, [[0.46, 0], [0, 0.1]], paint.hot, { seg: 12, glow: 0.7 });
      // The foot she stands on.
      if (c.fine) kit.tube(c, [at(S + s + 0.6), side * 3.2, 1.2], [at(S + s + 0.6), side * 3.2, 0.02], 0.14, paint.gap, { seg: 5 });
    }
}

/** A ship's boat in its cradle, orange so that it can be found: 18 m, with room for thirty. */
export function boat(c: Ctx) {
  const top = keep(
    c,
    [
      { z: 0.3, s0: S - 4.4, s1: S + 4.6, w: 1.4, cut: 0.5 },
      { z: 1, s0: S - 5.2, s1: S + 5.6, w: 2.8, cut: 1.1 },
      { z: 1.9, s0: S - 5.1, s1: S + 4.8, w: 2.6, cut: 1 },
      { z: 2.7, s0: S - 4.2, s1: S + 2.4, w: 1.5, cut: 0.5 },
    ],
    (tier) => (tier === 2 ? 0xe8813a : 0xd06a2c),
    paint.white,
    0.14,
  );
  if (!c.fine) return;
  for (const face of [FRONT, 1, 7]) patch(c, top(2, face).place, top(2, face).w * 0.7, 0.4, paint.glass, 0.5, 0.05);
  for (const s of [-3, 3]) c.b.box(at(S + s), 0, 0.25, 0.5, 3.1, 0.5, paint.shaded);
}

/** The white ring that nobody stands in when the gun turns. */
export function gunCircle(c: Ctx, r: number) {
  ringOf(c, 0.06, r, paint.white);
}

/** A launcher of decoys: six short tubes on a slant, in a frame. */
export function decoys(c: Ctx) {
  if (!c.fine) return;
  block(c, (a, u, l) => [at(S + u), -a, l], 2.6, 1.8, 0.5, paint.shaded);
  for (let i = 0; i < 3; i++)
    for (const s of [-0.45, 0.45]) {
      const y = (i - 1) * 0.8;
      kit.tube(c, [at(S + s), y, 0.4], [at(S + s + 0.5), y, 1.7], 0.32, paint.pale, { seg: 8 });
      kit.tube(c, [at(S + s + 0.49), y, 1.68], [at(S + s + 0.5), y, 1.71], 0.24, paint.tar, { seg: 8 });
    }
}
