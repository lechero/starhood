import type { Vec3 } from '../lib/astro/kepler';
import { gravity } from './aurora/flight-physics';
import type { BattleField } from './battle-field';

// What the plot knows about a contact, as opposed to where the contact is.
// The simulation stays exact. This module derives the picture a sensor
// officer would hold: thermal signature, the source of each track, where a
// lost contact should be by now, and how far its drive could have moved it.
export type TrackKind = 'Ship' | 'Fighter' | 'Shuttle' | 'Missile' | 'Torpedo';
export type TrackSource = 'Link' | 'Radar' | 'Heat' | 'Lost';
export interface Emitter {
  id: number;
  kind: TrackKind;
  friendly: boolean;
  length: number;
  position: Vec3;
  velocity: Vec3;
  load: number;
  deltaV: number;
  age: number;
  ignition: number;
}
export interface TrackLayers {
  history: boolean;
  forecast: boolean;
  possible: boolean;
  heat: boolean;
  ranges?: boolean;
}
export const allTracks: TrackLayers = { history: true, forecast: true, possible: true, heat: true, ranges: true };
export const noTracks: TrackLayers = { history: false, forecast: false, possible: false, heat: false, ranges: false };

type Fix = { position: Vec3; velocity: Vec3; time: number; deltaV: number };
export interface ContactTrack {
  // Drive plume and nozzle, 0 cold to 1 at the rated burn. Lags the throttle.
  heat: number;
  source: TrackSource;
  fix: Fix;
  // Recent samples follow a turn. The wake keeps the whole engagement.
  recent: Vec3[];
  recentHeat: number[];
  wake: Vec3[];
  wakeHeat: number[];
  rated: number;
}

const round = (kind: TrackKind) => kind === 'Missile' || kind === 'Torpedo';
// Seconds to light and to cool. A capital's radiators hold heat long after
// the burn. A missile motor is dark again a few seconds after cutoff.
const thermal: Record<TrackKind, { rise: number; fall: number; idle: number; plume: number }> = {
  Ship: { rise: 1.6, fall: 16, idle: 1, plume: 8 },
  Fighter: { rise: 0.45, fall: 5, idle: 0.018, plume: 0.9 },
  // A Petrel is a larger airframe on a quarter of a fighter's thrust.
  Shuttle: { rise: 0.6, fall: 6, idle: 0.03, plume: 0.45 },
  Missile: { rise: 0.2, fall: 2.6, idle: 0.0016, plume: 0.62 },
  Torpedo: { rise: 0.3, fall: 3.4, idle: 0.0026, plume: 0.4 },
};
// An idle frigate's radiators are visible across the sector.
const infraredReach = 42000;
const craftRadar = { Ship: 24000, Fighter: 4200, Shuttle: 4200, Missile: 2400, Torpedo: 2800 };
// A shuttle carries a fighter's set and returns a fighter's echo.
export const radarReach: Record<'Ship' | 'Fighter' | 'Shuttle', Record<TrackKind, number>> = {
  Ship: { Ship: 90000, Fighter: 9000, Shuttle: 9000, Missile: 5500, Torpedo: 6500 },
  Fighter: craftRadar,
  Shuttle: craftRadar,
};
export const recentSamples = 49;
export const wakeSamples = 180;

// Relative infrared power. A hull radiates with its area, a plume with thrust.
export function emission(kind: TrackKind, length: number, heat: number) {
  const { idle, plume } = thermal[kind];
  const area = kind === 'Ship' ? (length / 700) ** 2 : 1;
  return area * (idle + plume * Math.max(0, heat));
}
// Metres at which a passive sensor still holds the contact.
export const heatReach = (kind: TrackKind, length: number, heat: number) =>
  infraredReach * Math.sqrt(emission(kind, length, heat));

// Farthest a drive can carry its craft from the ballistic point in t seconds:
// burn in one direction until the propellant is gone, then coast.
export function driveReach(t: number, g: number, deltaV: number) {
  const a = g * gravity;
  if (!(a > 0) || !(deltaV > 0) || t <= 0) return 0;
  const burn = Math.min(t, deltaV / a);
  return a * burn * (t - burn / 2);
}

// Closest point of approach of two coasting contacts within the horizon.
export function closestApproach(
  a: { position: Vec3; velocity: Vec3 },
  b: { position: Vec3; velocity: Vec3 },
  horizon: number,
) {
  const r = b.position.map((n, i) => n - a.position[i]);
  const v = b.velocity.map((n, i) => n - a.velocity[i]);
  const vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  const time = vv > 1e-9 ? Math.min(horizon, Math.max(0, -(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) / vv)) : 0;
  return {
    time,
    miss: Math.hypot(r[0] + v[0] * time, r[1] + v[1] * time, r[2] + v[2] * time),
    point: a.position.map((n, i) => n + a.velocity[i] * time) as Vec3,
    target: b.position.map((n, i) => n + b.velocity[i] * time) as Vec3,
  };
}

// Seconds of forecast worth drawing for a view this many metres across.
// A capital at 100 m/s should cross a fifth of the window, not leave it.
export function forecastHorizon(viewMetres: number) {
  return Math.min(1800, Math.max(20, viewMetres * 0.003));
}
// Round intervals for time marks, at most six along a forecast.
export function forecastMarks(horizon: number) {
  const step = [5, 10, 15, 30, 60, 120, 300, 600].find((s) => horizon / s <= 6) ?? 900;
  const marks: number[] = [];
  for (let t = step; t <= horizon + 1e-6; t += step) marks.push(t);
  return marks;
}
export const forecastLabel = (seconds: number) =>
  seconds < 60 ? '+' + seconds + 's' : '+' + +(seconds / 60).toFixed(1) + 'm';

export class BattleTracks {
  private readonly book = new Map<number, ContactTrack>();
  private ticks = 0;
  time = 0;
  // How much farther the ships' sets see than the ones they sailed with.
  reach = 1;
  masked?: (from: Vec3, to: Vec3) => boolean;
  get shipRange() {
    return radarReach.Ship.Ship * this.reach;
  }

  checkpoint() {
    return { ticks: this.ticks, time: this.time, reach: this.reach, entries: [...this.book] };
  }
  restore(save: ReturnType<BattleTracks['checkpoint']>) {
    this.book.clear();
    for (const [id, track] of save.entries) this.book.set(id, track);
    this.ticks = save.ticks;
    this.time = save.time;
    this.reach = save.reach;
  }

  of(unit: { id: number }) {
    return this.book.get(unit.id);
  }

  // Once per simulation tick, after the units have moved.
  observe<U extends Emitter>(units: U[], dt: number, rated: (unit: U) => number) {
    this.time += dt;
    // A zero step only opens tracks for contacts that have just appeared.
    const sampleRecent = dt > 0 && this.ticks % 10 === 0;
    const sampleWake = dt > 0 && this.ticks % 60 === 0;
    if (dt > 0) this.ticks++;
    const watchers = units.filter((u) => u.friendly && !round(u.kind));
    for (const unit of units) {
      let track = this.book.get(unit.id);
      if (!track) {
        track = {
          heat: 0,
          source: unit.friendly ? 'Link' : 'Radar',
          fix: { position: [...unit.position], velocity: [...unit.velocity], time: this.time, deltaV: unit.deltaV },
          recent: [[...unit.position]],
          recentHeat: [0],
          wake: [[...unit.position]],
          wakeHeat: [0],
          rated: rated(unit),
        };
        this.book.set(unit.id, track);
      }
      const { rise, fall } = thermal[unit.kind];
      const lit = unit.age + 1e-8 >= unit.ignition;
      const demand = lit && track.rated > 0 ? Math.min(1.25, unit.load / track.rated) : 0;
      track.heat += (demand - track.heat) * (1 - Math.exp(-dt / (demand > track.heat ? rise : fall)));
      if (track.heat < 1e-4) track.heat = 0;
      track.source = unit.friendly ? 'Link' : this.detect(unit, track.heat, watchers);
      if (track.source !== 'Lost')
        track.fix = {
          position: [...unit.position],
          velocity: [...unit.velocity],
          time: this.time,
          deltaV: unit.deltaV,
        };
      if (sampleRecent) {
        track.recent.push([...unit.position]);
        track.recentHeat.push(track.heat);
        if (track.recent.length > recentSamples) {
          track.recent.shift();
          track.recentHeat.shift();
        }
      }
      if (sampleWake) {
        track.wake.push([...unit.position]);
        track.wakeHeat.push(track.heat);
        if (track.wake.length > wakeSamples) {
          track.wake.shift();
          track.wakeHeat.shift();
        }
      }
    }
    if (this.book.size > units.length) {
      const live = new Set(units.map((u) => u.id));
      for (const id of this.book.keys()) if (!live.has(id)) this.book.delete(id);
    }
  }

  // In a live engagement even a capital needs a clear line of sight.
  private detect(unit: Emitter, heat: number, watchers: Emitter[]): TrackSource {
    let warm = false;
    const thermalRange = unit.kind === 'Ship' ? 0 : heatReach(unit.kind, unit.length, heat) * this.reach;
    for (const w of watchers) {
      const range = Math.hypot(
        unit.position[0] - w.position[0],
        unit.position[1] - w.position[1],
        unit.position[2] - w.position[2],
      );
      const gain = w.kind === 'Ship' ? this.reach : 1;
      const radar = range <= radarReach[w.kind as 'Ship' | 'Fighter' | 'Shuttle'][unit.kind] * gain;
      // Avoid an ephemeris lookup for every out-of-range pair at 24×.
      if (!radar && (warm || w.kind !== 'Ship' || range > thermalRange)) continue;
      if (this.masked?.(w.position, unit.position)) continue;
      if (radar) return 'Radar';
      warm = true;
    }
    if (unit.kind === 'Ship') return this.masked ? 'Lost' : 'Radar';
    return warm ? 'Heat' : 'Lost';
  }

  // Where the plot puts the contact. A lost track coasts from its last fix,
  // inside a sphere that grows with everything its drive could have done.
  estimate(unit: Emitter) {
    const track = this.book.get(unit.id);
    if (!track || track.source !== 'Lost')
      return { position: unit.position, velocity: unit.velocity, age: 0, spread: 0, lost: false };
    const age = this.time - track.fix.time;
    return {
      position: track.fix.position.map((n, i) => n + track.fix.velocity[i] * age) as Vec3,
      velocity: track.fix.velocity,
      age,
      spread: unit.length + driveReach(age, track.rated, track.fix.deltaV),
      lost: true,
    };
  }
}

type Forecast = { time: number; horizon: number; path: Vec3[]; step: number };
// Forecasts change slowly compared with the frame rate. Refresh each a few
// times a second of battle time, or when the zoom asks for a new horizon.
export class Forecasts {
  private readonly cache = new Map<number, Forecast>();
  constructor(
    private readonly field?: BattleField,
    private readonly origin: Vec3 = [0, 0, 0],
  ) {}

  get(id: number, state: { position: Vec3; velocity: Vec3 }, time: number, horizon: number, steps = 40) {
    const held = this.cache.get(id);
    if (held && Math.abs(held.time - time) < 0.2 && Math.abs(held.horizon / horizon - 1) < 0.04) return held;
    const step = horizon / steps;
    const path: Vec3[] = [[...state.position]];
    if (this.field?.primary)
      path.push(...this.field.coast(state.position, state.velocity, this.origin, horizon, step).path);
    else
      for (let i = 1; i <= steps; i++)
        path.push(state.position.map((n, k) => n + state.velocity[k] * step * i) as Vec3);
    const next = { time, horizon, path, step };
    this.cache.set(id, next);
    return next;
  }
  prune(live: Set<number>) {
    for (const id of this.cache.keys()) if (!live.has(id)) this.cache.delete(id);
  }
}

// Position on a forecast at t seconds, by linear interpolation of its samples.
export function forecastAt({ path, step }: { path: Vec3[]; step: number }, t: number): Vec3 {
  const n = Math.min(path.length - 1, Math.max(0, t / step));
  const i = Math.min(path.length - 2, Math.floor(n));
  const f = n - i;
  return path[i].map((a, k) => a + (path[i + 1][k] - a) * f) as Vec3;
}
