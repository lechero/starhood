import { AU_KM, LY_AU } from '../lib/astro/constants';
import { lightRings } from '../lib/astro/light-time';

export const GALAXY_VIEW_LY = 520_000;

const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** Use physical ranges, independent of how many neighbours have finished downloading. */
export function galaxyBlend(ly: number) {
  const log = Math.log(ly);
  const rise = (lo: number, hi: number) => smooth(Math.log(lo), Math.log(hi), log);
  return {
    level: rise(35, 360),
    wide: rise(70, 260),
    tilt: rise(55, 3500),
    catalogueFade: rise(85, 1300),
    // Keep Sol in frame as the centre of the disc comes into view. The same
    // path runs backwards on the wheel, even halfway through a preset.
    centre: smooth(6000, 62_000, ly),
  };
}

/** A steady cruise across decades, with a quarter of the trip to accelerate and brake. */
export function zoomProgress(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t > 0.75) return 1 - zoomProgress(1 - t);
  if (t >= 0.25) return (t - 0.125) / 0.75;
  const u = 4 * t;
  return (u ** 3 * (1 - 0.5 * u)) / 3;
}

export type ZoomBounds = { minAu: number; maxAu: number };
export function zoomPosition(au: number, bounds: ZoomBounds) {
  return Math.min(1, Math.max(0, Math.log(au / bounds.minAu) / Math.log(bounds.maxAu / bounds.minAu)));
}
export function zoomRadius(position: number, bounds: ZoomBounds) {
  return bounds.minAu * (bounds.maxAu / bounds.minAu) ** position;
}

/** Intermediate circles thin out where the logarithmic projection compresses them together. */
export function ringStrength(ratio: number, gap: number, major: boolean) {
  const edge = smooth(0.08, 0.22, ratio) * (1 - smooth(1, 1.4, ratio));
  return edge * (major ? 1 : 0.78 * smooth(0.14, 0.23, gap));
}

/** The same set of marks spans surface close-ups, planetary orbits and satellite galaxies. */
export function distanceMarks(light: boolean) {
  const marks: { au: number; major: boolean }[] = [];
  const add = (start: number, end: number) => {
    for (const factor of [1, 2, 5]) {
      if (start * factor < end) marks.push({ au: start * factor, major: factor === 1 });
    }
  };
  if (light) {
    const units = lightRings(1_000_000 * LY_AU);
    for (let p = -5; p < 0; p++) add(units[0] * 10 ** p, units[0]);
    units.forEach((unit, i) => add(unit, units[i + 1] ?? Infinity));
  } else {
    for (let p = -3; p < 7; p++) add(10 ** p / AU_KM, 0.01);
    for (let p = -2; p < 5; p++) add(10 ** p, 20_000);
    add(0.5 * LY_AU, LY_AU);
    for (let p = 0; p <= 6; p++) add(10 ** p * LY_AU, Infinity);
  }
  return marks;
}
