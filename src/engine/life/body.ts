import type { Box } from './bake';
import type { Clay, V3 } from './clay';

// What a sculpted people is made of. Meters, Y up, floor at 0, facing +Z, and
// +X is its own left.

export type Rgb = [r: number, g: number, b: number];
/** What the surface of a layer is, which decides how it takes light. */
export type Surface = 'skin' | 'scales' | 'hide' | 'chitin' | 'fur' | 'feathers' | 'cloth' | 'metal' | 'horn' | 'glass';

export type Layer = {
  name: string;
  surface: Surface;
  /** Size of a cell of the net in meters. 0.006 to 0.008 for a body. */
  cell: number;
  /** Boxes with smaller cells, for a face or a hand. */
  fine?: Box[];
  /** Layers that lie over this one. What they cover is not drawn. */
  under?: string[];
  /** Too thin or too small to throw shade on the rest. */
  thin?: true;
  /** Width of one scale, one fold or one plate in meters. */
  grain?: number;
  /** Longest hair or feather in meters. */
  coat?: number;
  /** How flat the coat lies, from 0, on end, to 1. */
  lie?: number;
  /** How far the tips hang down, as a share of the length. For long hair. */
  sag?: number;
  /** From 0, dull, to 1. */
  gloss?: number;
  /** Adds the lumps of this layer. `under` holds the layers before it. */
  sculpt(clay: Clay, under: readonly Clay[]): void;
  /**
   * Crisp lines and marks, as GLSL that may change `vec3 c`, the color in
   * linear light, `float shine`, from -1 to 1, and `float raised`, in meters.
   * It reads `vec3 p`, the place on the resting body in meters, and may use
   * `line(distance, width)`, `soft(vec3)` and `cells(vec3)`.
   */
  trim?: string;
  /** The last word on the color of one place, in linear light, and on its shine from -1 to 1. */
  tint?(p: V3, n: V3, color: Rgb, coat: number): { color: Rgb; shine?: number; coat?: number };
};

export type Eye = {
  at: V3;
  r: number;
  /** Which way it looks at rest. */
  look: V3;
  joint: string;
  iris: number;
  white: number;
  pupil: 'round' | 'slit' | 'bar' | 'none' | 'facets';
  /** Size of the iris against the eye, 0 to 1. */
  size: number;
  /** Color of the lids. Without it the eye never closes. */
  lid?: number;
  /** How far the lids stay open, 0 to 1, above and below. */
  open?: readonly [above: number, below: number];
};

/** A small movement that never ends. `turn` is in radians about x, y and z. */
export type Idle = {
  joint: string;
  turn?: V3;
  move?: V3;
  /** Swelling along x, y and z, as in breathing. */
  swell?: V3;
  /** Seconds for one round, and where in the round it starts, 0 to 1. */
  every: number;
  from?: number;
  /** A twitch: still for most of the round, then quick. */
  sudden?: true;
};

export type BodyView = {
  label: string;
  /** What the camera looks at, its azimuth from the front toward the figure's left, its polar angle and its distance. */
  pose: readonly [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
};

export type Body = {
  /** From the floor to the crown. It must match the page. */
  height: number;
  box: { lo: V3; hi: V3 };
  joints: Record<string, { at: V3; parent?: string }>;
  layers: Layer[];
  eyes: Eye[];
  /** How it holds itself: joints turned from the sculpted pose, in radians about x, y and z. */
  stance?: Record<string, V3>;
  idle: Idle[];
  /** Two or three close looks. */
  views: BodyView[];
};
