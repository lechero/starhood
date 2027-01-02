import type { Vec3 } from '../../lib/astro/kepler';
import type { DistanceUnit } from '../../lib/astro/admiral-distance';
import type { Mark } from '../battle-art';
import type { TrackSource } from '../battle-tracks';
import type { SquadronStatus } from '../admiral-deck';
import type { Priority } from '../fighter-command';
import type { BattleKind } from '../vessel-battle';
import type { Intercept } from './intercept';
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
  /** Hit points that are left of her, from what is known of her class. */
  strength?: number;
  /** Whom she is after: always known for ours and for rounds, never for their craft. */
  target?: number;
  /** The flight or the group she belongs to. */
  flight?: string;
  group?: string;
  /** Ours only. Δv left of a full tank from 0 to 1, and m/s left over once the way home is paid for. */
  fuel?: number;
  spare?: number;
  /** Δv left, in m/s. */
  deltaV?: number;
  /** Seconds until she is off the catapult and answers an order. */
  wait?: number;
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
  /** Places in the flight. One that nobody fills was lost, or stayed empty at launch. */
  seats: number;
  lead: AirTrack;
  /** The member with the least in the tank says when the flight goes home. */
  fuel: number;
  spare: number;
  status: 'Launching' | 'Free' | 'Ordered' | 'Returning';
  /** She has a place on the deck to come home to. Pickets have none. */
  berth: boolean;
  /** What she is doing, in the words of the bridge. */
  action: string;
  order?: {
    kind: 'Attack' | 'Patrol' | 'Defend' | 'Move';
    target?: number;
    /** The hostiles of a group she was sent at, and those she shares them with. */
    among?: number[];
    priority?: Priority;
    /** The place she holds, in metres from the carrier. */
    at?: Vec3;
  };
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
  /** What the next flight of each squadron would go out with: seconds until she
   * answers an order, and Δv in the emptiest of her tanks. */
  next: { wait: number; deltaV: number }[];
  /** Metres at which her close weapons stop a round. */
  screen: number;
  /** m/s² by which whatever coasts at a place falls away from the carrier. */
  pull(at: Vec3): Vec3;
  /** Δv a fighter needs for the way home from a place, at a speed against the carrier. */
  home(at: Vec3, speed: number): number;
}

/** What the controller is about to order. Nothing flies before it is sent. */
export interface AirPlan {
  flight: string;
  ids: number[];
  kind: 'Attack' | 'Patrol' | 'Defend' | 'Move';
  target?: number;
  /** Every hostile of the group that the order is about. The flight shares them out. */
  among?: number[];
  /** Whom a guard goes after first. */
  priority?: Priority;
  /** Where to, for a move or a station, in metres from the carrier. */
  at?: Vec3;
  /** The same place from the ship that the station guards. */
  post?: Vec3;
  /** Seconds until she is there, and Δv it costs her, if the course could be worked out. */
  seconds?: number;
  cost?: number;
  /** Why it cannot be done. */
  blocked?: string;
  /** Why it is a bad idea all the same. */
  warning?: string;
  /** How an attack would go: the course, where they meet and what is left then. */
  intercept?: Intercept;
  /** m/s over the way home once she is there, and seconds a station can be held. */
  spare?: number;
  hold?: number;
  /** The same order for the other flights in hand. */
  also?: AirPlan[];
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
  /** Every flight in hand, when an order is for several at once. */
  hand?: readonly string[];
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
