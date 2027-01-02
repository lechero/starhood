import type { Vec3 } from '../../lib/astro/kepler';
import type { DistanceUnit } from '../../lib/astro/admiral-distance';
import type { Mark } from '../battle-art';
import type { TrackSource } from '../battle-tracks';
import type { SquadronStatus } from '../admiral-deck';
import type { Priority } from '../fighter-command';
import type { BattleKind } from '../vessel-battle';
import type { PlotFrame, PlotView } from './view';

// What combat air control sees and what its plot is made of. Every part of
// the view reads the picture below and none of them reads the battle itself,
// so nobody can show what our sensors do not have.

/** One thing on the plot, where our sensors put it. Metres and m/s are against the carrier. */
export interface AirTrack {
  id: number;
  name: string;
  /** Her outline, or 'unknown' until she is held well enough to be told. */
  model: Mark;
  kind: BattleKind;
  friendly: boolean;
  at: Vec3;
  velocity: Vec3;
  /** The way she points, as a unit vector. */
  nose: Vec3;
  /** Metres to the carrier, and m/s at which she closes on it. */
  range: number;
  closing: number;
  /** Metres she can be away from `at`. */
  error: number;
  stage?: 'Bearing' | 'Track' | 'Solution';
  source: TrackSource;
  lost: boolean;
  /** A world stands between her and the carrier. */
  masked: boolean;
  /** Percent of her hull, once she is held well enough to be told. */
  hull?: number;
  /** Whom she is after: always known for ours and for rounds, never for their craft. */
  target?: number;
  /** The flight or the group she belongs to. */
  flight?: string;
  group?: string;
  /** Ours only. Δv left of a full tank from 0 to 1, and m/s left over once the way home is paid for. */
  fuel?: number;
  spare?: number;
  action?: string;
  returning?: boolean;
  /** On the catapult or the lift, and not to be steered. */
  held?: boolean;
  /** Where she has been, oldest first, at most this many points. */
  trail(most?: number): Vec3[];
}

/** Four of ours that launch, fight and come home together. */
export interface AirFlight {
  id: string;
  name: string;
  squadron?: number;
  members: AirTrack[];
  lead: AirTrack;
  /** The member with the least in the tank says when the flight goes home. */
  fuel: number;
  spare: number;
  status: 'Launching' | 'Free' | 'Ordered' | 'Returning';
  /** She has a place on the deck to come home to. Pickets have none. */
  berth: boolean;
  /** What she is doing, in the words of the bridge. */
  action: string;
  order?: { kind: 'Attack' | 'Patrol' | 'Defend' | 'Move'; target?: number };
}

/** Hostiles near one another and going the same way. A salvo of rounds is a group too. */
export interface AirGroup {
  id: string;
  /** As the controller calls it: "Lead group", or the class and number of a salvo. */
  name: string;
  kind: 'Craft' | 'Ships' | 'Ordnance';
  members: AirTrack[];
  at: Vec3;
  velocity: Vec3;
  /** Metres from `at` to the member farthest out. */
  spread: number;
  range: number;
  closing: number;
}

export interface AirPicture {
  /** Seconds on the clock of the battle. */
  time: number;
  fighting: boolean;
  result: string;
  /** The ship that carries the wing. She is the origin. */
  carrier: { id: number; name: string; model: Mark; length: number; hull: number; nose: Vec3 };
  tracks: AirTrack[];
  flights: AirFlight[];
  groups: AirGroup[];
  squadrons: SquadronStatus[];
  /** Metres at which her close weapons stop a round. */
  screen: number;
}

/** What the controller is about to order. Nothing flies before it is sent. */
export interface AirPlan {
  flight: string;
  ids: number[];
  kind: 'Attack' | 'Patrol' | 'Defend' | 'Move';
  target?: number;
  /** Whom a guard goes after first. */
  priority?: Priority;
  /** Where to, for a move, in metres from the carrier. */
  at?: Vec3;
  /** Seconds until she is there, and Δv it costs her, if the course could be worked out. */
  seconds?: number;
  cost?: number;
  /** Why it cannot be done. */
  blocked?: string;
}

/** A place on the plot that answers a tap. */
export interface PlotHit {
  x: number;
  y: number;
  radius: number;
  track?: number;
  flight?: string;
  /** Another layer's own handle, for its own tool. */
  handle?: string;
}
export type Box = { x: number; y: number; w: number; h: number };

/** One drawing of the plot. Layers paint in turn and share the last two lists. */
export interface PlotScene {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  air: AirPicture;
  view: PlotView;
  frame: PlotFrame;
  chosen?: AirFlight;
  marked?: AirTrack;
  plan?: AirPlan;
  /** Wall-clock seconds, for what pulses or turns. It stands still when `still` is set. */
  now: number;
  still: boolean;
  units?: DistanceUnit;
  hits: PlotHit[];
  /** Space that is taken. A label goes where nothing else is. */
  taken: Box[];
}
export interface PlotLayer {
  name: string;
  paint(scene: PlotScene): void;
}

// ── For the flight camera ─────────────────────────────────────────────────
// What a lens needs to know and a plot does not. It is asked for only while
// the camera is open.

/** One contact as a camera sees her, by the id of her track. */
export interface FilmBody {
  /** Metres from bow to stern. */
  length: number;
  /** How hard her drive burns, from 0 to 1, and the way it pushes. */
  push: number;
  way?: Vec3;
  /** Another number each time she fires her guns. */
  trigger: number;
  /** Another number each time she throws flares. Nobody counts them yet. */
  flares?: number;
  /** Who fired this round, if our sensors have her. */
  launcher?: number;
  /** The bay that a round came out of, by its id in the craft's plan. Nobody fills it in yet: the first bay opens. */
  bay?: string;
  /** How she sits and what her deck does with her, for a craft of ours that has a berth. */
  deck?: { stage: string; phase: number; yaw: number; pitch: number; bank: number; gear: number };
}
/** Something that struck in the last moment. */
export interface FilmHit {
  key: number;
  /** Who fired, if our sensors have her, and who was struck. */
  by?: number;
  to?: number;
  at: Vec3;
  weapon: 'Missile' | 'Torpedo' | 'Guns';
  kill: boolean;
  time: number;
}
/** Somebody on our plot who was just lost. */
export interface FilmWreck {
  id: number;
  name: string;
  model: Mark;
  kind: BattleKind;
  friendly: boolean;
  length: number;
  at: Vec3;
  velocity: Vec3;
  time: number;
}
/** What stands behind the fight, in the axes of the plot and in metres from the carrier. */
export interface FilmSky {
  /** The way to the Sun, and whether its light reaches the carrier. */
  sun: Vec3;
  lit: boolean;
  worlds: { id: string; at: Vec3; radius: number; fromSun: Vec3 }[];
  /** Turns the axes of the plot into those of the star chart: x, y, z, w. */
  axes: [number, number, number, number];
  /** The day, for the turn of a world. */
  jd: number;
}
export interface AirFilm {
  bodies: Map<number, FilmBody>;
  hits: FilmHit[];
  wrecks: FilmWreck[];
  /** How hard the carrier burns, from 0 to 1. */
  carrier: number;
  sky: FilmSky;
}
