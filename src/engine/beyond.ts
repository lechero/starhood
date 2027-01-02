import type { Group, PerspectiveCamera, WebGLRenderer } from 'three';
import type { Vec3 } from '../lib/astro/kepler';

// What lies past the last planet of the solar chart. The chart keeps its
// camera, its wheel and its rail, and only hands over the drawing: first
// both are on screen, and then the far picture is alone. So there is no
// place on the way where a view could jump.

/** How the chart stands when it asks for the far picture. Everything in it is this frame's. */
export interface BeyondPose {
  renderer: WebGLRenderer;
  /** The camera of the chart. Only the sky hangs on it. */
  camera: PerspectiveCamera;
  /** The sky, for as long as the far picture is alone. */
  sky: Group;
  /** From the middle of the chart to its edge, in AU, and in pixels of the screen. */
  reach: number;
  radius: number;
  /** How the chart is turned, and how far it is tipped. */
  angle: number;
  polar: number;
  /** Where the ship is on the canvas, in pixels from its upper left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** From 0, where the chart is alone, to 1. */
  mix: number;
  jd: number;
  /** The ship, from the Sun and in AU. */
  ship: Vec3;
  /** How large the chart draws the Sun and each world, in pixels from the middle to the rim. */
  sun: number;
  worlds: ReadonlyMap<string, number>;
  /** Seconds since the last frame, and whether nothing may move by itself. */
  dt: number;
  still: boolean;
}
export interface Beyond {
  /** How far out there is something to see, in km. The rail ends there. */
  farKm: number;
  /** The scene is there and can be drawn. Until then the chart goes on alone. */
  ready(): boolean;
  /** Draw it over the chart, or alone. Says whether something in it still moves. */
  draw(pose: BeyondPose): boolean;
  /** The chart has it all to itself again. */
  rest(): void;
}

/** Where the far picture begins to come in, and where it is alone, in AU. */
export const BEYOND_FROM = 34;
export const BEYOND_ALONE = 82;
/** By this share of the way the ink of the chart is gone. Only then does the far picture write its own names. */
export const INK_GONE = 0.44;
export function beyondMix(au: number) {
  const x = Math.max(0, Math.min(1, Math.log(au / BEYOND_FROM) / Math.log(BEYOND_ALONE / BEYOND_FROM)));
  return x * x * (3 - 2 * x);
}
