import { passiveRange, QUIET_RANGE, silentRange } from '../flight/ranges';
import { partById } from './components';
import type { Battle } from './battle';

// Heat that builds up. A ship with a stealth skin or a heat bank can fight
// cold for a while, because she keeps her heat inside. Every shot fills the
// store, her spare cooling empties it, and a warm ship is seen. Any other
// ship has no store, and nothing here touches her.
//
// One pure step: a state, the seconds that pass and the heat of the shots go
// in, and the next state comes out. The page and the test keep the clock.

export type HeatStore = {
  /** Points of heat she can keep. */
  room: number;
  /** Points a second that her spare cooling carries off. */
  out: number;
  metres: number;
  /** The share of her hull under a stealth skin, from 0 to 1. */
  cloak: number;
};
export type Heat = {
  heat: number;
  /** The radiators stand open: she cools fast and is seen far. */
  vent: boolean;
  /** Full. Her guns hold until there is room again. */
  waits: boolean;
};
export const cold: Heat = { heat: 0, vent: false, waits: false };

/** A hull lets go of her heat slowly: her spare cooling carries off its own figure once in this many seconds. */
export const COOLS_IN = 300;
/** Room for heat in the hull itself, in points for each metre of her length. */
export const HULL_ROOM = 0.5;
/** Up to this share a skin hides her, and past the second one it does nothing. */
export const COLD = 1 / 3,
  WARM = 2 / 3;
/** Full guns fire again below this share. */
const AGAIN = 0.8;
const VENT_COOLS = 4,
  VENT_SHOWS = 2;
/** What is left of her silent range under a whole and cold skin. */
const HIDDEN = 0.1;
/** No lock holds on to a hidden ship from farther than this, in km. */
export const LOCK_HIDDEN = 2000;
/** A hole in the hull tears the skin round it. */
const HOLE = 0.1;

/** Heat of one shot. A gun that fires faster than this many seconds shares it out. */
const SLOW = 10;
export function shotHeat(part: string): number {
  const gun = partById(part);
  if (!gun || (gun.effect.kind !== 'gun' && gun.effect.kind !== 'launcher')) return 0;
  return gun.heat * Math.min(1, gun.effect.cycle / SLOW);
}

/** The next state after some seconds, with the heat of what was fired in them. */
export function warm(store: HeatStore, now: Heat, seconds: number, shots = 0): Heat {
  const gone = store.out * seconds * (now.vent ? VENT_COOLS : 1);
  const heat = Math.min(store.room, Math.max(0, now.heat + shots - gone));
  const full = heat / store.room;
  return { ...now, heat, waits: full >= 1 || (now.waits && full > AGAIN) };
}

export type Disturbed = {
  /** Shields light up, a beam charges or a drive jumps: no skin hides that. */
  loud?: boolean;
  /** Holes in her hull. */
  holes?: number;
  /** She sweeps with an active scanner, and everybody hears it. */
  sweeps?: boolean;
};
/** How much of the skin still works, from 0 to 1. */
export function hiding(store: HeatStore, now: Heat, { loud, sweeps, holes = 0 }: Disturbed = {}): number {
  if (loud || sweeps || now.vent) return 0;
  const full = now.heat / store.room;
  const fades = Math.min(1, Math.max(0, (WARM - full) / (WARM - COLD)));
  return Math.max(0, store.cloak - HOLE * holes) * fades;
}
/** Seconds that a sweep is heard, and that what it found stays on the plot. */
export const SWEEP = 60;
/** A ship that sweeps shows from twice as far, with a skin or without. */
export const shownAt = (km: number, sweeps = false) => (sweeps ? 2 * km : km);
/** How far off she is seen, in km, with her drive cold. */
export function seenAt(store: HeatStore, now: Heat, disturbed?: Disturbed): number {
  const silent = silentRange(store.metres);
  const full = now.heat / store.room;
  const shows = silent * (1 - (1 - HIDDEN) * hiding(store, now, disturbed));
  // A long hull may show farther than that by her size alone.
  const most = Math.max(QUIET_RANGE, silent);
  const hot = shows + (most - silent) * Math.max(0, (full - WARM) / (1 - WARM));
  return shownAt(hot * (now.vent ? VENT_SHOWS : 1), disturbed?.sweeps);
}
/** How far off a burn of so many g is seen, in km. Covers over the plume shorten that, and no skin does. */
export const burnsAt = ({ plume = 1 }: Pick<Battle, 'plume'>, g: number) => passiveRange(g) * plume;
/** How far off a seeker can lock on to her. A set course needs no lock. */
export const locksAt = (store: HeatStore, now: Heat, disturbed?: Disturbed) =>
  hiding(store, now, disturbed) > 0.5 ? LOCK_HIDDEN : Infinity;

/** How a missile can be sent after her from this far: on a lock, on a set course by a crew that
 * at least sees her, or not at all. */
export const sentAt = (store: HeatStore, now: Heat, km: number, disturbed?: Disturbed) =>
  km <= locksAt(store, now, disturbed) ? 'lock' : km <= seenAt(store, now, disturbed) ? 'course' : undefined;

/** One of three words for the bar. Color alone would not reach everyone. */
export const heatWord = (store: HeatStore, now: Heat) =>
  now.heat < COLD * store.room ? 'cold' : now.heat < WARM * store.room ? 'warm' : 'hot';

/** Seconds that she can fire everything before she is no longer cold. */
export function coldFor({ guns, launchers, heat }: Pick<Battle, 'guns' | 'launchers' | 'heat'>): number {
  if (!heat) return 0;
  const into = [...guns, ...launchers].reduce((sum, g) => sum + (g.cycle ? shotHeat(g.part) / g.cycle : 0), 0);
  return into > heat.out ? (COLD * heat.room) / (into - heat.out) : Infinity;
}
