import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { PULSE_RANGE } from '../lib/flight/sensors';
import type { ShipStatus } from './ship-session';

// The Moon and Earth move around the Sun together. Remove Earth's motion
// at each sample for this pair only, just as in the Course plot.
export function earthFrame(course: Course) {
  return [course.origin, course.target].every((id) => id === 'earth' || id === 'moon');
}

function frame(course: Course, ship: Vec3, earth: Vec3) {
  const local = earthFrame(course);
  const origin = local ? subtract(ship, earth) : ship;
  const relative = (position: Vec3, i: number) =>
    subtract(local ? subtract(position, course.earthPath[i]) : position, origin);
  return {
    route: (i: number) => relative(course.samples[i].position, i),
    target: (i: number) => relative(course.targetPath[i], i),
  };
}

// Fit once per solution. Keep the radius fixed as the preview clock moves.
export function rendezvousRange(course: Course, linear: boolean) {
  const path = frame(course, course.samples[0].position, course.earthPath[0]);
  let extent = 0;
  for (let i = 0; i < course.samples.length; i++) {
    extent = Math.max(extent, Math.hypot(...path.route(i)), Math.hypot(...path.target(i)));
  }
  // Log compresses distant objects against the rim. Leave space for the
  // arrival marker without changing the km scales of any equipment rings.
  return linear ? extent * 1.28 : Math.max(PULSE_RANGE, extent * 4);
}

export function rendezvousPath(status: ShipStatus, course: Course) {
  const earth = status.bodies.find(({ body }) => body.id === 'earth')!;
  const path = frame(course, status.state.position, earth.position);
  const last = course.samples.length - 1;
  return { ...path, future: path.target(last), berth: path.route(last) };
}

// A moored tap opens a fresh planning pass. Once planning has begun,
// only a solved option can replace the selected transfer.
export function canPlotContact(s: ShipStatus, id: string) {
  if (s.preview || id === s.reference || id === 'sun') return false;
  if (!s.planning) return s.phase === 'arrived' || s.phase === 'parked';
  const option = s.options[id];
  return !!option && 'course' in option;
}

export type MapHit = { id: string; x: number; y: number; w: number; h: number };

// Touch padding can overlap on a crowded bearing. Prefer the actual mark
// over a neighbour's padding, then the closer centre.
export function mapHit(hits: MapHit[], x: number, y: number) {
  let best: MapHit | undefined;
  let gap = Infinity;
  let distance = Infinity;
  for (const hit of hits) {
    const dx = Math.abs(x - hit.x),
      dy = Math.abs(y - hit.y);
    if (dx > Math.max(18, hit.w / 2) || dy > Math.max(18, hit.h / 2)) continue;
    const edge = Math.hypot(Math.max(0, dx - hit.w / 2), Math.max(0, dy - hit.h / 2));
    const center = Math.hypot(dx, dy);
    if (edge < gap || (edge === gap && center < distance)) {
      gap = edge;
      distance = center;
      best = hit;
    }
  }
  return best;
}
