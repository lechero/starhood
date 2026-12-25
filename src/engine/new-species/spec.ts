import type { MountRow } from '../../lib/fitting/hardpoints';

// What a hull tells about herself, beside her mesh. It is plain data, so the
// save and the fitting rules can read it without three.js.
/** Where a camera looks and from where. The azimuth of a close view runs from the
 * bow toward port, and polar from straight above. */
export type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
/** The same place for `shipOrbit`, which counts from the starboard beam. */
export const orbitOf = ([x, y, z, azimuth, polar, distance]: Pose): Pose => [
  x,
  y,
  z,
  azimuth + Math.PI / 2,
  polar,
  distance,
];
export type HullSpec = {
  /** The color of her name and her mark on a list. */
  color: number;
  /** The color of her drives. */
  plume: number;
  /** The x of the nozzle lips. Drives are y, z and halo size in hull units,
   * mirrored unless y is 0. A fourth figure moves one along the keel. */
  lips: number;
  drives: number[][];
  /** Half beam, crown and keel in thousandths of the length, every 100 from the bow. */
  outline: [half: number, crown: number, keel: number][];
  /** Two or three close views, each with a short label. */
  views: { label: string; pose: Pose }[];
  /** Her mesh has a second shape, asleep, as its one morph target. */
  sleeps?: true;
  /** She was grown, or cast in one piece: no plates and no seams. */
  seamless?: true;
  /** Her mounts and what sits on them as built. */
  mounts: MountRow[];
};
