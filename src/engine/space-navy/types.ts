import type { BufferGeometry } from 'three';
import type { Ctx } from '../classes/kit';

/** Where a gangway or an arm of the harbor takes hold of her, in the frame of the hull: 240 units long. */
export type Collar = {
  s: number;
  y: number;
  z: number;
  /** The way out of her: to port, to starboard, up or down. */
  out: 'port' | 'starboard' | 'up' | 'down';
};

/**
 * What the file of a hull gives. Every hull is 240 units long: stations run from
 * 0 at the stern to 240 at the bow, +Y is port and +Z is up. `c.fine` is for the
 * model that is looked at up close, and without it she is a ship in the harbor.
 */
export type SpaceHull = {
  build(c: Ctx, number: string): void;
  /** At least one on each side that a ship can be moored by. A fighter has none. */
  collars: Collar[];
  /** In flight from a kilometer or more, in metres, with her flames and lamps: for the small craft only. */
  far?(): BufferGeometry;
};
