import { BufferAttribute, BufferGeometry, Color } from 'three';
import { hullShapes, oldHullGeometry, type HullLook } from '../old-hulls';
import type { Caller } from '../../lib/uncharted/company-callers';
import { girthOf } from './hull-girth';
import { nameBars } from './name-board';

// A ship of the company, as she leaves the works: the hull is the one that
// old-hulls.ts draws, with the paint of her class changed for ours, and her name
// in lights on both sides and on her back. Everything is read off the shape
// itself, so a hull that is new gets the same without a line here.

/** Windfall's own teal, and what the boards are made of. */
export const livery = { coat: 0x1b8d88, plate: 0x0d1a26, edge: 0x2fb7ac, ink: 0xfdf3dc, gold: 0xffb640 };

/** Her hull, bow along +y. While the yard has her she keeps the paint she was found in. */
export function companyHull({ hull, use, fit, sound, works, coat }: Pick<Caller, 'hull' | 'use' | 'fit' | 'sound' | 'works' | 'coat'>, detail = 0.8): BufferGeometry {
  const ready = use && !works, look = { use: ready ? use : undefined, fit, sound } as HullLook;
  const geometry = oldHullGeometry(hull, look, detail);
  if (!ready) return geometry;
  const paint = geometry.getAttribute('color'), was = new Color(hullShapes[hull].fresh), now = new Color(coat ?? livery.coat);
  for (let i = 0; i < paint.count; i++)
    if (Math.abs(paint.getX(i) - was.r) + Math.abs(paint.getY(i) - was.g) + Math.abs(paint.getZ(i) - was.b) < 0.01) paint.setXYZ(i, now.r, now.g, now.b);
  return geometry;
}
/** One word for all that makes two of them look alike. */
export const hullKey = ({ hull, use, fit, works, sound, coat }: Pick<Caller, 'hull' | 'use' | 'fit' | 'sound' | 'works' | 'coat'>) => 'Company/' + JSON.stringify([hull, works ? undefined : use, fit, use && !works ? 0 : Math.round(sound / 10), coat]);

export type Bell = [x: number, y: number, z: number, radius: number];
/** Her engine bells: whatever is round and ends at her stern. */
export function bellsOf(geometry: BufferGeometry): Bell[] {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, p = geometry.getAttribute('position'), index = geometry.index!, cut = min.y + (max.y - min.y) * 0.02;
  // Corners that touch are one, and so are the corners of a plate.
  const first = new Map<string, number>(), up = new Map<number, number>();
  const top = (i: number): number => { let at = i; while (up.get(at) !== at) at = up.get(at)!; return at; };
  const spot = (i: number) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), at = first.get(key) ?? i;
    first.set(key, at);
    if (!up.has(at)) up.set(at, at);
    return at;
  };
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k)).filter((c) => p.getY(c) < cut).map(spot);
    for (const corner of corners.slice(1)) up.set(top(corner), top(corners[0]));
  }
  const groups = new Map<number, number[]>();
  for (const i of up.keys()) { const at = top(i); groups.set(at, [...(groups.get(at) ?? []), i]); }
  const round = [...groups.values()].flatMap((of): Bell[] => {
    const xs = of.map((i) => p.getX(i)), zs = of.map((i) => p.getZ(i)), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const wide = x1 - x0, high = z1 - z0;
    return of.length >= 8 && wide > 1 && Math.abs(wide - high) < 0.2 * wide ? [[(x0 + x1) / 2, min.y, (z0 + z1) / 2, wide / 2]] : [];
  }).sort((a, b) => b[3] - a[3]);
  // A bell has hoops about it and a wall inside: the widest stands for them all. What is much smaller than the widest is a lamp, or the tip of a tail.
  return round.filter(([x, , z, r], i) => r > round[0][3] * 0.45 && !round.slice(0, i).some((b) => Math.hypot(b[0] - x, b[2] - z) < b[3] * 0.5));
}

/** Her name on both sides and on her back, in the frame of the hull. Nothing when it has no letter that can be lit. */
export function nameBoards(name: string, geometry: BufferGeometry, edge: string | number = livery.edge, mark: string | number = livery.gold): BufferGeometry | undefined {
  const { bars, wide } = nameBars(name, 18);
  if (!bars.length) return;
  const girth = girthOf(geometry), long = girth.bow - girth.stern, mid = girth.stern + long * 0.56;
  const near = girth.slices.filter((s) => Math.abs(s.at - mid) < long * 0.2);
  const most = (of: 'side' | 'deck' | 'keel') => Math.max(...near.map((s) => s[of])), usual = near.map((s) => s.side).sort((a, b) => a - b)[near.length >> 1];
  // Yards and rings stand out from her hull, and masts from her deck. A name goes on the hull, and none goes over the masts.
  const side = most('side') > usual * 1.6 ? usual : most('side'), masts = most('deck') > side * 2.5, deck = masts ? side : most('deck'), keel = masts ? Math.min(side, most('keel')) : most('keel');
  // The mark stands before the name, and there is a margin all round.
  const cells = wide + 7, cell = Math.min((long * 0.4) / cells, (Math.min(deck + keel, side * 2.4) * 0.62) / 7);
  const xyz: number[] = [], rgb: number[] = [], index: number[] = [], tone = new Color();
  const boards: ((u: number, v: number, out: number) => [number, number, number])[] = [
    (u, v, out) => [-side - out, mid - u, (deck - keel) / 2 + v],
    (u, v, out) => [side + out, mid + u, (deck - keel) / 2 + v],
    (u, v, out) => [-v, mid + u, deck + out],
  ];
  for (const put of masts ? boards.slice(0, 2) : boards) {
    const quad = (corners: [number, number][], out: number, color: string | number) => {
      const n = xyz.length / 3;
      tone.set(color);
      for (const [u, v] of corners) {
        xyz.push(...put(u * cell, v * cell, out));
        rgb.push(tone.r, tone.g, tone.b);
      }
      for (let i = 2; i < corners.length; i++) index.push(n, n + i - 1, n + i);
    };
    const box = (x: number, y: number, w: number, h: number): [number, number][] => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
    quad(box(0, 0, cells + 0.7, 7.7), 0.5, edge);
    quad(box(0, 0, cells, 7), 0.62, livery.plate);
    // Dark from behind as well, and two posts where there is nothing under it.
    quad(box(0, 0, cells + 0.7, 7.7), 0.4, livery.plate);
    for (const at of [-0.34, 0.34]) for (const [u, v] of [[0.35, 0], [0, 0.35]]) {
      const n = xyz.length / 3;
      for (const [turn, out] of [[1, 0.4], [-1, 0.4], [-1, -side * 0.45], [1, -side * 0.45]]) { xyz.push(...put((at * cells + u * turn) * cell, v * turn * cell, out)); rgb.push(tone.r, tone.g, tone.b); }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const at = -cells / 2 + 3;
    quad([[at - 2, 0], [at, -2.5], [at + 2, 0], [at, 2.5]], 0.74, mark);
    quad([[at - 0.8, 0], [at, -1], [at + 0.8, 0], [at, 1]], 0.86, livery.plate);
    for (const [x, y, w, h] of bars) quad(box(x + 2.5, y, w, h), 0.74, livery.ink);
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  out.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  out.setIndex(index);
  return out;
}
