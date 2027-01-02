import type { Course } from './navigation';
import type { DeckFigures } from './deck-figures';
import { DRIVE_SETTINGS } from './controls';
import { DRY_MASS, TANK_CAPACITY, type MassProfile } from './fuel';
import { petrels } from './ship-dispatch';
import { holdCapacity } from './ship-freight';
import { ORDERS_KEY } from '../vessel/fleet-book';

/** Where Aurora's flight is kept in this browser. */
export const SHIP_KEY = 'starhood:ship';

// One deck flies more than one ship. A profile says which ship a deck flies,
// where her flight is kept, who sails with her and which game rides on the
// flight. The three profiles below are Aurora's, filled from the constants
// her code has always used, so a deck that is given none of them, or one of
// them, plays exactly as it did before there were profiles.

/** The ship a deck flies, as the boards and the save know her. */
export interface PlayerShip {
  /** Her id in a save and in the 3D code. Aurora has none: a save without one is hers. */
  hull?: string;
  name: string;
  prefix: string;
  registry: string;
  class: string;
  lengthM: number;
  dryKg: number;
  tankKg: number;
  /** The drive settings her helm offers, in g. */
  drives: readonly number[];
  /** Cargo pods of 50 kg in her hold. */
  pods: number;
  /** Shuttles she carries. */
  shuttles: number;
}

/** A course the helm has solved, as a game judges it. */
export interface CourseAsk {
  from: string;
  to: string;
  /** From casting off to the berth, in seconds. */
  seconds: number;
  fuelKg: number;
  /** Time at the berth when the captain has scheduled a future departure. */
  wait?: number;
  /** The voyage second of the burn, whether she waits for it by choice or for her place in the orbit. */
  burn?: number;
  start?: number;
  drive?: number;
}

/**
 * A game that rides on a flight: it has its own slice of her save, it adds
 * to what she weighs, and it may refuse a course. The deck never looks into
 * the slice. It carries it and asks these questions.
 */
export interface DeckGame<State = unknown> {
  /** Open the game from what the save kept, or afresh from nothing. */
  open(saved: unknown): State;
  /** What she weighs with all she carries, for the planner. */
  mass(state: State): MassProfile;
  /** The drive settings her helm offers now, in g. */
  drives(state: State, passage?: boolean): readonly number[];
  instruments?(state: State, now: number): import('./orbit-sensors').Instruments;
  /** Seconds of flight a second while the game needs the captain's hand, in place of the rate the clock is set to. */
  pace?(state: State): number | undefined;
  /** The voyage second at which a clock left running at the berth since `from` stops by itself. */
  rest?(state: State, from: number): number | undefined;
  /** How Auto divides a crossing, in place of the deck's own half minute. */
  step?: import('./ship-playback').CourseStep;
  /** The card of the game that can lie over her on a crossing, as a selector. She keeps clear of it. */
  card?: string;
  /** Whether she stops before the turn of this crossing, until the captain gives the word. */
  turn?(state: State, course: Course): boolean;
  /** Fuel in the tank when a flight begins, in kg. */
  startFuel?: number;
  /** Why a course cannot be flown, or nothing. With no course: why she cannot cast off at all. */
  hold(state: State, course: CourseAsk): string | undefined;
  /** What the captain should hear before a course is flown, though it may be. */
  warn?(state: State, course: CourseAsk): string | undefined;
  /** What the list of destinations says of a world in this game: a line under its name, and whether something is to be delivered there. */
  place?(state: State, world: string): { note?: string; wanted?: boolean } | undefined;
  /** The worlds where the player holds a place of their own, and what the charts write under each. */
  flags?(state: State): Readonly<Record<string, string>> | undefined;
  /** The loose rock round a world that this game wants on the orbital chart, with what the player holds there. */
  field?(state: State, world: string): import('./chart-field').FieldPicture | undefined;
  /** The player's ships that fly between the worlds on their own, for the solar chart. */
  lanes?(state: State): readonly import('./chart-field').LaneShip[];
  /** The comets on the chart of the system, with the way each of them goes. */
  comets?(state: State): readonly import('./comets').ChartComet[];
  /** How many stages of the Ring round the Earth are closed, where the game builds it. */
  ring?(state: State): number;
  /** How many other ships lie docked at a station, by its key. The orbital chart writes the number on it. */
  docked?(state: State, station: string): number;
  /** What she is called now, when the game lets her be renamed. */
  name?(state: State): string;
  /** What the line under her name begins with, in place of her class. */
  line?(state: State): string;
  /** She lies at a berth from the start, before any crossing has ended at one. */
  berthed?(state: State): boolean;
  /** What her phase reads while she lies still, in place of 'Docked': not every place to lie is a dock. */
  berth?(state: State): string | undefined;
  /** Let the game see the clock and where she is. The same state back means nothing changed. */
  tick?(state: State, facts: GameFacts): State;
}

/** What a game is told of the flight each time the deck reads it. */
export interface GameFacts {
  /** Seconds on the voyage clock. */
  elapsed: number;
  /** The world she circles or is bound round. */
  world: string;
  phase: string;
  /** The station she lies at, by its key. */
  station?: string;
  /** A local fleet passage holds an orbit, without entering town. */
  withShip?: boolean;
  /** Executing transfer only. A draft or a rehearsal never changes passage. */
  transfer?: { origin: string; target: string; drive: number; start: number; arrival: number; course?: Course };
  /** While she waits for a burn she has committed to: the second it begins. */
  leaves?: number;
  fuel: number;
  /** How far she is from the Sun, in AU. */
  au: number;
  /** The Julian date on the voyage clock: where the worlds stand decides how long a crossing is. */
  jd?: number;
}

export interface DeckProfile {
  id: string;
  /** What the two switches of the deck mean: one main view, and Admiral's frame round it. */
  layout: { unified: boolean; admiral: boolean };
  saveKey: string;
  ordersKey: string;
  ship: PlayerShip;
  /** 'navy': Vigil and the fleets sail under her flag. 'none': she is on her own. */
  fleet: 'navy' | 'none';
  /** The story the deck tells, if any. */
  story: 'first-command' | null;
  /** Fuel at a berth is free, as it is for Aurora, or she pays for it. */
  freeFuel: boolean;
  /** What the name card calls who commands her. Aurora's decks have their own words. */
  rank?: string;
  /** A shared UTC readout and sun/moon position for decks with a day dial. */
  dayClock?: (unixSeconds: number) => { iso: string; label: string; turn: number; date?: string };
  /** How she writes durations, dates and fuel, where that is not the deck's own way. */
  figures?: DeckFigures;
  /** The words of the dialog that asks whether to begin again. Aurora's decks have their own. */
  reset?: { title: string; note: string; keep: string; go: string };
  /** The page the deck is on, where that is none of Aurora's three: an article opened from it leads back here. */
  page?: string;
  /** The worlds she can sail to, where that is more than the living Sol. */
  system?: import('../astro/types').StarSystem;
  game?: DeckGame;
}

const aurora: PlayerShip = {
  name: 'Aurora',
  prefix: 'UES',
  registry: 'CV-01',
  class: 'Explorer',
  lengthM: 1477,
  dryKg: DRY_MASS,
  tankKg: TANK_CAPACITY,
  drives: DRIVE_SETTINGS,
  pods: holdCapacity,
  shuttles: petrels.length,
};
const hers = {
  saveKey: SHIP_KEY,
  ordersKey: ORDERS_KEY,
  ship: aurora,
  fleet: 'navy',
  freeFuel: true,
} as const;

export const admiralProfile: DeckProfile = {
  ...hers,
  id: 'admiral',
  layout: { unified: true, admiral: true },
  story: 'first-command',
};
export const vesselProfile: DeckProfile = {
  ...hers,
  id: 'vessel',
  layout: { unified: true, admiral: false },
  story: null,
};
export const shipProfile: DeckProfile = {
  ...hers,
  id: 'ship',
  layout: { unified: false, admiral: false },
  story: null,
};

/** The profile a deck runs when it is given only its two switches. */
export const profileFor = (unified?: boolean, admiral?: boolean): DeckProfile =>
  admiral ? admiralProfile : unified ? vesselProfile : shipProfile;
