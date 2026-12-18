import type { Point, Theater } from '../lib/flight/theater';

// Blend consecutive observations for the renderer only. Orders and hit
// tests in the simulation always use the latest complete physics step.
export function theaterFrame(before: Theater, next: Theater, t: number): Theater {
  if (!next.running || before.now >= next.now || t >= 1) return next;
  const blend = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const targets = next.targets.map((target) => {
    const old = before.targets.find((other) => other.number === target.number);
    return old?.live && target.live && old.trail.latest.section === target.trail.latest.section
      ? { ...target, position: blend(old.position, target.position) }
      : target;
  });
  const groups = next.groups.map((group, i) => {
    const old = before.groups[i];
    const position = blend(old.position, group.position);
    return {
      ...group,
      position,
      path: group.path.length ? [position, ...group.path.slice(1)] : group.path,
      members: group.members.map((ship, j) => {
        const previous = old.members[j].position;
        return previous && ship.position ? { ...ship, position: blend(previous, ship.position) } : ship;
      }),
    };
  });
  const flights = next.flights.map((flight) => {
    const old = before.flights.find((other) => other.number === flight.number);
    if (!old) return flight;
    const position = blend(old.position, flight.position);
    return { ...flight, position, trail: [...flight.trail.slice(0, -1), position] };
  });
  return {
    ...next,
    now: before.now + (next.now - before.now) * t,
    groups,
    targets,
    target: targets.find((t) => t.selected),
    flights,
  };
}
