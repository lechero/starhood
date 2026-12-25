import type { Box3, BufferGeometry, Material, Object3D, Texture } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Lamp } from '../any-ship';
import type { alive } from '../black-ship/alive';
import type { Wound } from '../black-ship/wounds';
import type { ShipSource } from '../company';
import type { Bay, Clamp } from '../exforce/docking';
import type { HullFinish } from '../exforce/finish';
import type { Moving, Pose } from '../exforce/model';
import type { Clutter } from '../finish/clutter';
import type { Skin } from '../finish/finish';
import type { mountParts } from '../fitting/mount';

// One ship as the stage in ../ship-stage.ts shows her. Every fleet builds its
// hulls in its own way and says in its own words what they can do. A file here
// turns each of them into this record, and the stage knows nothing else. So
// whatever one fleet can do, a ship of another can do as well: she only has to
// say so.
//
// A hull is 400 units long, the bow at x = +200, +Y to port and +Z up. A pose
// counts its azimuth from the starboard beam, as `shipOrbit` does.

/** Other ships of one kind that stand beside her, or inside her, at true scale. */
export type Row = {
  ship: ShipSource;
  /** The middle of each, in units of the host. */
  at: readonly Vec3[];
  /** Radians about her own keel, and from the bow of the host toward port. */
  roll?: number;
  yaw?: number;
  /** Her guns and other parts are taken off. */
  stripped?: true;
  /** She flies with the host, so her drives burn. */
  lit?: boolean;
};

/** Another look at the same ship. All that it leaves out stays as it was. */
export type ShownLook = {
  id: string;
  /** The words on the button. */
  label: string;
  /** What one sees, for the line under the picture. */
  text?: string;
  /** Where the camera stands. Without it, off her quarter as usual. */
  pose?: Pose;
  /** The close looks at her show nothing of it. */
  apart?: true;
  /** Another shape. Her own stays in the picture until this one is there. */
  shape?: () => BufferGeometry | Promise<BufferGeometry>;
  /** Her guns and her engines are not on that shape. */
  bare?: true;
  /** Her engines are out. */
  dark?: boolean;
  /** Her lamps and windows are out too. */
  unlit?: true;
  /** Where a battle hit her, and from 0, long cold, to 1, still burning. */
  wounds?: readonly Wound[];
  heat?: number;
  /** Nobody steers her any more. */
  tumbles?: true;
  /** What is in her catches fire. */
  burns?: true;
  /** Parts that move, in place of those she has as she is. */
  moving?: Moving[];
  /** Where somebody stands, for scale. */
  people?: Vec3[];
  /** So many more of her drift behind the first. */
  swarm?: number;
  /** Bays that are there in this look alone, and who lies in which. */
  bays?: Bay[];
  docked?: Record<string, string>;
  company?: readonly Row[];
  /** A box round her and all her company. */
  room?: Box3;
};

/** Her guns at work. The stage puts `root` in the picture and runs the clock. */
export type Display = {
  root: Object3D;
  seconds: number;
  /** Where to stand to see all of it, and to see one gun. */
  far: Pose;
  near: Pose;
  /** `time` is under 0 when nobody watches. `pixel` is the size of one a unit away. */
  update(time: number, pixel: number, still: boolean): void;
  dispose(): void;
};
export type Guns = {
  /** The line under the picture. */
  label: string;
  display(dot: Texture, plain: Material): Display;
};

export type ShownShip = {
  name: string;
  metres: number;
  /** Her finish. `live` belongs to hulls that fade, or whose drives can go out. */
  skin: Skin & Partial<Pick<HullFinish, 'live'>>;
  /** Some of her is not in this space all the time, so the picture never rests. */
  fades?: boolean;
  shape: () => BufferGeometry;
  /** What stands in her mounts. */
  parts?: ReturnType<typeof mountParts>;
  /** What stands on her plating. */
  clutter?: Clutter;
  lamps: { places: Lamp[]; color: number };
  /** Close looks at her, each with a short name. */
  views: { label: string; pose: Pose }[];
  /** The first is the ship as she is. A ship with one look has none here. */
  looks: ShownLook[];
  /** `own` is her own shape, for a hull that notes on it where her shots leave. */
  guns(own: BufferGeometry): Guns | undefined;
  moving?: Moving[];
  bays?: Bay[];
  clamp?: Clamp;
  docked?: Record<string, string>;
  /** The page of the one that comes to dock before the reader picks one. */
  guest?: string;
  /** Whose world lies below her. Without one there are only stars. */
  world?: string;
  /** She jumps in when her page opens. */
  jumps?: boolean;
  /** Her mesh has a second shape, asleep, as its one morph target. */
  sleeps: boolean;
  /** She can go dark: her drives fade and her small guns sink into the hull. */
  hides: boolean;
  /** What moves about her while somebody looks. */
  life?: (wake: () => void) => ReturnType<typeof alive>;
};

/** The look a button stands for. The first button is no look at all: it is the ship as she is. */
export const lookOf = (ship: Pick<ShownShip, 'looks'>, id: string) => ship.looks.slice(1).find((look) => look.id === id);
