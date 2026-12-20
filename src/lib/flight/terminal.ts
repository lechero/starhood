import type { Course } from './navigation';

// 0.2 m/s² for 200 s clears the berth by ~4 km. At the other
// end of a flight the same impulse brings the last 40 m/s to zero.
export const PORT_ACCEL = 0.0002;
export const PORT_SECONDS = 200;
export const PORT_IMPULSE = PORT_ACCEL * PORT_SECONDS;
export type PortArcs = 'both' | 'arrival';

export function terminalTime(arcs: PortArcs | undefined, departing: boolean) {
  return arcs === 'both' || (arcs === 'arrival' && !departing) ? PORT_SECONDS : 0;
}

export function portThrust(c: Course, t: number) {
  return (
    (t >= c.departure && t < c.departure + terminalTime(c.portArcs, true)) ||
    (t >= c.arrival - terminalTime(c.portArcs, false) && t < c.arrival)
  );
}

export function impulse(duration: number, acceleration: number, terminal: number) {
  return Math.min(duration, terminal) * PORT_ACCEL + Math.max(0, duration - terminal) * acceleration;
}
