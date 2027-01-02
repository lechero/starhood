import type { Vec3 } from '../lib/astro/kepler';
import {
  BEARING_ERROR,
  craftHeat,
  frigateMetres,
  reconCraft,
  GROUND_ELEVATION,
  GROUND_RADAR,
  LINK_RANGE,
  RADAR_ERROR,
  RADAR_HEARD,
  radarReach,
  SEEKER_RANGE,
  solutionError,
} from '../lib/flight/ranges';
import { cold, cooling, heatReach, type Posture } from '../lib/vessel/signature';
import { gravity } from './aurora/flight-physics';
import type { BattleField } from './battle-field';

// What each side knows about a contact, as opposed to where the contact is.
// The simulation stays exact. Both sides see by the same rules, from
// `lib/flight/ranges.ts` and `lib/vessel/signature.ts`: heat gives a
// direction, watching it move or a second ship gives a range, and radar gives
// both at once. What is lost coasts on along its orbit until it is found.
export type TrackKind = keyof typeof reconCraft | 'Ship' | 'Fighter' | 'Shuttle' | 'Missile' | 'Torpedo' | 'Drone' | 'Slug';
export type TrackSource = 'Link' | 'Radar' | 'Signals' | 'Heat' | 'Lost' | 'Unseen';
export type Side = 'ours' | 'theirs';
export type Shot = keyof typeof solutionError;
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
  posture?: Posture;
  hp?: number;
  /** How much farther she sees with a sensor pod out, as a share. */
  keen?: number;
}
// A radar on the ground: where it stands, and which way is up.
export interface GroundWatch {
  id: string;
  friendly: boolean;
  position: Vec3;
  up: Vec3;
}
export interface TrackLayers {
  history: boolean;
  forecast: boolean;
  possible: boolean;
  heat: boolean;
  ranges?: boolean;
  coverage?: boolean;
  sources?: boolean;
}
export const allTracks: TrackLayers = { history: true, forecast: true, possible: true, heat: true, ranges: true, coverage: true, sources: true };
export const noTracks: TrackLayers = { history: false, forecast: false, possible: false, heat: false, ranges: false, coverage: false, sources: false };

type Motion = { position: Vec3; velocity: Vec3 };
type Fix = Motion & { time: number; deltaV: number };
// Where a contact was, about the world she was at, in km.
export interface Mark {
  host?: string;
  at: Vec3;
  time: number;
  heat: number;
}
export interface ContactTrack {
  // Drive plume and nozzle, 0 cold to 1 at the rated burn. Lags the throttle.
  heat: number;
  // What a sensor far away sees: 1 with the drive lit, and the radiators'
  // slow fall after it.
  warmth: number;
  source: TrackSource;
  // Who holds it: a ship's number or a ground site's name.
  by?: number | string;
  /** The ground sites that have it on their radar. */
  sites?: string[];
  // How far the fix may be out, in metres, and the seconds it has been held.
  error: number;
  held: number;
  // How far the direction to it has swung for our own observers, in radians.
  sweep: number;
  // How far the plot is out just now. Never shown, only added.
  offset: Vec3;
  fix: Fix;
  seen: boolean;
  // Recent samples follow a turn, the wake the last minutes, and the log the
  // hours of an orbit.
  recent: Vec3[];
  recentHeat: number[];
  recentTime: number[];
  wake: Vec3[];
  wakeHeat: number[];
  wakeTime: number[];
  log: Mark[];
  rated: number;
}
// What the other side has of a ship of ours.
export type Held = Pick<ContactTrack, 'source' | 'error' | 'held' | 'sweep' | 'offset' | 'fix' | 'seen' | 'by' | 'sites'>;

const rank: Record<TrackSource, number> = { Unseen: 0, Lost: 0, Heat: 1, Signals: 2, Radar: 3, Link: 4 };
const isRound = (kind: TrackKind) => kind === 'Missile' || kind === 'Torpedo' || kind === 'Drone' || kind === 'Slug';
// Seconds to light and to cool, for the glow a camera sees up close.
const thermal: Record<TrackKind, { rise: number; fall: number }> = {
  Ship: { rise: 1.6, fall: 16 },
  Scout: { rise: 0.3, fall: 4 },
  Sensor: { rise: 0.4, fall: 5 },
  Fighter: { rise: 0.45, fall: 5 },
  Shuttle: { rise: 0.6, fall: 6 },
  Missile: { rise: 0.2, fall: 2.6 },
  Torpedo: { rise: 0.3, fall: 3.4 },
  Drone: { rise: 0.2, fall: 2.6 },
  Slug: { rise: 0.1, fall: 60 },
};
export const recentSamples = 49;
export const wakeSamples = 180;
export const logSamples = 480;
const recentEvery = 1 / 6 - 1e-6,
  wakeEvery = 1 - 1e-6,
  logEvery = 60 - 1e-6;
// Seconds between looks. A contact moves a few hundred metres in one.
const lookEvery = 0.1 - 1e-6;

/** Metres at which a passive sensor holds a contact. */
export function shows(unit: Pick<Emitter, 'kind' | 'length' | 'load' | 'posture'>, warmth: number) {
  if (unit.kind !== 'Ship') {
    const { cold: dark, lit } = craftHeat[unit.kind];
    return 1000 * (dark + (lit - dark) * Math.min(1, Math.max(0, warmth)));
  }
  return 1000 * heatReach({ metres: unit.length, heat: warmth, posture: unit.posture ?? 'link', thrust: unit.load });
}
/** Metres at which a ship's signals are heard. */
export const heard = (posture: Posture | undefined) =>
  1000 * (posture === 'radar' ? RADAR_HEARD : posture === 'silent' ? 0 : LINK_RANGE);

// A fixed spread for each contact and side, so a plot is out by a steady
// amount in a steady direction, and not by a new throw of the dice each tick.
const spread = (id: number, axis: number) => {
  const x = Math.sin(id * 127.1 + axis * 311.7) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
};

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


/** How the world stands in the way, and what the light does. */
export interface Sight {
  masked: (from: Vec3, to: Vec3) => boolean;
  /** What share of its reach a passive sensor has along this line. */
  light?: (from: Vec3, to: Vec3) => number;
  /** Where a contact is about the world she is at, in km. */
  place?: (position: Vec3) => { host?: string; at: Vec3 };
}

export class BattleTracks {
  // The plot uses the very same gain and line of sight as acquisition.
  readonly linkedEyes = new Set<number>();
  coverage(eye: Pick<Emitter, 'kind' | 'friendly' | 'posture' | 'keen'>, length = frigateMetres) {
    const { kind } = eye;
    const gain = kind === 'Ship' ? (eye.friendly ? this.reach : 1) : 0.3 * (1 + (eye.keen ?? 0));
    const sensor = kind === 'Scout' || kind === 'Sensor' ? reconCraft[kind] : undefined;
    const active = eye.posture === 'radar' || kind === 'Fighter';
    const radar = sensor ? sensor.radar * Math.sqrt(length / frigateMetres) : radarReach(length) * gain;
    return { radar: active ? radar : 0, passive: sensor?.passive ?? gain };
  }
  private readonly book = new Map<number, ContactTrack>();
  private readonly theirs = new Map<number, Held>();
  private looked = -Infinity;
  time = 0;
  // How much farther the flagship's sets see than the ones she sailed with.
  reach = 1;
  sight?: Sight;
  // Radars on the ground, placed anew before every look.
  ground: GroundWatch[] = [];
  // Whether the other side has to be found first. A drill at arm's length has
  // everybody in plain sight.
  hidden = false;

  checkpoint() {
    return {
      time: this.time,
      looked: this.looked,
      reach: this.reach,
      hidden: this.hidden,
      entries: [...this.book],
      theirs: [...this.theirs],
    };
  }
  restore(save: ReturnType<BattleTracks['checkpoint']>) {
    this.book.clear();
    this.theirs.clear();
    for (const [id, track] of save.entries) this.book.set(id, track);
    for (const [id, track] of save.theirs) this.theirs.set(id, track);
    this.time = save.time;
    // JSON has no infinity.
    this.looked = save.looked ?? -Infinity;
    this.reach = save.reach;
    this.hidden = save.hidden;
  }

  of(unit: { id: number }) {
    return this.book.get(unit.id);
  }
  /** What the raiders have of one of ours. */
  heldBy(unit: { id: number }) {
    return this.theirs.get(unit.id);
  }
  /** Whether a contact has ever been on this side's plot. */
  known(unit: { id: number; friendly: boolean }) {
    return unit.friendly || !this.hidden || !!this.book.get(unit.id)?.seen;
  }

  /** Whether our own side holds this contact now. */
  holds(unit: { id: number; friendly: boolean }) {
    const source = this.book.get(unit.id)?.source;
    return unit.friendly || (source !== undefined && source !== 'Unseen' && source !== 'Lost');
  }
  /** Whether the side it fights against holds this contact now. */
  held(unit: { id: number; friendly: boolean }) {
    if (!this.hidden) return true;
    const source = (unit.friendly ? this.theirs : this.book).get(unit.id)?.source;
    return source !== undefined && source !== 'Unseen' && source !== 'Lost';
  }
  /** A contact that has been watched for hours before the fight opens. */
  acquire<U extends Emitter>(unit: U, rated: (unit: U) => number) {
    const track = this.open(unit, rated(unit));
    this.book.set(unit.id, { ...track, source: 'Heat', seen: true, error: 2000, sweep: 0.3, held: 3600 });
  }

  // Contacts nobody holds coast on. The battle moves these with the ships.
  get ghosts(): Motion[] {
    const list: Motion[] = [];
    for (const track of this.book.values()) if (track.source === 'Lost') list.push(track.fix);
    for (const track of this.theirs.values()) if (track.source === 'Lost') list.push(track.fix);
    return list;
  }

  // After every step of the clock, once the units have moved.
  observe<U extends Emitter>(units: U[], dt: number, rated: (unit: U) => number) {
    this.time += dt;
    const { time } = this;
    for (const unit of units) {
      let track = this.book.get(unit.id);
      if (!track) this.book.set(unit.id, (track = this.open(unit, rated(unit))));
      const { rise, fall } = thermal[unit.kind];
      const lit = unit.age + 1e-8 >= unit.ignition;
      const demand = lit && track.rated > 0 ? Math.min(1.25, unit.load / track.rated) : 0;
      track.heat += (demand - track.heat) * (1 - Math.exp(-dt / (demand > track.heat ? rise : fall)));
      if (track.heat < 1e-4) track.heat = 0;
      const fade = unit.kind === 'Ship' ? cooling : thermal[unit.kind].fall;
      track.warmth = lit && unit.load > 0.001 ? 1 : track.warmth * Math.exp(-dt / fade);
      if (track.warmth < cold / 4) track.warmth = 0;
    }
    if (time - this.looked >= lookEvery || !dt) {
      this.look(units, Number.isFinite(this.looked) ? time - this.looked : 0);
      this.looked = time;
    }
    for (const unit of units) this.write(unit, this.book.get(unit.id)!);
    if (this.book.size > units.length) {
      const live = new Set(units.map((u) => u.id));
      for (const id of this.book.keys()) if (!live.has(id)) this.book.delete(id);
      for (const id of this.theirs.keys()) if (!live.has(id)) this.theirs.delete(id);
    }
  }

  private open(unit: Emitter, rated: number): ContactTrack {
    const { time } = this;
    return {
      heat: 0,
      warmth: 0,
      source: unit.friendly ? 'Link' : this.hidden ? 'Unseen' : 'Radar',
      error: 0,
      held: 0,
      sweep: 0,
      offset: [0, 0, 0],
      fix: { position: [...unit.position], velocity: [...unit.velocity], time, deltaV: unit.deltaV },
      seen: unit.friendly || !this.hidden,
      recent: [[...unit.position]],
      recentHeat: [0],
      recentTime: [time],
      wake: [[...unit.position]],
      wakeHeat: [0],
      wakeTime: [time],
      log: [],
      rated,
    };
  }

  // Launch and resume can happen while the clock is stopped.
  refreshLinks(units: Emitter[]) {
    const watching = units.filter(u => !isRound(u.kind) && (u.hp ?? 1) > 0);
    const ours = this.linked(watching, true);
    this.linkedEyes.clear();
    for (const eye of ours) this.linkedEyes.add(eye.id);
    return { watching, ours };
  }

  // Every contact against every observer of the other side.
  private look(units: Emitter[], dt: number) {
    const { watching, ours } = this.refreshLinks(units);
    const eyes = { ours, theirs: this.linked(watching, false) };
    for (const unit of units) {
      const track = this.book.get(unit.id)!;
      const friendly = unit.friendly ? eyes.theirs : eyes.ours;
      if (unit.friendly) {
        track.source = 'Link';
        let held = this.theirs.get(unit.id);
        if (!held) this.theirs.set(unit.id, (held = { ...this.open(unit, track.rated), source: 'Unseen', seen: false }));
        this.hold(held, unit, track.warmth, friendly, dt);
      } else if (this.hidden) this.hold(track, unit, track.warmth, friendly, dt);
      else {
        track.source = 'Radar';
        track.fix = { position: [...unit.position], velocity: [...unit.velocity], time: this.time, deltaV: unit.deltaV };
      }
    }
  }

  // Who can pass on what they see. A world with stations on the ground has
  // its own relays. Elsewhere a ship behind the world is on her own until
  // some other ship of the side can see both her and the flagship.
  private linked<U extends Emitter>(watching: U[], friendly: boolean) {
    const side = watching.filter((u) => u.friendly === friendly);
    const { sight } = this;
    const lead = side.find((u) => u.kind === 'Ship');
    if (!lead || !sight) return side;
    const relay = this.ground.some((site) => site.friendly === friendly);
    if (relay && !side.some((u) => u.kind === 'Scout' || u.kind === 'Sensor')) return side;
    const heard = relay ? side.filter((u) => u.kind !== 'Scout' && u.kind !== 'Sensor') : [lead];
    let rest = side.filter((u) => !heard.includes(u));
    for (let i = 0; i < heard.length && rest.length; i++) {
      if (heard[i].kind !== 'Ship') continue;
      const deaf: U[] = [];
      for (const u of rest) (sight.masked(heard[i].position, u.position) ? deaf : heard).push(u);
      rest = deaf;
    }
    return heard;
  }

  // One contact as one side has it.
  private hold(track: Held, unit: Emitter, warmth: number, eyes: Emitter[], dt: number) {
    const lines: { line: Vec3; range: number; swing: number }[] = [];
    let source: TrackSource = 'Unseen';
    let near = Infinity;
    let by: Held['by'];
    const sites: string[] = [];
    const take = (found: TrackSource, range: number, who: number | string) => {
      if (rank[found] < rank[source] || (rank[found] === rank[source] && range >= near)) return;
      source = found;
      near = range;
      by = who;
    };
    const plume = shows(unit, warmth);
    const signals = unit.kind === 'Ship' || unit.kind === 'Scout' || unit.kind === 'Sensor' ? heard(unit.posture) : 0;
    for (const eye of eyes) {
      const line = difference(unit.position, eye.position);
      const range = Math.hypot(...line);
      const coverage = this.coverage(eye, unit.length);
      const radar = 1000 * coverage.radar;
      const passive = plume * coverage.passive;
      if (range > Math.max(radar, passive, signals)) continue;
      if (this.sight?.masked(eye.position, unit.position)) continue;
      const glare = this.sight?.light?.(eye.position, unit.position) ?? 1;
      const found = range <= radar ? 'Radar' : range <= signals ? 'Signals' : range <= passive * glare ? 'Heat' : undefined;
      if (!found) continue;
      take(found, range, eye.id);
      const drift = difference(unit.velocity, eye.velocity);
      const along = dot(drift, line) / Math.max(1, range);
      const across = Math.sqrt(Math.max(0, dot(drift, drift) - along * along));
      lines.push({ line: scale(line, 1 / Math.max(1, range)), range, swing: across / Math.max(1, range) });
    }
    for (const site of this.ground) {
      if (site.friendly === unit.friendly) continue;
      const line = difference(unit.position, site.position);
      const range = Math.hypot(...line);
      // Its dish finds a small hull less far, by the same rule as a ship's.
      if (range > 1000 * GROUND_RADAR * Math.min(1, radarReach(unit.length) / radarReach(700))) continue;
      if (dot(line, site.up) / range < Math.sin((GROUND_ELEVATION * Math.PI) / 180)) continue;
      take('Radar', range, site.id);
      sites.push(site.id);
      lines.push({ line: scale(line, 1 / range), range, swing: 0 });
    }
    track.sites = sites;
    if (!lines.length) {
      if (track.source !== 'Lost' && track.source !== 'Unseen') {
        // The last look is where the coast starts from.
        track.fix = {
          position: sum(unit.position, track.offset),
          velocity: sum(unit.velocity, scale(track.offset, 1 / Math.max(90, track.held))),
          time: this.time,
          deltaV: unit.deltaV,
        };
        track.source = 'Lost';
        track.sweep = 0;
        track.held = 0;
      }
      return;
    }
    // Two directions from two ships cross at the contact. One ship has to
    // wait for the direction to change, and a burn spoils what she has.
    let crossing = 0;
    for (let i = 1; i < lines.length; i++)
      for (let j = 0; j < i; j++) crossing = Math.max(crossing, Math.hypot(...cross(lines[i].line, lines[j].line)));
    const swing = Math.max(...lines.map((l) => l.swing));
    const radar = (source as TrackSource) === 'Radar';
    if (unit.load > 0.01) track.sweep *= Math.exp(-dt / 240);
    else track.sweep = Math.min(0.5, track.sweep + 0.25 * swing * dt);
    const across = near * BEARING_ERROR;
    const measured = radar
      ? 1000 * RADAR_ERROR + across
      : Math.min(0.4 * near, across / Math.max(1e-9, Math.hypot(crossing, track.sweep)));
    const fresh = !track.seen || track.source === 'Unseen';
    const known = track.source === 'Lost' ? this.strayed(track, unit) : track.error;
    // A track gets worse no faster than the contact can stray from it.
    const slip = dt * (25 + 0.5 * unit.load * gravity * Math.min(120, dt + 10));
    track.error = fresh ? measured : Math.min(Math.max(measured, across), known + slip);
    track.held += dt;
    track.source = source;
    track.by = by;
    track.seen = true;
    // The plot is out mostly along the line of sight.
    const { line } = lines.reduce((a, b) => (b.range < a.range ? b : a));
    const side = unit.friendly ? 7 : 0;
    const wide = Math.min(track.error, across);
    track.offset = [0, 1, 2].map(
      (k) => line[k] * track.error * spread(unit.id, side) * 0.7 + wide * 0.6 * spread(unit.id, side + 1 + k),
    ) as Vec3;
    const settle = Math.max(90, track.held);
    track.fix = {
      position: sum(unit.position, track.offset),
      velocity: sum(unit.velocity, scale(track.offset, 1 / settle)),
      time: this.time,
      deltaV: unit.deltaV,
    };
  }
  private strayed(track: Held, unit: Emitter) {
    const age = this.time - track.fix.time;
    return track.error + driveReach(age, Math.max(0.5, unit.load), track.fix.deltaV);
  }

  private write(unit: Emitter, track: ContactTrack) {
    const { time } = this;
    const push = <T>(list: T[], value: T, most: number) => {
      list.push(value);
      if (list.length > most) list.shift();
    };
    if (time - track.recentTime.at(-1)! >= recentEvery) {
      push(track.recent, [...unit.position], recentSamples);
      push(track.recentHeat, track.heat, recentSamples);
      push(track.recentTime, time, recentSamples);
    }
    if (time - track.wakeTime.at(-1)! >= wakeEvery) {
      push(track.wake, [...unit.position], wakeSamples);
      push(track.wakeHeat, track.heat, wakeSamples);
      push(track.wakeTime, time, wakeSamples);
    }
    // The log is what the plot had, so it stops while a contact is lost.
    if (unit.kind === 'Slug' || track.source === 'Lost' || track.source === 'Unseen') return;
    if (this.sight?.place && time - (track.log.at(-1)?.time ?? -Infinity) >= logEvery) {
      const { host, at } = this.sight.place(unit.friendly ? unit.position : track.fix.position);
      push(track.log, { host, at, time, heat: track.warmth }, logSamples);
    }
  }

  /** The path up to now, oldest first: minutes, then seconds, then ticks. */
  history(unit: { id: number }, fine = false) {
    const track = this.book.get(unit.id);
    if (!track) return { points: [], heats: [] };
    const until = track.source === 'Lost' ? track.fix.time : Infinity;
    const points: Vec3[] = [],
      heats: number[] = [];
    const add = (list: Vec3[], heat: number[], times: number[], before: number) =>
      list.forEach((p, i) => {
        if (times[i] < before && times[i] <= until) {
          points.push(p);
          heats.push(heat[i]);
        }
      });
    if (!fine) add(track.wake, track.wakeHeat, track.wakeTime, track.recentTime[0]);
    add(track.recent, track.recentHeat, track.recentTime, Infinity);
    return { points, heats };
  }

  /** Metres the other side's ship can be out from where the plot has her. */
  private blur(track: Held, rated: number, length: number) {
    if (track.source !== 'Lost') return track.error;
    return length + track.error + driveReach(this.time - track.fix.time, rated, track.fix.deltaV);
  }

  // Where our plot puts the contact. A lost one coasts on from her last fix,
  // inside a sphere that grows with everything her drive could have done.
  estimate(unit: Emitter) {
    const track = this.book.get(unit.id);
    if (!track || unit.friendly || track.source === 'Radar' || !this.hidden) {
      const spread = track && !unit.friendly && this.hidden ? track.error : 0;
      return { position: unit.position, velocity: unit.velocity, age: 0, spread, lost: false };
    }
    if (track.source !== 'Lost')
      return {
        position: sum(unit.position, track.offset),
        velocity: track.fix.velocity,
        age: 0,
        spread: track.error,
        lost: false,
      };
    return {
      position: track.fix.position,
      velocity: track.fix.velocity,
      age: this.time - track.fix.time,
      spread: this.blur(track, track.rated, unit.length),
      lost: true,
    };
  }
  /** Where the raiders think one of ours is. */
  theirEstimate(unit: Emitter, rated: number) {
    const track = this.theirs.get(unit.id);
    if (!track || track.source === 'Unseen') return;
    const lost = track.source === 'Lost';
    return {
      position: lost ? track.fix.position : sum(unit.position, track.offset),
      velocity: track.fix.velocity,
      age: lost ? this.time - track.fix.time : 0,
      spread: this.blur(track, rated, unit.length),
      lost,
    };
  }

  /** How firmly a contact is held, in the three words of the plot. */
  stage(unit: Emitter, range: number): 'Bearing' | 'Track' | 'Solution' | undefined {
    const track = this.book.get(unit.id);
    if (!track || track.source === 'Unseen' || track.source === 'Lost') return;
    if (!this.hidden || track.error <= 1000 * solutionError.rail) return 'Solution';
    return track.error > 0.15 * range ? 'Bearing' : 'Track';
  }

  /** Whether the track one side holds is good enough to shoot on. */
  solves(target: Emitter, shot: Shot) {
    if (!this.hidden) return true;
    const track = target.friendly ? this.theirs.get(target.id) : this.book.get(target.id);
    if (!track || track.source === 'Unseen' || track.source === 'Lost') return false;
    return track.error <= 1000 * solutionError[shot];
  }

  /** Where a round should steer: the fleet's track, or its own seeker's. */
  aim(target: Emitter, range: number): (Motion & { live: boolean }) | undefined {
    const seeker = 1000 * SEEKER_RANGE;
    const track = target.friendly ? this.theirs.get(target.id) : this.book.get(target.id);
    if (!this.hidden || !track) return { position: target.position, velocity: target.velocity, live: true };
    // Its own seeker sees better the closer it gets.
    if (range < seeker) {
      const blur = (0.02 * range) / seeker;
      return { position: sum(target.position, scale(track.offset, blur)), velocity: target.velocity, live: true };
    }
    if (track.source === 'Unseen') return;
    if (track.source === 'Lost') return { ...track.fix, live: false };
    return { position: sum(target.position, track.offset), velocity: track.fix.velocity, live: true };
  }
}

const difference = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const sum = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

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
