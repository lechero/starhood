import type { Vec3 } from '../astro/kepler';
import type { Course, Waypoint } from './navigation';

// 0.2 m/s² for 200 s clears the berth by ~4 km. At the other
// end of a flight the same impulse brings the last 40 m/s to zero.
export const PORT_ACCEL = 0.0002;
export const PORT_SECONDS = 200;
export const PORT_IMPULSE = PORT_ACCEL * PORT_SECONDS;
export type PortArcs = 'both' | 'arrival' | 'release' | 'open';

export function terminalTime(arcs: PortArcs | undefined, departing: boolean) {
  return arcs === 'both' || arcs === (departing ? 'release' : 'arrival') ? PORT_SECONDS : 0;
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

// All commanded accelerations are in inertial km/s². A turning RCS couple
// has no resultant force and must never appear in the translational burn.
export function portAcceleration(thrust: Vec3): Vec3 {
  const scale = PORT_ACCEL / Math.hypot(...thrust);
  return [thrust[0] * scale, thrust[1] * scale, thrust[2] * scale];
}

// Capture arms extend along the ship's port (+Y) axis while the
// docked bow follows the station tangent. In both time directions the
// constant translation impulse points out of the collar at contact.
export interface PortFrame {
  host: Waypoint;
  edge: Waypoint;
  radius: number;
  radial: Vec3;
  tangent: Vec3;
  rate: number;
  outward: Vec3;
}

export function portFrame(radial: Vec3, tangent: Vec3, host: Waypoint, edge: Waypoint): PortFrame {
  const radius = Math.hypot(...radial);
  const speed = Math.hypot(...tangent);
  const yaw = Math.atan2(tangent[1], tangent[0]);
  return {
    host,
    edge,
    radius,
    radial: radial.map((x) => x / radius) as Vec3,
    tangent: speed ? (tangent.map((v) => v / speed) as Vec3) : [1, 0, 0],
    rate: speed / radius,
    outward: [Math.sin(yaw), -Math.cos(yaw), 0],
  };
}

// Absolute Julian dates can quantize host motion by a metre between
// frames. During the port burn, interpolate the host between its endpoint
// ephemerides in local seconds and propagate the inclined berth analytically.
export function portState(p: PortFrame, elapsed: number) {
  const dt = elapsed - p.host.elapsed;
  const span = p.edge.elapsed - p.host.elapsed;
  const u = dt / span;
  const cos = Math.cos(p.rate * dt),
    sin = Math.sin(p.rate * dt);
  const position: Vec3 = [0, 0, 0],
    velocity: Vec3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const v = p.host.velocity[i],
      w = p.edge.velocity[i];
    const mean = (p.edge.position[i] - p.host.position[i]) / span;
    const c = 3 * mean - 2 * v - w,
      d = v + w - 2 * mean;
    position[i] = p.host.position[i] + dt * (v + u * (c + u * d)) + p.radius * (p.radial[i] * cos + p.tangent[i] * sin);
    velocity[i] = v + u * (2 * c + 3 * u * d) + p.radius * p.rate * (p.tangent[i] * cos - p.radial[i] * sin);
  }
  return { position, velocity };
}

export interface PortFrames {
  release?: PortFrame;
  capture?: PortFrame;
}

export function thrustAt(c: Course, t: number): Vec3 {
  if (t < c.departure || t >= c.arrival) return [0, 0, 0];
  if (t >= c.cutoff && t < c.brake) return c.burns?.find(b => t >= b.start && t < b.end)?.thrust ?? [0, 0, 0];
  const thrust = t < c.cutoff ? c.outbound : c.inbound;
  if (!portThrust(c, t)) return thrust;
  const port = t < c.cutoff ? c.ports?.release : c.ports?.capture;
  return portAcceleration(port?.outward ?? thrust);
}
