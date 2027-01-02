import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import {
  AFT,
  FORE_PORT,
  FORE_STARBOARD,
  PORT,
  STARBOARD,
  at,
  bay,
  coat,
  flat,
  lettering,
  moved,
  paint,
  patch,
  radiator,
  sides,
  star,
  stripe,
  thrusters,
  type Ctx,
  type Place,
} from '../kit';
import { away, block, bulb, director, facing, door, keep, louvers, type Wall } from './decatur-ii-parts';

// Her stern: the drives in their armor, the landing deck over them, the bay of the
// drones, and the radiators that lie folded along her flanks.

/** The middle of the drives, and the top of the landing deck. */
export const axis = -3.6,
  landing = 12.4;
const mains: [number, number, number][] = [-9.5, 9.5].map((y) => [y, 0, 7.7]),
  small: [number, number, number][] = [-8.5, 8.5].map((z) => [0, z, 2.5]);

/** An eight-sided section about the drives: a width, a height and how much of its corners is gone. */
const section = (s: number, w: number, h: number, cut: number): Vec3[] =>
  (
    [
      [w / 2 - cut, -h / 2],
      [w / 2, cut - h / 2],
      [w / 2, h / 2 - cut],
      [w / 2 - cut, h / 2],
      [cut - w / 2, h / 2],
      [-w / 2, h / 2 - cut],
      [-w / 2, cut - h / 2],
      [cut - w / 2, -h / 2],
    ] as const
  ).map(([y, z]): Vec3 => [at(s), y, axis + z]);

export function drives(c: Ctx) {
  const faces = (rings: Vec3[][], tone: number | ((j: number) => number), out: (p: Vec3) => Vec3) =>
    facing(c, out, ({ b }) => {
      for (let i = 0; i < 8; i++)
        for (let j = 0; j + 1 < rings.length; j++)
          b.quad(rings[j][i], rings[j][(i + 1) % 8], rings[j + 1][(i + 1) % 8], rings[j + 1][i], typeof tone === 'number' ? tone : tone(j));
    });
  const aft = (): Vec3 => [-1, 0, 0],
    fore = (): Vec3 => [1, 0, 0],
    inward = (p: Vec3): Vec3 => [0, -p[1], axis - p[2]];
  const [w, h, cut] = [38, 24.4, 6.8];
  // Her hull swells into a collar of armor, and behind that her machinery lies open.
  const collar = [section(52, 27, 21, 6), section(43, 34.6, 23.4, 6.6), section(38.6, 34.6, 23.4, 6.6), section(37.8, 33, 21.8, 6.2)];
  faces(collar, (j) => (j < 2 ? paint.haze : paint.shaded), away(axis, 45));
  facing(c, aft, (b) => kit.cap(b, collar[3], paint.gap));
  faces([section(38, 26, 17.6, 5), section(29, 26, 17.6, 5)], paint.gap, away(axis));
  if (c.fine) machinery(c);
  // The block itself, open at the back, with the bells standing back in it.
  const mouth = section(3.2, w - 2.4, h - 2.4, cut - 0.8),
    lip = section(3.5, w - 4, h - 4, cut - 1.3),
    back = section(15, w - 5.4, h - 5.4, cut - 1.7);
  const front = section(30.2, w - 2.6, h - 2.6, cut - 0.8);
  faces([front, section(29, w, h, cut), section(5.2, w, h, cut), mouth], (j) => (j === 1 ? paint.haze : paint.shaded), away(axis, 17));
  facing(c, fore, (b) => kit.cap(b, front, paint.shaded));
  faces([mouth, lip], paint.pale, aft);
  faces([lip, back], paint.gap, inward);
  facing(c, aft, (b) => kit.cap(b, back, paint.tar));
  if (c.fine)
    for (let i = 0; i < 8; i++) {
      // Ribs along the inside of the mouth.
      for (const t of i % 4 === 1 ? [0.5] : i % 2 ? [0.5] : [0.16, 0.38, 0.62, 0.84]) {
        const p = (r: Vec3[], k: number, lift: number): Vec3 => {
          const a = r[i],
            b = r[(i + 1) % 8],
            q = a.map((v, n) => v + (b[n] - v) * k);
          const d = Math.hypot(q[1], q[2] - axis) || 1;
          return [q[0], q[1] * (1 - lift / d), axis + (q[2] - axis) * (1 - lift / d)];
        };
        const k = 0.35 / Math.hypot(lip[i][1] - lip[(i + 1) % 8][1], lip[i][2] - lip[(i + 1) % 8][2]);
        facing(c, inward, ({ b }) => b.quad(p(lip, t - k, 0.5), p(lip, t + k, 0.5), p(back, t + k, 0.5), p(back, t - k, 0.5), paint.belt));
        for (const e of [-k, k]) c.b.quad(p(lip, t + e, 0), p(lip, t + e, 0.5), p(back, t + e, 0.5), p(back, t + e, 0), paint.tar);
      }
    }
  // From afar the small ones need no more than their outline.
  for (const [y, z, r] of [...mains, ...small]) kit.bell(c.fine || r > 3 ? c : { ...c, mid: false }, y, r, { z: axis + z, frame: paint.belt, hot: paint.hot, root: 2 + r * (r > 3 ? 1.7 : 2.6) });
  beams(c, w, h, cut);
  plating(c, w, h, cut);
}

/** What lies open between the collar and the block: feed pipes, tanks and a few lamps. */
function machinery(c: Ctx) {
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * Math.PI) / 12,
      r = 1 / Math.max(Math.abs(Math.cos(a)) / 14, Math.abs(Math.sin(a)) / 9.6);
    const k = Math.min(1, 17.4 / (Math.abs(r * Math.cos(a)) + Math.abs(r * Math.sin(a))));
    const [y, z] = [r * k * Math.cos(a), axis + r * k * Math.sin(a)];
    const big = i % 3 === 1;
    kit.tube(c, [at(38), y, z], [at(29.5), y, z], big ? 0.95 : 0.42, big ? paint.belt : i % 3 ? paint.shaded : paint.pale, { seg: big ? 10 : 6, open: true });
    if (big) kit.tube(c, [at(34.6), y, z], [at(33.2), y, z], 1.15, paint.shaded, { seg: 10 });
  }
  for (const side of sides) for (const z of [-3, 3]) c.b.box(at(37), side * 14.6, axis + z, 0.4, 0.4, 0.7, paint.warm, 1.6);
}

/** The four beams that carry her push: each grips the hull, crosses the gap and runs the whole length of the block. */
function beams(c: Ctx, w: number, h: number, cut: number) {
  for (const side of sides)
    for (const up of sides) {
      const k = Math.SQRT1_2,
        out = [side * k, up * k],
        over = [-side * k, up * k];
      const mid = [side * (w / 2 - cut / 2), axis + up * (h / 2 - cut / 2)];
      const wide = cut * Math.SQRT2 * 0.72;
      // A section of the beam: how far it stands out of the face of the block, and how wide it is.
      const ring = (s: number, foot: number, top: number, k2: number): Vec3[] => {
        const p = (a: number, l: number): Vec3 => [at(s), mid[0] + over[0] * a + out[0] * l, mid[1] + over[1] * a + out[1] * l];
        const half = (wide / 2) * k2;
        return [p(-half, foot), p(-half + 0.5, top), p(half - 0.5, top), p(half, foot)];
      };
      const rings = [ring(51.4, -4.6, -2.6, 0.62), ring(46.5, -3.4, 0.5, 0.94), ring(43, -2, 1.5, 1), ring(5, -2, 1.5, 1), ring(3.6, -2, 0.6, 0.86)];
      // Away from the middle of the beam, so that its sides look sideways.
      const from = (p: Vec3): Vec3 => [(p[0] - at(28)) * 0.01, p[1] - mid[0] + out[0] * 3, p[2] - mid[1] + out[1] * 3];
      facing(c, from, ({ b }) => {
        for (let j = 0; j + 1 < rings.length; j++)
          for (let i = 0; i < 3; i++) b.quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i], i === 1 ? paint.pale : paint.haze);
        b.quad(...(rings[0] as [Vec3, Vec3, Vec3, Vec3]), paint.haze);
        b.quad(...(rings[4] as [Vec3, Vec3, Vec3, Vec3]), paint.shaded);
      });
      const top = (s: number): Place => (a, u, l) => [
        at(s + u),
        mid[0] + over[0] * a * side * up + out[0] * (1.5 + l),
        mid[1] + over[1] * a * side * up + out[1] * (1.5 + l),
      ];
      thrusters(c, top(11), 2.9);
      if (!c.fine) continue;
      for (const s of [20, 27, 40.5]) block(c, top(s), 3.6, 1.6, 0.35, paint.shaded, { bevel: 0.2 });
      patch(c, top(34), 1.1, 7, paint.yellow, coat(1), 0.06);
    }
}

/** Plates on the four flat sides of the block. */
function plating(c: Ctx, w: number, h: number, cut: number) {
  for (const side of sides) {
    const face = flat(17, side * (w / 2), axis, side > 0 ? 'port' : 'starboard');
    block(c, moved(face, side * 5.2, 0), 9, h - 2 * cut - 1.6, 0.6, paint.haze, { bevel: 0.45, top: paint.pale });
    louvers(c, moved(face, side * -6, 0), 9, h - 2 * cut - 3, 8);
  }
  const belly = flat(17, 0, axis - h / 2, 'down');
  for (const a of [-7.2, 7.2]) {
    block(c, moved(belly, a, 4.6), 9.6, 12, 0.6, paint.haze, { bevel: 0.45 });
    louvers(c, moved(belly, a, -7), 9, 7, 7);
  }
  block(c, belly, 2.6, 23, 1.2, paint.shaded, { bevel: 0.6 });
}

/** The landing deck, with her name on its edge where the stern of a ship has it. */
export function landingDeck(c: Ctx) {
  const z = landing;
  const deck = keep(
    c,
    [
      { z: 7.4, s0: 3.3, s1: 47, w: 28.4, cut: 1, aft: 3 },
      { z: z - 0.4, s0: 4.7, s1: 47, w: 28.4, cut: 1, aft: 3 },
      { z, s0: 5.2, s1: 47, w: 27.6, cut: 1, aft: 2.8 },
    ],
    (tier) => (tier ? paint.pale : paint.haze),
    paint.deck,
  );
  lettering(c, 'FARRAGUT', 3.1, deck(0, AFT).place);
  const middle = 24.5,
    r = 9.2,
    n = c.fine ? 44 : 16;
  const round = (k: number) => Array.from({ length: n + 1 }, (_, i): Vec3 => [at(middle + k * Math.cos((i * 2 * Math.PI) / n)), k * Math.sin((i * 2 * Math.PI) / n), z + 0.06]);
  c.b.patch([round(r), round(r - 0.6)], paint.white, coat(1));
  for (const y of [-2.7, 2.7]) stripe(c, [middle - 4.6, y], [middle + 4.6, y], 0.9, z + 0.06, paint.white);
  stripe(c, [middle, -2.7], [middle, 2.7], 0.9, z + 0.07, paint.white, coat(2));
  for (const y of [-11.6, 11.6]) stripe(c, [6, y], [45, y], 0.45, z + 0.06, paint.white);
  stripe(c, [7.6, -10], [7.6, 10], 0.45, z + 0.06, paint.yellow);
  if (c.fine) for (const side of sides) for (let s = 10; s < 46; s += 5) bulb(c, [at(s), side * 13.3, z + 0.12], 0.2, s % 10 ? paint.starboard : paint.white, 1.9);
  bulb(c, [at(4.7), 0, 11.9], 0.4, paint.white);
}

/** The house over the landing deck, and in it a bay for each drone. */
export function hangar(c: Ctx): { roof: number; s: number } {
  const floor = landing - 0.2,
    roof = 21.6;
  const house = keep(
    c,
    [
      { z: 9, s0: 47, s1: 86, w: 23, cut: 4.6, aft: 1.6 },
      { z: floor, s0: 47, s1: 85, w: 22.4, cut: 4.6, aft: 1.6 },
      { z: roof - 0.5, s0: 48.2, s1: 80.4, w: 19.4, cut: 4, aft: 1.5 },
      { z: roof, s0: 48.8, s1: 79.8, w: 18.4, cut: 3.8, aft: 1.4 },
    ],
    (tier, face) => (tier === 1 && face === AFT ? -1 : paint.haze),
  );
  // The wall with the two doors.
  const wall = house(1, AFT),
    [dw, dh] = [7.4, 6.6],
    foot = -wall.h / 2 + 0.35;
  const mid = (u: number) => (foot + (u ? dh : 0) + wall.h / 2) / wall.h;
  const [lo, hi] = [mid(0), mid(1)];
  const P = (a: number, u: number) => wall.place(a, foot + u, 0);
  const doors = [-4.5, 4.5];
  c.b.quad(wall.on(0, 0), wall.on(1, 0), wall.on(1, lo), wall.on(0, lo), paint.haze);
  c.b.quad(wall.on(0, hi), wall.on(1, hi), wall.on(1, 1), wall.on(0, 1), paint.haze);
  c.b.quad(wall.on(0, lo), P(doors[0] - dw / 2, 0), P(doors[0] - dw / 2, dh), wall.on(0, hi), paint.haze);
  c.b.quad(P(doors[0] + dw / 2, 0), P(doors[1] - dw / 2, 0), P(doors[1] - dw / 2, dh), P(doors[0] + dw / 2, dh), paint.haze);
  c.b.quad(P(doors[1] + dw / 2, 0), wall.on(1, lo), wall.on(1, hi), P(doors[1] + dw / 2, dh), paint.haze);
  for (const a of doors) bay(c, moved(wall.place, a, foot + dh / 2), dw, dh, 17);
  for (const face of [PORT, STARBOARD] as const) {
    const side: Wall = house(1, face),
      k = face === PORT ? 1 : -1;
    star(c, 3, moved(side.place, k * 8.4, 0.4));
    louvers(c, moved(side.place, k * -7.5, 1.2), 7, 3.6, 7);
    door(c, moved(side.place, k * -1.2, -side.h / 2 + 1.1));
  }
  for (const face of [FORE_PORT, FORE_STARBOARD]) louvers(c, house(1, face).place, 3, 4.4, 8);
  director(c, 77.2, 0, roof, 1.5, 0.12, 0.45);
  return { roof, s: 66 };
}

/**
 * Radiators in two rows along each flank, above her waist and below it. The heat comes
 * in at the waist. They lie shut like shingles, and swing out when nobody shoots.
 */
export function radiators(c: Ctx) {
  for (const side of sides)
    for (let i = 0; i < 3; i++) {
      const s1 = 95 - i * 14.6,
        s0 = s1 - 13.6;
      const leaf = (root: [number, number], tip: [number, number]) => {
        const p = (s: number, [y, z]: [number, number]): Vec3 => [at(s), side * y, z];
        // Away from a point just behind the middle of the leaf.
        const from = ([x, y, z]: Vec3): Vec3 => [x - at((s0 + s1) / 2), y - side * ((root[0] + tip[0]) / 2 - 0.2), z - (root[1] + tip[1]) / 2];
        facing(c, from, (b) => radiator(b, [p(s1, root), p(s1, tip), p(s0, tip), p(s0, root)], 0.5, 9));
      };
      leaf([17.2, 2.4], [16.2, 9.1]);
      leaf([16.4, -4.6], [14.5, -11]);
    }
}
