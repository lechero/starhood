import { SUN_MASS_KG } from '../lib/astro/constants';
import type { Body } from '../lib/astro/types';
import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import { GRAVITY, subtract } from '../lib/flight/propagator';
import { G } from '../lib/flight/controls';

const length = (v: Vec3) => Math.hypot(...v);

/** What one world's gravity means for a flight. Distances in km from its centre. */
export interface Well {
  body: Body;
  /** Inside this the world pulls harder than her drive pushes. */
  strong: number;
  /** Inside this the world rules her path, and not the Sun or its own parent. */
  reach?: number;
  /** When she is free of the origin, or when the destination takes over. */
  at?: number;
}

/** Offset of the ship from a world at one sample. */
const offset = (c: Course, path: Vec3[], i: number) => subtract(c.samples[i].position, path[i]);

/** The moment she could cut the engine and never fall back. */
function free(c: Course, mu: number) {
  let last = -Infinity,
    before = 0;
  for (let i = 1; i + 1 < c.samples.length; i++) {
    const t = c.samples[i].elapsed;
    if (t < c.departure) continue;
    const span = c.samples[i + 1].elapsed - c.samples[i - 1].elapsed;
    if (span <= 0) continue;
    const r = offset(c, c.originPath, i);
    // The world's own speed, from the fixes on either side.
    const world = subtract(c.originPath[i + 1], c.originPath[i - 1]).map((x) => x / span) as Vec3;
    const v = subtract(c.samples[i].velocity, world);
    const energy = length(v) ** 2 / 2 - mu / length(r);
    if (energy >= 0) return last < 0 ? t : before + ((t - before) * -last) / (energy - last);
    last = energy;
    before = t;
  }
}

/** The moment she enters the destination's sphere of influence. */
function taken(c: Course, reach: number) {
  let last = length(offset(c, c.targetPath, 0));
  if (last <= reach) return;
  for (let i = 1; i < c.samples.length; i++) {
    const distance = length(offset(c, c.targetPath, i));
    if (distance <= reach) {
      const { elapsed } = c.samples[i - 1];
      return elapsed + ((c.samples[i].elapsed - elapsed) * (last - reach)) / (last - distance);
    }
    last = distance;
  }
}

function wellOf(c: Course, body: Body, parent: Body | undefined, arriving: boolean): Well {
  const mass = body.massKg ?? 0;
  const mu = GRAVITY * mass;
  const strong = Math.sqrt(mu / (c.drive * G));
  const well: Well = { body, strong: strong > body.radiusKm * 1.05 ? strong : 0 };
  const path = arriving ? c.targetPath : c.originPath;
  const i = arriving ? path.length - 1 : 0;
  const solar = body.parentId === 'sun';
  const heavy = solar ? SUN_MASS_KG : parent?.massKg;
  // The chart keeps the Sun's and Earth's tracks. Other parents stay out.
  const from = solar ? length(path[i]) : body.parentId === 'earth' ? length(subtract(path[i], c.earthPath[i])) : 0;
  if (heavy && from && mass) well.reach = from * (mass / heavy) ** 0.4;
  if (arriving) well.at = well.reach && taken(c, well.reach);
  else if (mu) well.at = free(c, mu);
  return well;
}

const known = new WeakMap<Course, { origin?: Well; target?: Well }>();

/** The wells at both ends of a course. Worked out once: a course never changes. */
export function courseWells(c: Course, bodies: Body[]) {
  let wells = known.get(c);
  if (!wells) {
    const find = (id?: string | null) => bodies.find((body) => body.id === id);
    const of = (id: string, arriving: boolean) => {
      const body = find(id);
      return body && wellOf(c, body, find(body.parentId), arriving);
    };
    known.set(c, (wells = { origin: of(c.origin, false), target: of(c.target, true) }));
  }
  return wells;
}

const HOUR = 3600,
  DAY = 24 * HOUR;
const steps = [
  300,
  600,
  900,
  1800,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  5 * DAY,
  10 * DAY,
  20 * DAY,
  50 * DAY,
  100 * DAY,
  200 * DAY,
  500 * DAY,
];
/** One unit for the whole track, so the marks count evenly: 6h, 12h, 18h, 24h. */
const spoken = (t: number, step: number) =>
  step < HOUR ? Math.round(t / 60) + 'm' : step < DAY ? Math.round(t / HOUR) + 'h' : Math.round(t / DAY) + 'd';

/** Even steps of time after departure. The same mark goes on the ship's track
 * and on the destination's, so the two can be read against each other. */
export function timeMarks(c: Course, most = 5) {
  const total = c.arrival - c.departure;
  const step = steps.find((s) => total / s <= most + 0.5) ?? 1000 * DAY;
  const marks: { elapsed: number; label: string }[] = [];
  for (let t = step; t < total - step * 0.3; t += step)
    marks.push({ elapsed: c.departure + t, label: '+' + spoken(t, step) });
  return marks;
}

/** Where along the samples an instant falls: the sample before it, and how far to the next. */
export function sampleAt(c: Course, elapsed: number) {
  let a = 0,
    b = c.samples.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (c.samples[m].elapsed <= elapsed) a = m;
    else b = m;
  }
  const span = c.samples[b].elapsed - c.samples[a].elapsed;
  return { i: a, u: span > 0 ? Math.max(0, Math.min(1, (elapsed - c.samples[a].elapsed) / span)) : 0 };
}
