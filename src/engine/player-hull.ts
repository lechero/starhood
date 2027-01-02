import type { Object3D, PerspectiveCamera, Texture, Vector3 } from 'three';
import type { makeAurora } from './aurora';
import type { StationPier } from './orbital-station';
import type { DeckStatus, Port } from './ship-ports';
import type { ColliderLoop } from './uncharted/collider-loop';
import type { EarthRing } from './uncharted/earth-ring';
import type { RealSky } from './real-sky';

/**
 * How a main drive looks as it burns, for a hull that does not burn as Aurora
 * does. The colours are light added to what is behind, red, green and blue.
 */
export interface DriveLook {
  /** How far off the keel each plume starts, in the units of her bells: a hull scales it with the rest of her. */
  at: readonly number[];
  /** The cloud round the plume, and its heart. */
  sheath: readonly [number, number, number];
  core: readonly [number, number, number];
  /** Half the width at the bell, and how much wider it grows for each unit of its length. Aurora's are 6 and 0.14. */
  mouth: number;
  flare: number;
  /** Its length, as a share of what Aurora's would be. */
  reach: number;
  /** The glow in the bell: its colour, and its size beside Aurora's. */
  lamp: number;
  size: number;
}

/** A small boat in the same foreground and metre scale as the player hull. */
export interface TenderFrame {
  status: DeckStatus;
  game: unknown;
  focus: boolean;
  cradle?: number;
  ship: Object3D;
  station?: Object3D;
  company?: Object3D;
  camera: PerspectiveCamera;
  origin: Vector3;
  input: { azimuth: number; polar: number };
  width: number;
  height: number;
  focal: number;
  dt: number;
}

export interface Tender {
  root: Object3D;
  update: (frame: TenderFrame) => void;
  zoom: (factor: number) => boolean;
  dispose: () => void;
}

// What the main view asks of the ship it flies. Aurora answers it herself.
// Another hull answers the same questions, in the same 236-unit keel frame,
// and says how long she really is so the world is drawn to her scale.
type Aurora = ReturnType<typeof makeAurora>;
export interface PlayerHull {
  ship: Aurora['ship'];
  /** The mesh whose material carries the lamps of her power grid. */
  hull: Pick<Aurora['hull'], 'material'>;
  engines: Aurora['engines'];
  craft: Pick<Aurora['craft'], 'root' | 'tracked' | 'update'>;
  drill: { battery: Object3D; update: Aurora['drill']['update'] };
  shields: { root: Object3D; update: Aurora['shields']['update'] };
  damage: Pick<Aurora['damage'], 'hide' | 'update'>;
  chart: (...at: Parameters<Aurora['chart']>) => Object3D;
  dress: Aurora['dress'];
  /**
   * Only for a hull whose bells go dark when she is not burning. The view
   * tells her the drive every frame, from 0 to 1, and she answers how bright
   * her drive lamps are, from 0 to 1. A hull without it, as Aurora is, keeps
   * her lamps idling lit.
   */
  bells?: (drive: number) => number;
  /** Only for a hull that can change her engine: how the one she has now burns. Nothing: as Aurora does. */
  burns?: () => DriveLook | undefined;
  dispose: () => void;
}
export interface PlayerHullSpec {
  /** Her length in metres. The frame is 236 units from stern to bow. */
  metres: number;
  /** Half her beam at the docking arm, in metres. */
  halfBeam: number;
  make: (dot: Texture) => PlayerHull;
  /** The shapes she and her berths are made of, one at a time, for a page that builds them before it needs them.
   * Moored, the ships beside her come in their own paint. */
  parts?: (moored?: Port) => Generator<void>;
  tender?: (dot: Texture) => Tender;
  pier?: StationPier;
  /** The great station round the Earth, for a page that has one. */
  ring?: () => EarthRing;
  /** The ring of the collider, through its eight halls. */
  loop?: () => ColliderLoop;
  /** The sky over her, for a page that has the real one. */
  sky?: (pixelRatio: number) => RealSky;
}
