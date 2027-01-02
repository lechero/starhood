import type { Arm } from '~/lib/flight/ship-docking';
import type { Course, Order } from '~/lib/flight/navigation';
import type { JSX } from '@solidjs/web';
import type { ShipSession } from '~/engine/ship-session';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { RailStop } from '~/engine/admiral-zoom';
import type { Beyond } from '~/engine/beyond';
import type { Capital } from '~/engine/capital-table';
import type { SidePath } from '~/engine/course-ink';
import type { AdmiralSheet } from './AdmiralDock';
import type { DistanceUnit } from '~/lib/astro/admiral-distance';
import type { DestinationsProps } from './Destinations';
import type { ViewTools } from './view-tools';

type DeckStatus = ReturnType<ShipSession['snapshot']>;

export interface CourseMark {
  world: string;
  stop?: string;
  name?: string;
}

export interface HelmApproachProps {
  deck: DeckFrame;
  order: Order;
  execute(course: Course): string | undefined;
  close(): void;
}

/** The list of places to fly to, for a ship with a list of her own. */
export type CoursePickerProps = DestinationsProps & { deck: DeckFrame };

/** A frame can supply its own review of a plotted transfer. Flight commands stay on the deck. */
export interface CourseReviewProps {
  deck: DeckFrame;
  origin?: string;
  target?: string;
  station: string;
  travel: string;
  wait?: string;
  arrival: string;
  deltaV: string;
  reserve: string;
  choose(): void;
  preview(): void;
  execute(): void;
  cancel?: () => void;
  recovering: boolean;
}

// What the deck hands the dock and boards of another ship than Aurora. The
// deck flies her and draws her. The frame is her own game on top of it.
/** The camera of a place that a frame draws itself. */
export interface VisitCamera {
  /** Its stops on the zoom rail, from close by to far out. */
  stops(): readonly RailStop[];
  /** How far it sees now, and the nearest and the farthest it can. Beyond those the chart takes over. */
  km(): number;
  reach(): readonly [near: number, far: number];
  seek(km: number): void;
  step(direction: 'in' | 'out'): void;
  above(): boolean;
  lie(above: boolean): void;
  /** It turns by itself. */
  drifting(): boolean;
  drift(on: boolean): void;
  /** Show the course in hand, where there is one. */
  course?: () => void;
  leave(): void;
}

export interface DeckFrame {
  /** The helm, for a frame that draws its own dock: whether she can be taken in hand now, whether the helm is up, and taking it. */
  helm: { ready(): boolean; shown(): boolean; inHand(): boolean; take(): void };
  /** The fan of stations over the ship's key. The deck keeps it, so it closes when a tray or a sheet opens. */
  fan: { open(): boolean; toggle(): void };
  /** The View key opens the captain's own menu on the chart, or her view settings where there is no chart. */
  camera: { open(): boolean; toggle(): void };
  /** How the chart is looked at, for the settings of the frame. */
  view: {
    tools(): ViewTools;
    units(): DistanceUnit;
    measure(unit: DistanceUnit): void;
    /** The place on the zoom rail that the chart shows now. */
    place(): string | undefined;
    show(place: string): void;
    /** From straight above, or tilted. */
    lie(above: boolean): void;
  };
  /** Where the course in hand leads, for the course key: its name and its mark. Nothing with no course. */
  mark: () => CourseMark | undefined;
  status: () => DeckStatus;
  orbitView: () => boolean;
  /** Borrow the flight chart. With `live` the flight goes on under it, otherwise its clock is held. */
  watchAction: (draw?: (time: number) => import('~/engine/ship-local').OrbitalAction, live?: boolean) => void;
  /** Look at our own ship from close by, and go back to the view it was before. */
  closeUp: (on: boolean) => void;
  /** The view with nothing round it. */
  full: { on(): boolean; toggle(): void };
  /** Draw another place with the deck's own renderer, for as long as it is given. The ship and her instruments wait.
   * With a camera of its own the zoom rail and the View menu stay, and answer for that camera. */
  visit: (frame?: InteriorFrame, camera?: VisitCamera) => void;
  /** Ask for a frame: something the visit draws has changed. */
  wake: () => void;
  pickTrack: (key: string) => void;
  fitBand: (km: number) => void;
  /** Put stops on the zoom rail that open a view of the game's own, or take them off again. */
  railStops: (stops?: readonly RailStop[]) => void;
  /** Draw on past the last planet of the solar chart, as far as there is something to see. */
  beyond: (scene?: Beyond) => void;
  /** Take the chart to a range, from its middle to its edge. */
  lookOut: (km: number) => void;
  session: () => ShipSession;
  berthing: { hold(): string | undefined; move(arm: Arm): void };
  /** What her game keeps, as of the deck's last reading. */
  played: () => unknown;
  /** Change what her game keeps. The deck saves it and reads the flight again. */
  play: (move: (state: unknown) => unknown) => void;
  /** Take so many kilograms of fuel aboard at a berth. Says what came aboard. */
  bunker: (kg: number) => number;
  /** Why she cannot fly the course in hand, or cast off at all. */
  hold: () => string | undefined;
  /** What the game says of the course in hand, though it may be flown. */
  warning: () => string | undefined;
  /** Stop or start the voyage clock. */
  pause: (on: boolean) => void;
  toggleOrbit: () => void;
  /** Let this many seconds go by at once. Only while she lies at a berth. */
  wait: (seconds: number) => void;
  /** Bounded time at a berth, shared by local work, shuttles and the ship. `filmed`: the view stays on her, and not on the orbit. */
  watchBerth: (view?: { until: number; speed: number; watching: boolean; focus?: number; finishSkip?: () => void; filmed?: boolean }) => void;
  /** Local flights use the same holds and drive as a chart order. */
  flyTo(to: string): string | undefined;
  inspectShip(ship: Capital): void;
  hardDock(to: string): string | undefined;
  undock(to: string): void;
  /** The deck's own sheet that is open: the course, or the view. */
  sheet: () => AdmiralSheet | undefined;
  change: (sheet?: AdmiralSheet) => void;
  /** Say who answers when the deck is asked for a board that is Aurora's.
   * `toggle` is a key or a button: asked twice, it closes. Otherwise it opens. */
  boards: (answer: (asked: AdmiralSheet, toggle: boolean) => void) => void;
  /** Say who answers when a mark her game put on the orbital chart is picked, by the id the game gave it. */
  marks: (answer: (id: string) => void) => void;
  /** Plot a world and optionally a specific local berth or fleet rendezvous. */
  course: (to: string, stop?: string, drive?: number) => void;
  /** Hold the clock without changing orders. Insets leave the deck canvas visible. */
  previewRoute(canvas: HTMLCanvasElement, course?: Course, layout?: 'full' | 'inset'): () => void;
  /** Show a candidate on the existing chart without replacing the order. */
  inspectWindow(plotted: Course, candidate: Course): () => void;
  inspectMoment(plotted: Course, elapsed: number): () => void;
  /** Draw other flights to the same place on the chart. */
  showPaths(paths: readonly SidePath[]): void;
  /** Open the list of places to fly to. Under way it is the course she is on. */
  destinations(): void;
  /** Whether that list is up. */
  picking(): boolean;
  /** Fly whatever is plotted at another setting. */
  redrive(drive: number): void;
  /** Fit the transfer on the chart, while there is one to fit. */
  transit: () => (() => void) | undefined;
  /** Follow the destination on the live chart without moving the clock. */
  watchArrival(): void;
  /** Draw the chart again. With the clock stopped it does not see that a card opened or closed over it. */
  redraw(): void;
  /** Come in close on her own hull, from any chart. */
  watchShip(): void;
  /** Films her for a few seconds from a place on her own hull. With nothing, the shot that plays lets go. */
  film(shot?: import('~/engine/ship-shot').Shot): void;
  onRoute: () => boolean;
  /** Our own ship fills the view. */
  onShip: () => boolean;
  preview: () => boolean;
  /** The phase shown beside the ship, including preview seeks and individual burns. */
  phaseLabel: () => string;
  /** The strip that reads the leg she is flying. */
  leg: () => JSX.Element;
  tell: (text: string) => void;
  /** Begin again. The frame asks first. */
  reset: () => void;
}
