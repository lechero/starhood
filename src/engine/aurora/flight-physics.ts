import type { Vec3 } from '../../lib/astro/kepler';

// One reel second represents six seconds in the flight model. Real time
// advances a sixth of a reel second per second of visible playback.
export const timeCompression = 6;
// The playhead stays in reel seconds so changing rates preserves the pose.
export const flightRates = [1, 1.5, 3, timeCompression] as const;
export const reelSeconds = (elapsed: number, rate: number) => (elapsed * rate) / timeCompression;
export const gravity = 9.80665;
export function ramp(t: number, start: number, end: number) {
  const u = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

export interface Burn {
  position: Vec3;
  velocity: Vec3;
  acceleration: Vec3;
  ignition: number;
  duration: number;
}

// Free flight in a local inertial frame, in metres and seconds. Integrate
// the powered interval once, then carry its full impulse through the coast.
// Sampling an absolute age keeps playback independent of frame rate and seeks.
export function sampleBurn(burn: Burn, age: number, position: Vec3, velocity?: Vec3, drift?: Vec3) {
  const elapsed = Math.max(0, age - burn.ignition);
  const powered = Math.min(elapsed, burn.duration);
  const displacementFactor = powered * (elapsed - powered / 2);
  for (let i = 0; i < 3; i++) {
    const initial = burn.velocity[i] + (drift?.[i] ?? 0);
    if (velocity) velocity[i] = initial + burn.acceleration[i] * powered;
    position[i] = burn.position[i] + initial * age + burn.acceleration[i] * displacementFactor;
  }
  return powered;
}

// Histories reuse buffers via sampleBurn. Instruments need the full state.
export function burnState(burn: Burn, age: number, drift?: Vec3) {
  const velocity: Vec3 = [0, 0, 0];
  const position: Vec3 = [0, 0, 0];
  const powered = sampleBurn(burn, age, position, velocity, drift);
  const firing = age >= burn.ignition && age < burn.ignition + burn.duration;
  const acceleration = Math.hypot(...burn.acceleration);
  return {
    position,
    velocity,
    speed: Math.hypot(...velocity),
    load: firing ? acceleration / gravity : 0,
    deltaV: powered * acceleration,
  };
}

// One SI clock and impulse budget for battle contacts and live deck craft.
// Gravity and mechanical rail loads never consume the craft's propellant.
export const physicsStep = 1 / 60;
export const craftDrive = {
  eagles: { g: 6, deltaV: 5000 },
  petrels: { g: 1.5, deltaV: 1800 },
} as const;
export interface DriveState {
  position: Vec3;
  velocity: Vec3;
  deltaV: number;
  load: number;
}
export function drive(body: DriveState, desired: Vec3, limitG: number) {
  const change = desired.map((v, i) => v - body.velocity[i]) as Vec3;
  const demand = Math.hypot(...change);
  const acceleration = limitG * gravity;
  const dv = Math.min(demand, body.deltaV, acceleration * physicsStep);
  const burn: Burn = {
    position: body.position,
    velocity: body.velocity,
    acceleration: demand ? (change.map((v) => (v * acceleration) / demand) as Vec3) : change,
    ignition: 0,
    duration: acceleration ? dv / acceleration : 0,
  };
  sampleBurn(burn, physicsStep, body.position, body.velocity);
  body.deltaV -= dv;
  body.load = dv / (physicsStep * gravity);
}

// Integrate paired, smooth thrust pulses analytically. Each axis accelerates,
// coasts, then brakes to rest. Overlapping burns add vectorially so momentum
// carries through a turn. Positions use scene units, derivatives use SI.
export class Maneuver {
  vx = 0;
  vy = 0;
  vz = 0;
  ax = 0;
  ay = 0;
  az = 0;

  constructor(
    private t: number,
    private seconds: number,
    private metres: number,
    public x = 0,
    public y = 0,
    public z = 0,
  ) {}

  burn(start: number, end: number, dx: number, dy: number, dz: number) {
    if (this.t <= start) return this;
    const fraction = 0.4; // Accelerate for 40%, coast for 20%, brake for 40%.
    const duration = end - start;
    const u = Math.min(1, (this.t - start) / duration);
    const reverse = u > 0.5;
    const age = reverse ? 1 - u : u;
    const k = Math.min(1, age / fraction);
    const cruise = 1 / (1 - fraction);
    // Integral of smoothstep on the ramp, then a straight coast.
    const d = cruise * (age < fraction ? fraction * k ** 3 * (1 - 0.5 * k) : age - fraction / 2);
    const p = reverse ? 1 - d : d;
    const span = duration * this.seconds * timeCompression;
    const speed = (this.metres * cruise) / span;
    const v = speed * k * k * (3 - 2 * k);
    const a = ((reverse ? -1 : 1) * speed * 6 * k * (1 - k)) / (span * fraction);
    this.x += dx * p;
    this.y += dy * p;
    this.z += dz * p;
    this.vx += dx * v;
    this.vy += dy * v;
    this.vz += dz * v;
    this.ax += dx * a;
    this.ay += dy * a;
    this.az += dz * a;
    return this;
  }

  // Follow the velocity vector in open space. At low speed the attitude
  // controller levels the craft and aligns it with its berth (+X).
  pose(alignment = 1) {
    const { x, y, z, vx, vy, vz, ax, ay, az } = this;
    const horizontal = Math.hypot(vx, vy);
    const course = ramp(horizontal, 0, 13) * alignment;
    const yaw = Math.atan2(vy, vx) * course;
    const pitch = Math.atan2(vz, horizontal + 6) * course * 0.72;
    const along = ax * Math.cos(yaw) + ay * Math.sin(yaw);
    const lateral = ay * Math.cos(yaw) - ax * Math.sin(yaw);
    const bank = -Math.atan(lateral / gravity) * course * 0.8;
    const forward = along * Math.cos(pitch) + az * Math.sin(pitch);
    const up = az * Math.cos(pitch) - along * Math.sin(pitch);
    const vertical = up * Math.cos(bank) - lateral * Math.sin(bank);
    const cross = up * Math.sin(bank) + lateral * Math.cos(bank);
    // Smooth saturation keeps the different arrays readable during both
    // low-speed docking and high-acceleration catapult shots.
    const power = (a: number) => Math.tanh(Math.max(0, a) / (gravity * 0.75));
    return {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      ax,
      ay,
      az,
      yaw,
      pitch,
      bank,
      speed: Math.hypot(vx, vy, vz),
      load: Math.hypot(ax, ay, az) / gravity,
      thrust: power(forward),
      brake: power(-forward),
      lift: power(vertical),
      down: power(-vertical),
      lateral: Math.tanh(cross / gravity),
    };
  }
}

// A Petrel's main drive pivots from aft to ventral. The cheek ports
// brake independently so the cabin can stay aligned for touchdown.
export function vectorPods(p: ReturnType<Maneuver['pose']>, vertical: number) {
  const tilt = (vertical * Math.PI) / 2;
  return { ...p, tilt: vertical, thrust: p.thrust * Math.cos(tilt) + p.lift * Math.sin(tilt) };
}
