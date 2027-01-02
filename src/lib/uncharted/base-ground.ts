import { galleryFor } from './bays';
import { PAD, roomScale, type RockForm, type V3 } from './rock-form';

// The ground round the rig of a base: a level place for the works of every
// bay, which one a bay gets, and where the slip, the name of a town and its
// ferries find room. All of it follows from the rock and the order the bays
// were cut in, so a base stands the same every time one looks.

/** The works of a bay stand within so many metres of their middle, on a rock of full size. */
export const PLOT = 13;
/** No works but the slip are higher than this over their ground. */
export const WORKS_HIGH = 21;
export interface Plot {
  /** Which way from the rig it lies: 0 is the side with the doors, and right of that is plus. */
  way: number;
  at: V3;
  /** Out of the ground. */
  up: V3;
  /** The way its front looks: to whoever comes to see the base. */
  front: V3;
  r: number;
}
/** A rock of kilometres has a second ring of places outside the first, these ways from the rig. */
const OUTER = [-54, 54, -98, 98, -76, 76, -120, 120, -142, 142, -65, 65];
/** Which ways the places lie, for a rock with so many. The last is the one the slip takes, if there is one. */
const ways = (of: number) => (of <= 3 ? [-82, 82, 180] : of <= 5 ? [-45, 45, -100, 100, 180] : [-38, 38, -78, 78, -118, 118, 0, ...OUTER.slice(0, of - 8), 180]).map((a) => (a * Math.PI) / 180);
/** How much further out than the first ring a place is. The pit in front of the rig keeps its rim. */
const further = (i: number) => (i >= 17 ? 74 : 43);
/** Whether a place is in the second ring, by its number. */
const isOuter = (of: number, i: number) => of > 8 && i >= 7 && i < of - 1;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const along = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const smooth = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
type Ground = Pick<RockForm, 'half' | 'at'>;
/** The ground under or over a place, on the line to the middle of the rock. */
export const groundAt = (form: Ground, p: V3) => form.at(p[0] / form.half[0], p[1] / form.half[1], p[2] / form.half[2]);
/** Walk from the edge of the level ground, this way and so many metres over the surface. */
export function walk(form: Ground, way: number, metres: number): V3 {
  const step = 0.9 / Math.max(...form.half);
  let last: V3 | undefined, gone = 0;
  for (let t = 0; t < 2.6; t += step) {
    const p = groundAt(form, [Math.sin(way) * Math.sin(t), -Math.cos(way) * Math.sin(t), Math.cos(t)]);
    if (Math.hypot(p[0], p[1]) >= PAD && last) gone += Math.hypot(...sub(p, last));
    // Not round to the under side of a small rock.
    if (gone >= metres || p[2] < 0.12 * form.half[2]) return p;
    last = p;
  }
  return last!;
}
/** The places of a rock, in the order of their ways. */
export function plots(form: Ground, metres: number): Plot[] {
  const of = galleryFor(metres), r = PLOT * roomScale(metres);
  return ways(of).map((way, i) => {
    // The tug stands before the rig, so what is there keeps farther off.
    const from = walk(form, way, r + (isOuter(of, i) ? further(i) : of < 5 ? 0 : of < 8 ? 3 : Math.abs(way) < 0.1 ? 14 : 7));
    const out = unit(from), a = unit(cross(out, Math.abs(out[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), b = cross(out, a);
    const round = Array.from({ length: 12 }, (_, i) => {
      const t = (i * Math.PI) / 6;
      return groundAt(form, along(along(from, a, r * Math.cos(t)), b, r * Math.sin(t)));
    });
    let n: V3 = [0, 0, 0];
    round.forEach((p, i) => { n = along(n, cross(sub(p, from), sub(round[(i + 1) % 12], from)), 1); });
    n = unit(n);
    if (dot(n, out) < 0) n = [-n[0], -n[1], -n[2]];
    // A little more upright than the slope it is cut in. A small rock falls away at once, so there it is cut deeper.
    const up = unit([n[0], n[1], n[2] + (of < 5 ? 0.5 : 0.15)]);
    // As much is filled as is taken off.
    const at = along(from, up, round.reduce((sum, p) => sum + dot(sub(p, from), up), 0) / 12);
    const look: V3 = [0.5 * Math.sin(way), -0.5 * Math.cos(way) - 1, 0];
    const front = unit(along(look, up, -dot(look, up)));
    return { way, at, up, front, r };
  });
}
/** The same rock with the ground made level on every place, and no loose stones there. */
export function terraced(form: RockForm, on: readonly Plot[]): RockForm {
  const level = (p: V3): V3 => {
    const free = smooth(PAD - 1, PAD + 5, Math.hypot(p[0], p[1]));
    if (!free && p[2] > 0) return p;
    let q = p;
    for (const plot of on) {
      const d = sub(q, plot.at), high = dot(d, plot.up);
      if (Math.abs(high) > 2.4 * plot.r) continue;
      const aside = Math.hypot(...along(d, plot.up, -high)), flat = free * (1 - smooth(plot.r * 1.02, plot.r * 1.5, aside));
      if (flat > 0) q = along(q, plot.up, -high * flat);
    }
    return q;
  };
  return {
    ...form,
    at: (x, y, z) => level(form.at(x, y, z)),
    stones: form.stones.filter((s) => !on.some((plot) => Math.hypot(...sub(s.at, plot.at)) < plot.r * 1.35 + s.r)),
  };
}
/** The rock as whoever flies round it has to take it: as high as the works on it. */
export const overWorks = (form: Ground, on: readonly Plot[]): Ground => ({
  half: form.half,
  at: (x, y, z) => {
    const p = form.at(x, y, z), far = Math.hypot(...p);
    return on.some((plot) => Math.hypot(...sub(p, plot.at)) < plot.r * 1.6) ? along(p, p, (WORKS_HIGH * plot0(on)) / far) : p;
  },
});
const plot0 = (on: readonly Plot[]) => on[0].r / PLOT;

/** What each kind of bay likes: so much the left, where the sun stands, and so much the front, where one comes from. One that is not named here takes what is left. */
const likes: Record<string, readonly [left: number, front: number]> = {
  sun: [1, 0.1], habitat: [-0.3, 1], greenhouse: [0.4, 1], reactor: [-0.5, -1], smelter: [-1, -0.2], kiln: [0.5, -0.5], still: [-1, -0.6], workshop: [-0.8, 0.1], drill: [0.6, -0.8],
  glassworks: [0.3, 0.7], cracker: [0.5, -0.8], furnace: [-0.9, -0.4], sheetmill: [0.1, 0.8], toolshop: [-0.6, 0.5], vats: [-0.1, 0.9], frameshop: [0.9, -0.3], droneshop: [0.6, 0.6], massdriver: [1, 0], deepbore: [0.2, -0.9],
};
/**
 * The place of every bay, by its number in the gallery. Bays that are cut come first, in the order they were cut, so
 * that none ever moves. The slip stands behind the rig, and another bay goes there only when nothing else is free.
 */
export function plotsFor(bays: readonly { id: string; ready?: number }[], of: number): (number | undefined)[] {
  const all = ways(of), back = all.length - 1, free = new Set(all.keys()), got: (number | undefined)[] = bays.map(() => undefined);
  const order = bays.map((_, i) => i).sort((a, b) => (bays[a].ready ?? Infinity) - (bays[b].ready ?? Infinity) || a - b);
  for (const i of order) {
    const [left, front] = likes[bays[i].id] ?? [-0.2, 0];
    if (bays[i].id === 'slip') {
      free.delete(back);
      got[i] = back;
      continue;
    }
    const open = [...free].filter((k) => k !== back);
    // The ring round the rig fills up before anybody builds further out.
    const best = (open.length ? open : [...free]).sort((a, b) => Number(isOuter(of, a)) - Number(isOuter(of, b)) || score(all[b], left, front) - score(all[a], left, front) || a - b)[0];
    if (best === undefined) continue;
    free.delete(best);
    got[i] = best;
  }
  return got;
}
const score = (way: number, left: number, front: number) => -Math.sin(way) * left + Math.cos(way) * front;
