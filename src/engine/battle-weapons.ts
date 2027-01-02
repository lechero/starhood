import type { Vec3 } from '../lib/astro/kepler';
import { ENGINES, solutionError, tacticalReach } from '../lib/flight/ranges';
import { gravity } from './aurora/flight-physics';

// What each weapon is, and how a round finds its way. All in metres, seconds
// and m/s. The figures of reach and drive come from `lib/flight/ranges.ts`.
export type Shell = 'Missiles' | 'Torpedoes' | 'Slugs' | 'Drones';
export type RoundKind = 'Missile' | 'Torpedo' | 'Slug' | 'Drone';
type Engine = keyof typeof solutionError;
const arm = (kind: RoundKind, engine: Engine, prefix: string, damage: number, reload: number, waits = false) => ({
  kind,
  engine,
  prefix,
  damage,
  // Seconds before the same ship fires the next one. A salvo only beats the
  // defense if it arrives together, so the cells let it go in a ripple.
  reload,
  // Rounds that leave too far apart to swamp anything. The first ones drift
  // until the last is out, and then all light together.
  waits,
  reach: 1000 * tacticalReach[engine],
  error: 1000 * solutionError[engine],
  g: ENGINES[engine].g,
  speed: 1000 * ENGINES[engine].speed,
  life: ENGINES[engine].life,
});
export const arms: Record<Shell, ReturnType<typeof arm>> = {
  Missiles: arm('Missile', 'missile', 'M', 18, 0.8),
  Torpedoes: arm('Torpedo', 'torpedo', 'T', 32, 2.5, true),
  Slugs: arm('Slug', 'rail', 'S', 9, 6),
  Drones: arm('Drone', 'drone', 'D', 12, 1.5),
};
export const shells = Object.keys(arms) as Shell[];
/** What a round flies on. Most have the motor of their shell. */
export type Motor = { g: number; speed: number; life: number };
export const dartMotor: Motor = { g: ENGINES.dart.g, speed: 1000 * ENGINES.dart.speed, life: ENGINES.dart.life };
export const shellOf = (kind: RoundKind) => shells.find((s) => arms[s].kind === kind)!;
// Kept back from the boost for the end of the flight.
const reserve = 0.12;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

/** Metres a drive covers in a time, from rest: a burn and then a coast. */
export function covered(seconds: number, g: number, speed: number) {
  if (!g) return speed * seconds;
  const a = g * gravity;
  const burn = speed / a;
  return seconds < burn ? 0.5 * a * seconds * seconds : speed * seconds - (0.5 * speed * speed) / a;
}

// Seconds until two that coast on are closest.
const passing = (r: Vec3, v: Vec3) => -dot(r, v) / Math.max(1e-9, dot(v, v));

/** Seconds until something with this drive can meet a contact `r` away that
 * moves at `v`, with the pull of the nearest world on both of them. */
export function meeting(r: Vec3, v: Vec3, pull: Vec3, g: number, speed: number, life: number) {
  const gap = (t: number) => size(add(add(r, scale(v, t)), scale(pull, (t * t) / 3))) - covered(t, g, speed);
  if (gap(0) <= 0) return 0;
  // Walk out to the first meeting, then narrow it. With little left to burn
  // she is only in reach around the moment they pass, so the walk stops there.
  const pass = passing(r, v);
  let low = 0;
  let step = Math.max(0.01, size(r) / Math.max(1, speed + size(v)) / 24);
  while (low < life) {
    const high = low < pass && pass < low + step ? pass : low + step;
    if (gap(high) <= 0) {
      let a = low,
        b = high;
      for (let i = 0; i < 30; i++) {
        const mid = (a + b) / 2;
        if (gap(mid) <= 0) b = mid;
        else a = mid;
      }
      return b;
    }
    low = high;
    step *= 1.06;
  }
}

/** What a round coasts at after its boost, in m/s. */
export const cruise = (shell: Shell) => coasts(arms[shell]);
export const coasts = ({ g, speed }: Motor) => speed * (g ? 1 - reserve : 1);
/** Seconds a round takes to reach a contact, or nothing if it cannot. */
export function flightSeconds(shell: Shell, r: Vec3, v: Vec3, pull: Vec3 = [0, 0, 0], speed = cruise(shell)) {
  const { g, life } = arms[shell];
  return meeting(r, v, pull, g, speed, life);
}

/** The thrust a round asks for, in m/s²: a boost onto a meeting course, a
 * coast with small corrections, and a hard turn at the end. */
export function steer(
  round: { deltaV: number; velocity: Vec3; position: Vec3 },
  motor: Motor,
  aim: { position: Vec3; velocity: Vec3 },
  pull: Vec3,
  seconds: number,
): Vec3 {
  const { g, speed, life } = motor;
  const most = g * gravity;
  if (!most || round.deltaV <= 0) return [0, 0, 0];
  const r = add(aim.position, scale(round.position, -1));
  const v = add(aim.velocity, scale(round.velocity, -1));
  const boost = round.deltaV - reserve * speed;
  if (boost > 1) {
    const pass = passing(r, v);
    const t = meeting(r, v, pull, g, boost, life) ?? (pass > 0 ? pass : size(r) / speed);
    const way = add(add(r, scale(v, t)), scale(pull, (t * t) / 3));
    // Spread the last of the boost over the step.
    const a = Math.min(most, boost / seconds);
    return scale(way, a / Math.max(1e-9, size(way)));
  }
  const speed2 = dot(v, v);
  const left = passing(r, v);
  if (left <= 0) return [0, 0, 0];
  const ahead = add(add(r, scale(v, left)), scale(pull, (left * left) / 3));
  // Only what is across the line counts. Along it she just arrives sooner or
  // later, and the reserve is not for that.
  const miss = add(ahead, scale(v, -dot(ahead, v) / Math.max(1e-9, speed2)));
  const off = size(miss);
  if (off < 1) return [0, 0, 0];
  // Far out a correction spreads over the way there. Close in the round
  // turns as hard as it can.
  const wanted = left > 30 ? off / left / seconds : (3 * off) / (left * left);
  if (left > 30 && wanted * seconds < 0.4) return [0, 0, 0];
  return scale(miss, Math.min(most, wanted, round.deltaV / seconds) / off);
}

/** Where two contacts came closest within the last step, if they did. */
export function closest(
  a: { previous: Vec3; position: Vec3 },
  b: { previous: Vec3; position: Vec3 },
): { miss: number; at: number; line: Vec3 } | undefined {
  const from = add(a.previous, scale(b.previous, -1));
  const step = add(add(a.position, scale(b.position, -1)), scale(from, -1));
  const at = -dot(from, step) / Math.max(1e-12, dot(step, step));
  if (at < 0 || at > 1) return;
  const line = add(from, scale(step, at));
  return { miss: size(line), at, line };
}

// A slug bursts into a cloud of shot a second before it arrives. The cloud
// has this spread in metres, and this many pieces.
const cloud = { spread: 500, pieces: 40 };
const target = (length: number) => 0.5 * Math.PI * (0.32 * length) ** 2;
const density = (length: number) => (cloud.pieces * target(length)) / (2 * Math.PI * cloud.spread ** 2);
/** Chance that the cloud touches a hull its centre misses by this much. */
export const slugHit = (miss: number, length: number) =>
  1 - Math.exp(-density(length) * Math.exp(-(miss * miss) / (2 * cloud.spread ** 2)));
/** The same before firing, from how far out the aim is likely to be. */
export const slugOdds = (length: number, off: number) =>
  1 - Math.exp((-density(length) * cloud.spread ** 2) / (cloud.spread ** 2 + off * off));
/** Metres a ship can be from where her coast would have taken her. */
export const dodged = (g: number, seconds: number, duty = 1) => 0.5 * g * gravity * seconds * seconds * duty;

/** How a guided round ends when it goes by a hull. */
export function struck(miss: number, hull: number, round: number): 'direct' | 'near' | 'past' {
  const reach = 0.32 * hull + round / 2;
  return miss <= reach ? 'direct' : miss <= reach + 250 ? 'near' : 'past';
}
