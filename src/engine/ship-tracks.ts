import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import type { Course } from '../lib/flight/navigation';
import type { DeckStatus } from './ship-ports';
import { subtract } from '../lib/flight/propagator';

export function circularTrack(radial: Vec3, quarter: Vec3, turns: number) {
  return Array.from({ length: 97 }, (_, i) => {
    const a = (TAU * turns * i) / 96;
    return radial.map((x, j) => x * Math.cos(a) + quarter[j] * Math.sin(a)) as Vec3;
  });
}

// Work in the host frame so a full revolution closes even as the host moves.
// The launch yard is in the ecliptic, the numbered berths in the equator.
export function berthTrail(s: DeckStatus) {
  const { local, orbit } = s;
  if (!local || !orbit || local.range > 0) return [];
  const radial = subtract(s.state.position, orbit.position);
  const quarter = local.tangent.map((v) => (v * orbit.radius) / orbit.speed) as Vec3;
  const arrival = s.planning && !s.preview ? s.route[s.legIndex]?.course.arrival : s.course?.arrival;
  const turns =
    arrival !== undefined && arrival <= s.state.elapsed
      ? Math.min(0.75, (s.state.elapsed - arrival) / orbit.period)
      : 0.75;
  return circularTrack(radial, quarter, -turns);
}

export function hostPath(c: Course, id: string) {
  return id === c.origin ? c.originPath : id === c.target ? c.targetPath : id === 'earth' ? c.earthPath : null;
}

// Work in the same frame used by the chart. Include the moving target as
// well as every burn sample so fitting does not cut off the rendezvous.
export function routeExtent(c: Course, id: string) {
  const host = hostPath(c, id);
  if (!host) return 0;
  let extent = 0;
  for (let i = 0; i < c.samples.length; i++) {
    extent = Math.max(
      extent,
      Math.hypot(...subtract(c.samples[i].position, host[i])),
      Math.hypot(...subtract(c.targetPath[i], host[i])),
    );
  }
  return extent * 1.24;
}

// Subtract the host at *each waypoint*. Subtracting today's host from a
// day-old heliocentric position smears a lunar transit by millions of km.
export function bodyTrack(s: DeckStatus, id: string) {
  const c = s.course;
  const past: Vec3[] = [],
    future: Vec3[] = [];
  if (c && (s.state.elapsed <= c.arrival || (s.orbit && s.state.elapsed - c.arrival < s.orbit.period * 0.75))) {
    const path = hostPath(c, id);
    if (path) {
      const host = s.bodies.find((site) => site.body.id === id)!;
      const fix = subtract(s.state.position, host.position);
      for (let i = 0; i < c.samples.length; i++) {
        const point = c.samples[i];
        if (point.elapsed === s.state.elapsed) continue;
        (point.elapsed < s.state.elapsed ? past : future).push(subtract(point.position, path[i]));
      }
      if (s.state.elapsed <= c.arrival) {
        past.push(fix);
        future.unshift(fix);
      }
    }
  }
  return { past, future };
}
