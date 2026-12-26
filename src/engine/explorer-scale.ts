import { AU_KM, LY_AU } from '../lib/astro/constants';
import { LAST_SCATTERING_MPC, MPC_LY, distanceOfLight, lightYearsAgo } from '../lib/astro/cosmology';
import { lightRings } from '../lib/astro/light-time';

/** Out to the farthest companions of the Galaxy. */
export const GALAXY_VIEW_LY = 520_000;
/** The first light there is, from 45 billion light years off, with room to see all round it. */
export const UNIVERSE_VIEW_LY = 72_000_000_000;

/** The wide views beyond the catalogued stars, by the true radius each takes in, light years. */
export const WIDE_VIEWS = {
  bubble: 1500,
  arm: 10_000,
  galaxy: 62_000,
  group: 2_800_000,
  virgo: 85_000_000,
  laniakea: 420_000_000,
  web: 1_500_000_000,
  edge: 61_000_000_000,
} as const;
export type GalaxyPreset = keyof typeof WIDE_VIEWS;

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

/** How the Galaxy gives way to the other galaxies, by the true radius of the view. */
export function universeBlend(ly: number) {
  const log = Math.log(ly);
  const rise = (lo: number, hi: number) => smooth(Math.log(lo), Math.log(hi), log);
  return {
    /** The other galaxies come into view while ours still fills most of it. */
    level: rise(160_000, 700_000),
    /** Names, lists and lines change hands from the Galaxy to its neighbours. */
    names: rise(600_000, 1_400_000),
    /** The model of the disc, by then a speck, hands over to a small picture of it. */
    disc: rise(2_000_000, 6_000_000),
    /** The view's north turns from the Galaxy's pole to that of the flat sheet of galaxies we live in. */
    turn: rise(1_500_000, 40_000_000),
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

/** The same set of marks spans surface close-ups, planetary orbits and the edge of what can be seen. */
export function distanceMarks(light: boolean) {
  const marks: { au: number; major: boolean; years?: number }[] = [];
  const edge = LAST_SCATTERING_MPC * MPC_LY;
  const add = (start: number, end: number) => {
    for (const factor of [1, 2, 5]) {
      if (start * factor < end) marks.push({ au: start * factor, major: factor === 1 });
    }
  };
  if (light) {
    const units = lightRings(1_000_000 * LY_AU);
    for (let p = -5; p < 0; p++) add(units[0] * 10 ** p, units[0]);
    units.slice(0, -1).forEach((unit, i) => add(unit, units[i + 1]));
    // From here on the rings are even steps of time, not of distance: space has stretched since the
    // light set out, so each billion years further back lies farther beyond the last.
    for (const years of [1e6, 1e7, 1e8, 1e9].flatMap((p) => [p, 2 * p, 5 * p]).concat(1e10, 1.3e10)) {
      marks.push({ au: distanceOfLight(years) * LY_AU, major: String(years)[0] === '1', years });
    }
    marks.push({ au: edge * LY_AU, major: true, years: lightYearsAgo(edge) });
  } else {
    for (let p = -3; p < 7; p++) add(10 ** p / AU_KM, 0.01);
    for (let p = -2; p < 5; p++) add(10 ** p, 20_000);
    add(0.5 * LY_AU, LY_AU);
    for (let p = 0; p <= 10; p++) add(10 ** p * LY_AU, 3e10 * LY_AU);
    marks.push({ au: edge * LY_AU, major: true });
  }
  return marks;
}
