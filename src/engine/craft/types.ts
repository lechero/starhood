import type { Vec3 } from '../../lib/astro/kepler';
import type { Coat } from '../finish/finish';
import type { Profile } from '../fleet-arsenal';

// What the rest of the game needs to know about a small craft, without any 3D
// code. One file in plans/ holds one craft, and every shared table reads it
// from there, so a craft is added or rebuilt without touching the tables.
// docs/craft/README.md is the guide.

/** A camera on the craft, in units of 400 to her length: x, y, z, azimuth, polar, distance. */
export type CraftPose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];

/**
 * A room for weapons inside a hull, behind doors that lie flush when shut.
 * Places and sizes are in the units of the craft's own builder, like her guns.
 */
export type WeaponBay = {
  /** Goes into saves with a fit. Never rename it. */
  id: string;
  name: string;
  /** The middle of the door opening, on the skin. */
  at: Vec3;
  /** The way out through the doors. */
  out: Vec3;
  /** The opening along the hull and across it, and how deep the room is. */
  length: number;
  width: number;
  depth: number;
  doors: 'split' | 'fold' | 'slide';
  /** Modules that fit side by side. */
  stations: number;
  size: 'XS' | 'S';
  /** The module she carries as built, by its id in the parts catalog. */
  module?: string;
  /** The color of the doors. Leave it out for the blue-gray of the fleet. */
  paint?: number;
};

export type CraftPlan = {
  name: string;
  faction: string;
  kind: string;
  role: string;
  color: number;
  metres: number;
  /** Who says how long she is. */
  basis: 'measured' | 'worked' | 'ours';
  /** Pages that show or describe her. Link to a drawing, never copy it. */
  sources: readonly { title: string; url: string }[];
  /** Nose to tail of the built mesh with her exhaust, in builder units. A test holds it to the mesh. */
  mesh: number;
  /** Breech points of the guns, in builder units. */
  guns: readonly Vec3[];
  /** The guns on the weapons range. */
  weapon: Profile;
  /** What one gun is called on the fitting screen, and the catalog part that stands for it. */
  gun: { name: string; part: string };
  /** Turrets that take rounds which come near her, whatever her pilot does. */
  turrets?: number;
  /** A hard point under her, or one under each wing. In units of 400 to her length. */
  pylon: Vec3;
  bays: readonly WeaponBay[];
  /** Half of her plan view for the battle chart, bow at 50, in hundredths of the length. */
  outline: readonly number[];
  /** How her skin is finished, for a craft that is smoother or dirtier than the rest: see docs/SHIP-FINISH.md. */
  coat?: Coat;
  /** A broad craft needs the cameras further back. */
  wide: boolean;
  views?: { Hull?: CraftPose; Battery?: CraftPose; Bays?: CraftPose; muzzle?: CraftPose };
  /**
   * False hides her from every list, page and hangar. Set it to true once her
   * own hull is built, looked at and pictured.
   */
  ready: boolean;
};

/** How a hull is asked for. */
export type HullOptions = {
  /** 1 is the full model. A parked row asks for less: see aurora/surfaces.ts. */
  detail?: number;
  /** Leave the doors off and the skin open over each bay, for the moving doors of bay-kit.ts. */
  openBays?: boolean;
};
