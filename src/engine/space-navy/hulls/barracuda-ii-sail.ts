import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, coat, figures, paint, type Ctx, type Place } from '../kit';
import { array, drawn, stood } from './barracuda-ii-form';
import { black } from './barracuda-ii-paint';

// The sail. It grows out of her back in one curve, and holds what she listens with.

const FOOT = 14.2,
  TOP = 31;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The plan of it at a height: its edges fore and aft, and its half width. */
const plan = (z: number) => {
  const t = (z - FOOT) / (TOP - FOOT);
  return { fore: mix(188, 178.5, t), aft: mix(147, 152.5, t), half: mix(4.5, 3, t) };
};
/** How thick it is from its fore edge, 0, to its after edge, 1: round in front, flat along the side, and sharp behind. */
const thick = (x: number) => {
  const f = 0.3;
  if (x < f) return Math.sqrt(Math.max(0, 1 - ((f - x) / f) ** 2));
  const t = (x - f) / (1 - f);
  return 1 - 0.95 * t ** 2.3;
};
/** The top of it slopes down a little to the stern. */
const tilt = (s: number, z: number) => z + ((s - 166) * 0.045 * Math.max(0, z - FOOT)) / (TOP - FOOT);

/** A place on its side, read from outside. */
export const onSail =
  (side: number, s0: number, z0: number): Place =>
  (a, u, lift) => {
    const s = s0 - side * a,
      z = z0 + u,
      { fore, aft, half } = plan(z);
    return [at(s), side * (half * thick((fore - s) / (fore - aft)) + lift), tilt(s, z)];
  };
/** A place on its roof. */
export const onRoof = (s: number, y = 0): Place => (a, u, lift) => [at(s + u), y - a, tilt(s + u, TOP) + lift];

function trunk(c: Ctx) {
  const m = c.fine ? 26 : 7,
    root = 3.4,
    brow = 1.1;
  const xs = Array.from({ length: m + 1 }, (_, i) => (1 - Math.cos((i / m) * Math.PI)) / 2);
  const ring = (z: number, out: number): Vec3[] => {
    const { fore, aft, half } = plan(Math.min(TOP, z)),
      f = fore + out * 1.3,
      a = aft - out * 1.3;
    const side = (k: number) =>
      xs.map((x): Vec3 => {
        const s = f - (f - a) * x;
        return [at(s), k * Math.max(0.01, (half + out) * thick(x)), tilt(s, z)];
      });
    return [...side(1), ...side(-1).reverse().slice(1, -1)];
  };
  const k = c.fine ? 8 : 2;
  const rows = [
    ...Array.from({ length: k + 1 }, (_, i) => {
      const a = ((i / k) * Math.PI) / 2;
      return ring(FOOT - 0.15 + root * (1 - Math.cos(a)), root * (1 - Math.sin(a)));
    }),
    ...(c.fine ? [20, 23, 26] : []).map((z) => ring(z, 0)),
    ...Array.from({ length: c.fine ? 5 : 2 }, (_, i, n = c.fine ? 4 : 1) => {
      const a = ((i / n) * Math.PI) / 2;
      return ring(TOP - brow + brow * Math.sin(a), -brow * (1 - Math.cos(a)));
    }),
  ];
  c.b.shell(rows, black.skin);
  // The roof, as strips from side to side.
  const top = rows.at(-1)!;
  c.b.patch(
    Array.from({ length: m + 1 }, (_, i) => [top[i], i && i < m ? top[top.length - i] : top[i]]),
    black.deck,
  );
}

/** The planes: flat as a hand, and all antenna. */
const HIGH = 25;
function planes(c: Ctx) {
  for (const side of kit.sides) {
    const rib = ([y, lead, trail, deep]: number[]) => ({ lead: [at(lead), side * y, HIGH] as Vec3, trail: [at(trail), side * y, HIGH] as Vec3, thick: deep });
    const ribs = [
      [2, 181, 160, 3],
      [3.9, 178.5, 161, 1.9],
      [5.2, 176.6, 161.6, 1.35],
      [11, 171.8, 161.2, 1],
      [17.4, 166.6, 160.4, 0.62],
      [18, 165.4, 161, 0.3],
    ];
    kit.blade(c, (c.fine ? ribs : [ribs[0], ribs[2], ribs[4]]).map(rib), [0, 0, 1], black.skin);
    if (!c.fine) continue;
    // The antenna in it, above and below.
    for (const face of [1, -1]) {
      const spot = (y: number, t: number): Vec3 => {
        const k = (y - 5.2) / (17.4 - 5.2);
        return [at(mix(176.6, 166.6, k) - t * mix(15, 6.2, k)), side * y, HIGH + face * (mix(0.66, 0.31, k) * (1 - 1.1 * (t - 0.42) ** 2) + 0.04)];
      };
      c.b.patch([6.4, 9, 12, 15.6].map((y) => [0.26, 0.42, 0.58].map((t) => spot(y, t))), black.panel, coat(1));
    }
  }
}

/** What she puts up to look and listen with, while the rest of her stays cold. */
function masts(c: Ctx) {
  // A mast is a blade and not a pole: thin to whoever is ahead.
  const column = (s: number, long: number, wide: number, tall: number, hex: number) => {
    const n = c.fine ? 12 : 6;
    const ring = (l: number, k: number) => Array.from({ length: n }, (_, i) => onRoof(s)((wide / 2) * k * Math.sin((i * 2 * Math.PI) / n), (long / 2) * k * Math.cos((i * 2 * Math.PI) / n), l));
    const rows = [ring(-0.2, 1), ring(tall - 0.25, 1), ring(tall, 0.7)];
    c.b.shell(rows, hex);
    kit.cap(c, rows[2], hex);
  };
  const head = (s: number, l0: number, long: number, wide: number, high: number, hex: number) => {
    const ring = (l: number, k: number) => [[-1, -1], [-1, 1], [1, 0.55], [1, -0.55]].map(([u, a]) => onRoof(s)((a * wide * k) / 2, (u * long * k) / 2, l));
    const rows = [ring(l0, 0.7), ring(l0 + high * 0.3, 1), ring(l0 + high * 0.72, 1), ring(l0 + high, 0.66)];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) c.b.quad(rows[j][i], rows[j][(i + 1) % 4], rows[j + 1][(i + 1) % 4], rows[j + 1][i], hex);
    kit.cap(c, rows[0], hex);
    kit.cap(c, rows[3], hex);
  };
  column(171, 2.2, 0.9, 7, black.edge);
  head(171.2, 6.6, 2.9, 1.9, 1.9, black.steel);
  column(166.6, 1.1, 0.5, 10.4, black.edge);
  column(162.2, 2.8, 1.2, 3.6, black.panel);
  head(162.2, 3.3, 3.6, 2.6, 1.3, black.edge);
  column(158.4, 0.6, 0.34, 8, black.steel);
}

/** Doors over the masts, a door for people, and rungs up to the roof. */
function fittings(c: Ctx) {
  for (const s of [155.6, 160.3, 164.6, 168.6, 174]) drawn(c, onRoof(s), [[-1.7, 0], [1.7, 0]], 0.14, black.skin);
  for (const side of kit.sides) {
    const door = onSail(side, 165.6, 19.2);
    stood(c, door, 1.5, 2.7, 0.14, black.panel, { bevel: 0.12, rim: black.edge });
    for (let i = 0; i < 9; i++) drawn(c, onSail(side, 163.2, 18.6 + i * 1.25), [[-0.5, 0], [0.5, 0]], 0.2, black.edge);
    // The joint where the sail can be taken off.
    drawn(c, onSail(side, 168, 17.9), [[-15.6, 0], [15.6, 0]], 0.16, black.edge, 1, 2);
  }
}

export function sail(c: Ctx, number: string) {
  trunk(c);
  planes(c);
  masts(c);
  if (c.fine) fittings(c);
  for (const side of kit.sides) {
    figures(c, number, 5.6, onSail(side, 158.4, 20.9));
    array(c, onSail(side, 173.6, 20.4), 2.4, black.panel, black.edge);
  }
  // Her running lights, for the harbor. At sea somebody puts a cap on them.
  kit.beacon(c, 163.4, 18, HIGH, paint.port, 0.55);
  kit.beacon(c, 163.4, -18, HIGH, paint.starboard, 0.55);
}
