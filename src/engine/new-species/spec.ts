import type { MountRow } from '../../lib/fitting/hardpoints';

// What a hull tells about herself, beside her mesh. It is plain data, so the
// save and the fitting rules can read it without three.js.
/** Where a camera looks and from where: x, y, z, azimuth, polar and distance. */
export type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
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
  /** Her mounts and what sits on them as built. */
  mounts: MountRow[];
};
