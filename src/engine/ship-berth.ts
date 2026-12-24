import type { Vec3 } from '../lib/astro/kepler';
import { norm, sampleCourse, stationOrbitAt, stationRadius, type Course } from '../lib/flight/navigation';
import { portState, PORT_SECONDS } from '../lib/flight/terminal';
import { Propagator, subtract } from '../lib/flight/propagator';

// null identifies the launch yard in the ecliptic. Undefined means that a
// replan started in open space, with no station on the departure track.
export function departureSlot(gravity: Propagator, c: Course) {
  const first = c.samples[0];
  const offset = subtract(first.position, c.originPath[0]);
  const host = gravity.layout.nodes[gravity.layout.indexOf(c.origin)].body;
  if (c.origin === 'earth' && Math.abs(offset[2]) < 0.001 && Math.abs(norm(offset) - stationRadius(host)) < 0.001)
    return null;
  const port = stationOrbitAt(gravity, c.origin, first.elapsed, first.position);
  return norm(subtract(port.position, first.position)) < 0.001 ? port.slot : undefined;
}

// Both the chart and the live instruments must subtract the velocity of
// the moving port, including the motion of the body it orbits.
export function berthState(
  gravity: Propagator,
  c: Course | undefined,
  id: string,
  slot: number | null,
  elapsed: number,
  hostPosition: Vec3,
  hostVelocity: Vec3,
) {
  // The pre-burn waypoints already follow this berth through any wait. A
  // passage leaves and arrives round one world, so the world alone does not
  // say which berth is meant: the one she is bound for is not the one she waits at.
  if (c && id === c.origin && elapsed <= c.departure && !(c.passage && slot === c.slot))
    return sampleCourse(c, elapsed);
  const contact = c && (id === c.origin ? c.ports?.release : c.ports?.capture);
  if (
    c &&
    contact &&
    elapsed >= c.departure &&
    elapsed <= c.arrival &&
    Math.abs(elapsed - contact.host.elapsed) <= PORT_SECONDS
  )
    return portState(contact, elapsed);
  let position: Vec3, orbitalVelocity: Vec3;
  if (slot !== null) {
    ({ position, orbitalVelocity } = stationOrbitAt(gravity, id, elapsed, hostPosition, slot));
  } else {
    const index = gravity.layout.indexOf(id);
    const radius = stationRadius(gravity.layout.nodes[index].body);
    const rate = Math.sqrt(gravity.mu[index] / radius ** 3);
    // The launch yard starts at heading π/3 in the ecliptic.
    let angle = -Math.PI / 6 + elapsed * rate;
    if (c) {
      const i = c.samples.findIndex((sample) => sample.elapsed === c.departure);
      const start = subtract(c.samples[i].position, c.originPath[i]);
      angle = Math.atan2(start[1], start[0]) + (elapsed - c.departure) * rate;
    }
    const x = radius * Math.cos(angle),
      y = radius * Math.sin(angle);
    position = [hostPosition[0] + x, hostPosition[1] + y, hostPosition[2]];
    orbitalVelocity = [-y * rate, x * rate, 0];
  }
  const velocity = orbitalVelocity.map((v, i) => v + hostVelocity[i]) as Vec3;
  return { position, velocity };
}
