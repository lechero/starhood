import type { Vec3 } from '../../lib/astro/kepler';
import type { DistanceUnit } from '../../lib/astro/admiral-distance';
import type { Mark } from '../battle-art';
import type { TrackSource } from '../battle-tracks';
import type { Posture } from '../../lib/vessel/signature';
import type { SquadronStatus } from '../admiral-deck';
import type { Priority } from '../fighter-command';
import type { BattleKind } from '../vessel-battle';
import type { PlotMark, PlotMemory } from './layout';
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
  /** Seconds since a sensor last had her. */
  age: number;
  /** How hard she burns, from 0 to 1. Of a hostile it is the glow our sensors read. */
  burn: number;
  /** Seconds until a round reaches whom it is after. */
  due?: number;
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

/** Something that struck in the last second. One of the two in it is always ours. */
export interface AirHit {
  key: string;
  /** A warhead on a hull, a burst of cannon fire, or a round that was shot down. */
  how: 'Warhead' | 'Guns' | 'Stopped';
  at: Vec3;
  /** Who fired, if our sensors have her. */
  from?: Vec3;
  /** Ours fired. */
  friendly: boolean;
}
/** Somebody on our plot who was lost in the last few seconds. */
export interface AirKill {
  id: number;
  name: string;
  kind: BattleKind;
  friendly: boolean;
  at: Vec3;
  /** The clock of the battle when it happened. */
  time: number;
}

export interface AirPicture {
  /** Seconds on the clock of the battle. */
  time: number;
  fighting: boolean;
  result: string;
  /** The ship that carries the wing. She is the origin. */
  carrier: { id: number; name: string; model: Mark; length: number; hull: number; nose: Vec3; posture: Posture };
  tracks: AirTrack[];
  flights: AirFlight[];
  groups: AirGroup[];
  squadrons: SquadronStatus[];
  hits: AirHit[];
  kills: AirKill[];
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
  /** It answers only where nothing else does. */
  behind?: boolean;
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
  /** Seconds since the last drawing. None when this is the first. */
  seconds: number;
  /** This is the close-up, which has room for little more than the marks. */
  close: boolean;
  /** Height of the plane that stems stand on: the carrier's, or that of the
   * middle once the carrier's is out of sight. */
  plane: number;
  /** A finger points here and needs more room than a mouse. */
  coarse: boolean;
  units?: DistanceUnit;
  /** What the plot remembers from one drawing to the next, so that nothing on it jumps. */
  memory: PlotMemory;
  /** Who is drawn, those who would hide one another as one mark, and where. */
  marks: PlotMark[];
  /** The lasting name of each group on the picture, by its id. */
  known: Map<string, string>;
  /** Where the mark of a track stands. It can be pulled aside from her true place. */
  spots: Map<number, { x: number; y: number }>;
  /** The part that no panel lies on. Labels stay inside it. */
  free: Box;
  /** What lies on the plot: panels, buttons and the close-up. */
  covered: Box[];
  hits: PlotHit[];
  /** Space that is taken. A label goes where nothing else is. */
  taken: Box[];
}
export interface PlotLayer {
  name: string;
  paint(scene: PlotScene): void;
}
