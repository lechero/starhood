import {
  awaitingClearance,
  approachAt,
  legSeconds,
  liftSeconds,
  type Freight,
  type Stop,
} from '../../lib/flight/ship-freight';
import type { Petrel } from '../../lib/flight/ship-dispatch';
import { apronX, apronY, apronDeck, petrelFeet, petrelMetres } from '../aurora/airframes';
import { Maneuver, vectorPods, timeCompression } from '../aurora/flight-physics';
import { podX, rackHeight } from '../aurora/pod-rack';
import { metresPerUnit } from '../aurora/profile';
import { ramp, sites, inOrbit } from './catalog';

export const stopSite = (id: Stop) => sites.find((site) => site.id === id);
export const stopName = (id: Stop) => stopSite(id)?.name ?? 'Aurora';
/** Where a shuttle is, for a line of text. A local cargo job has no stop. */
export const whereabouts = (f: Freight) => (f.haul ? 'Local cargo job' : stopName(f.at));
export const atPort = (id: Stop) => {
  const s = stopSite(id);
  return !!s && inOrbit(s);
};
export const gearHeight = petrelFeet * petrelMetres;
export const padSpacing = 90;
export const berth = (at: Stop, id: Petrel = 0) =>
  at === 'aurora'
    ? {
        x: apronX * metresPerUnit,
        y: (id === 0 ? -apronY : apronY) * metresPerUnit,
        z: apronDeck * metresPerUnit,
      }
    : { x: 0, y: (atPort(at) ? -176 : -116) - id * padSpacing, z: atPort(at) ? 16 : 1.6 };

// Reverse the clock for approach. Reflect X so both legs fly nose first.
function berthMotion(at: Stop, id: Petrel, u: number, landing: boolean) {
  const height = at === 'aurora' ? 199 : 97;
  const lane = at === 'aurora' ? (id === 0 ? -106 : 106) : -55;
  const sign = landing ? -1 : 1;
  const motion = new Maneuver(u, landing ? legSeconds - approachAt : liftSeconds, 1)
    .burn(0.067, 0.48, 0, 0, height)
    .burn(0.34, 1.66, sign * 3340, 0, 2 * (612 - height))
    .burn(0.33, 0.82, 0, lane, 0);
  motion.vx *= sign;
  motion.vy *= sign;
  motion.vz *= sign;
  return motion;
}

// Coordinates are relative to the contact plane, in metres. Clear the
// gun line or terminal cranes vertically before translating across them.
export function routePose(f: Freight, id: Petrel = 0) {
  const job = f.job,
    fly = job?.order.kind === 'fly' ? job.order : null;
  const t = fly && job ? job.time : 0;
  const landing = !!fly && t >= approachAt,
    cruise = !!fly && t >= liftSeconds && !landing;
  const at = landing && fly ? fly.to : f.at;
  const u = !fly ? 0 : landing ? (legSeconds - t) / (legSeconds - approachAt) : Math.min(1, t / liftSeconds);
  const motion = berthMotion(at, id, u, landing);
  if (fly && cruise) {
    // At the floating origin only the velocity is shared between frames.
    // Match both local trajectories without snapping the nose at either cut.
    const arrival = berthMotion(fly.to, id, 1, true);
    const span = approachAt - liftSeconds;
    const age = (t - liftSeconds) / span;
    const progress = ramp(age, 0, 1);
    const rate = (6 * age * (1 - age)) / (span * timeCompression);
    const dx = arrival.vx - motion.vx,
      dz = arrival.vz - motion.vz;
    motion.vx += dx * progress;
    motion.vz += dz * progress;
    motion.ax = dx * rate;
    motion.az = dz * rate;
  }
  const tilt = ramp(u, 0, 0.067) * (1 - ramp(u, 0.33, 0.49));
  const pose = vectorPods(motion.pose(), tilt);
  const gear = 1 - ramp(u, 0.22, 0.46);
  function label() {
    if (!job) {
      if (f.haul) return 'On a cargo job';
      if (at === 'aurora') return 'On the apron';
      return atPort(at) ? 'Docked' : 'Landed';
    }
    if (job.order.kind === 'withdraw') return 'Loading from hold';
    if (job.order.kind === 'stow') return 'Stowing on F deck';
    if (job.order.kind === 'load') return 'Loading cargo';
    if (job.order.kind === 'sell') return 'Unloading cargo';
    if (awaitingClearance(f)) return 'Holding for clearance';
    if (cruise) return 'Transfer burn';
    if (landing) {
      if (u < 0.07) return 'Securing clamps';
      if (u < 0.29) return atPort(at) ? 'Docking' : 'Touchdown';
      return u < 0.49 ? 'Gear down' : 'Final approach';
    }
    if (u < 0.07) return 'Releasing clamps';
    return u < 0.4 ? 'Vertical lift' : 'Departure burn';
  }
  const phase = label();
  return { ...pose, at, phase, t, altitude: pose.z, gear, cruise, landing, u, clear: ramp(u, 0.067, 0.48) };
}

// Each crane cycle lifts one pod clear of the rack, traverses, then sets it
// down. The order of unloading is the reverse of loading.
export function podPosition(f: Freight, index: number) {
  const n = f.cargo?.pods ?? 0;
  const job = f.job;
  let aboard = index < n ? 1 : 0,
    carry = 0,
    active = false,
    elapsed = 0;
  if (job && job.order.kind !== 'fly') {
    const load = job.order.kind === 'load';
    const slot = load ? index - n : n - 1 - index;
    if (slot >= 0 && slot < job.order.pods) {
      const u = (job.time - 0.5) / 3 - slot;
      elapsed = u;
      const progress = load ? u : 1 - u;
      aboard = ramp(progress, 0.32, 0.68);
      carry = ramp(progress, 0.16, 0.32) * (1 - ramp(progress, 0.68, 0.84));
      active = u >= 0 && u < 1;
    }
  }
  const rackZ = gearHeight + rackHeight;
  return {
    x: podX(index),
    y: (1 - aboard) * 37,
    z: 4.7 + (rackZ - 4.7) * aboard + carry * 17,
    aboard: aboard === 1,
    active,
    release: 1 - ramp(elapsed, 0, 0.16) + ramp(elapsed, 0.84, 1),
  };
}
