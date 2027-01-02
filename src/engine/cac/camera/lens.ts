import type { Vec3 } from '../../../lib/astro/kepler';

// The camera stands a few metres from a fighter whose target is a hundred
// kilometres away. Seen as it is, that target is no dot at all. So the lens
// brings what is far off closer to the eye: in the same direction, in the same
// order, and with its real range written beside it.

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const long = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** The same way with a length of one, or `other` when there is no way at all. */
export const unit = (a: Vec3, other: Vec3 = [1, 0, 0]): Vec3 => {
  const n = long(a);
  return n > 1e-9 ? scale(a, 1 / n) : other;
};
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** From 0 to 1 between two values, and smooth at both ends. */
export const ease = (v: number, from = 0, to = 1) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** How a shot sees distance: true up to so many metres, and from there on squeezed by so much. */
export type Lens = { near: number; pull: number };
/** Farther off than this nobody is in the picture at all, unless she is whom it is about. */
export const SIGHT = 1_500_000;
/** Metres from the middle of the picture at which something is drawn that is really `metres` away. */
export function drawnAt({ near, pull }: Lens, metres: number) {
  return metres <= near ? metres : near * (1 + pull * Math.log(metres / near));
}
/** A ship needs room of her own: nobody may shrink the way to her to less than a few of her lengths. */
export const lensFor = (lens: Lens, length: number): Lens =>
  length > 60 && length * 3 > lens.near ? { near: length * 3, pull: Math.max(0.5, lens.pull) } : lens;
/** So deep is the stage. What would be drawn beyond it comes to its end and shrinks as much, so that it fills as much of the sky. */
export const DEPTH = 24_000;
/** Where a thing of this length is drawn, and how large. A base of sixty kilometres is never so near that the eye is inside her. */
export function placeOf(lens: Lens, metres: number, length: number) {
  const drawn = drawnAt(lensFor(lens, length), length > DEPTH / 4 ? Math.max(metres, 0.75 * length) : metres),
    size = Math.min(1, DEPTH / Math.max(1, drawn));
  return { metres: drawn * size, size };
}
/** She stands so much nearer in the picture than in space that it has to be said. */
export const shortened = (lens: Lens, metres: number) => drawnAt(lens, metres) < 0.75 * metres;

/** Near her carrier everything keeps its true place, or a fighter would stand inside the ship. */
export function aboutDeck(lens: Lens, toCarrier: number, length: number): Lens {
  const close = 1 - ease(toCarrier, 1.2 * length, 3 * length);
  return close > 0 ? { near: lens.near * Math.max(1, (2.5 * length) / lens.near) ** close, pull: lens.pull } : lens;
}
