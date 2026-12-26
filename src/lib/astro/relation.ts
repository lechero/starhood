/**
 * How one body of a system stands to another at an instant: how far, how long
 * light takes, whether they are closing, where the other is in the first one's
 * sky, and when they next come closest.
 */
import { AU_KM, DEG, LIGHT_SECOND_AU, SECONDS_PER_DAY } from './constants';
import { inclination, orbitNormal } from './frames';
import { type Vec3, elementsAt, periodDays } from './kepler';
import { SystemLayout } from './layout';
import type { StarSystem } from './types';

export interface Relation {
  /** Centre to centre, AU. */
  distanceAu: number;
  /** Seconds light takes one way. */
  lightSeconds: number;
  /** Speed along the line between them, km/s: negative while they close. */
  rangeRateKmS: number;
  /** Angle between the other body and the primary in this body's sky, degrees. Null when either is the primary. */
  elongationDeg: number | null;
  /** Share of the other body's lit side that is turned this way, 0 to 1. Null when either is the primary. */
  lit: number | null;
  /** Angle between the planes of the two orbits, degrees. Null when either has none, or its plane is not known. */
  planesDeg: number | null;
  /** How far the other body stands above the plane of this body's orbit, as seen from here, degrees. */
  latitudeDeg: number | null;
  /** Days from one closest approach to the next. Null when nothing makes the distance repeat. */
  cycleDays: number | null;
}

export interface Approach {
  jd: number;
  au: number;
}

export interface Measure {
  relation(fromId: string, toId: string, jd: number): Relation | null;
  /** The closest and the farthest the two come in the cycle after `jd`. */
  approaches(fromId: string, toId: string, jd: number): { closest: Approach; farthest: Approach } | null;
}

/** Longer than this and a cycle is no use as a forecast: twenty thousand years. */
const LONGEST_CYCLE_DAYS = 7.3e6;

/**
 * A measure for one system. It keeps an ephemeris of its own, so asking it
 * about another instant does not disturb whatever is drawing the system.
 */
export function createMeasure(system: StarSystem): Measure {
  const layout = new SystemLayout(system);
  const { nodes, abs } = layout;
  // Planes are only tied to one frame in the Sun's system. Elsewhere an orbit's
  // tilt is to the sky and the direction it tilts in is mostly unknown.
  const planesKnown = system.id === 'sol';

  const separation = (a: number, b: number, jd: number, out?: Vec3): number => {
    layout.updatePositions(jd);
    const dx = abs[b * 3] - abs[a * 3];
    const dy = abs[b * 3 + 1] - abs[a * 3 + 1];
    const dz = abs[b * 3 + 2] - abs[a * 3 + 2];
    if (out) [out[0], out[1], out[2]] = [dx, dy, dz];
    return Math.hypot(dx, dy, dz);
  };

  const pole = (index: number, jd: number): Vec3 | null => {
    const node = nodes[index];
    const orbit = node.body.orbit;
    if (!planesKnown || !orbit || node.parent < 0 || node.body.estimated?.includes('orbital plane')) return null;
    return orbitNormal(elementsAt(orbit, jd), node.basis);
  };

  /** The body's ancestors from itself up to the primary. */
  const chain = (index: number) => {
    const out = [index];
    while (nodes[out[out.length - 1]].parent >= 0) out.push(nodes[out[out.length - 1]].parent);
    return out;
  };
  const period = (index: number) => {
    const orbit = nodes[index].body.orbit;
    return orbit ? periodDays(orbit) : null;
  };
  /**
   * What makes the distance repeat. For a body and something that circles it, one revolution.
   * Otherwise the two are carried round a common centre by two orbits, and it is the time one
   * takes to lap the other.
   */
  const cycle = (a: number, b: number): number | null => {
    const up = chain(a);
    const down = chain(b);
    const common = up.find((i) => down.includes(i))!;
    const first = up[up.indexOf(common) - 1];
    const second = down[down.indexOf(common) - 1];
    const p = first === undefined ? null : period(first);
    const q = second === undefined ? null : period(second);
    const days =
      first === undefined ? q : second === undefined ? p : p && q && p !== q ? 1 / Math.abs(1 / p - 1 / q) : null;
    return days && days < LONGEST_CYCLE_DAYS ? days : null;
  };

  const pair = (fromId: string, toId: string): [number, number] | null => {
    const a = layout.indexOf(fromId);
    const b = layout.indexOf(toId);
    return a < 0 || b < 0 || a === b ? null : [a, b];
  };

  return {
    relation(fromId, toId, jd) {
      const found = pair(fromId, toId);
      if (!found) return null;
      const [a, b] = found;
      // A step short enough for a close moon, long enough to keep the difference clear of rounding.
      const step = 30 / SECONDS_PER_DAY;
      const before = separation(a, b, jd - step);
      const after = separation(a, b, jd + step);
      const to: Vec3 = [0, 0, 0];
      const distanceAu = separation(a, b, jd, to);

      let elongationDeg: number | null = null;
      let lit: number | null = null;
      if (a !== 0 && b !== 0 && distanceAu > 0) {
        const sun: Vec3 = [-abs[a * 3], -abs[a * 3 + 1], -abs[a * 3 + 2]];
        elongationDeg = inclination(unit(sun), unit(to));
        // The angle at the other body between the primary and here.
        const back: Vec3 = [-to[0], -to[1], -to[2]];
        const light: Vec3 = [-abs[b * 3], -abs[b * 3 + 1], -abs[b * 3 + 2]];
        lit = (1 + Math.cos(inclination(unit(back), unit(light)) * DEG)) / 2;
      }

      const here = pole(a, jd);
      const there = pole(b, jd);
      const sight = unit(to);
      return {
        distanceAu,
        lightSeconds: distanceAu / LIGHT_SECOND_AU,
        rangeRateKmS: ((after - before) * AU_KM) / (2 * step * SECONDS_PER_DAY),
        elongationDeg,
        lit,
        planesDeg: here && there ? inclination(here, there) : null,
        // What a body circles lies in the plane of its own orbit, which says nothing.
        latitudeDeg:
          here && distanceAu > 0 && nodes[a].parent !== b
            ? Math.asin(here[0] * sight[0] + here[1] * sight[1] + here[2] * sight[2]) / DEG
            : null,
        cycleDays: cycle(a, b),
      };
    },

    approaches(fromId, toId, jd) {
      const found = pair(fromId, toId);
      if (!found) return null;
      const [a, b] = found;
      const span = cycle(a, b);
      if (!span) return null;
      const samples = 180;
      const step = span / samples;
      let low = 0;
      let high = 0;
      let least = Infinity;
      let most = -Infinity;
      for (let k = 0; k <= samples; k++) {
        const d = separation(a, b, jd + k * step);
        if (d < least) [least, low] = [d, k];
        if (d > most) [most, high] = [d, k];
      }
      /** Narrow down on a turning point between the samples either side of the best one. */
      const refine = (k: number, sign: 1 | -1): Approach => {
        let lo = jd + Math.max(0, k - 1) * step;
        let hi = jd + Math.min(samples, k + 1) * step;
        for (let n = 0; n < 40; n++) {
          const m1 = lo + (hi - lo) / 3;
          const m2 = hi - (hi - lo) / 3;
          if (sign * separation(a, b, m1) < sign * separation(a, b, m2)) hi = m2;
          else lo = m1;
        }
        const at = (lo + hi) / 2;
        return { jd: at, au: separation(a, b, at) };
      };
      return { closest: refine(low, 1), farthest: refine(high, -1) };
    },
  };
}

function unit(v: Vec3): Vec3 {
  const d = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
}
