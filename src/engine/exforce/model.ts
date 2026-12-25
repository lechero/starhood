import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Bolt } from '../fleet-arsenal';
import type { Bay, Clamp } from './docking';

// One file in ./hulls is one ship of the Expeditionary Force catalogue. It
// exports this record as `model`, and nothing else reads the file: the ship's
// name, length and story are plain data in src/data/exforce/ships.
//
// The mesh follows the other hulls: 400 units long, the bow at x = +200, +Y to
// port and +Z up. Everything below is in those units.
//
// `geometry` leaves the bores that fire in the weapons display on the mesh, as
// `userData.muzzles`. The guns in ./parts return them, and `finish` files them.
export type Pose = [x: number, y: number, z: number, azimuth: number, polar: number, distance: number];
export type Shot = { label: string; pose: Pose };

// A drive halo at the stern. One off the keel line is mirrored to the other
// side, unless it stands `alone`.
export type Halo = [y: number, z: number, size: number, x?: number, alone?: boolean];

export const muzzlesOf = (mesh: BufferGeometry) => (mesh.userData.muzzles ?? []) as Vec3[];

// How the plating takes light. The defaults suit a painted warship.
export type Skin = {
  // Strength of the seams between plates. 0 is one unbroken surface.
  seams?: number;
  // Length and height of a plate in units. Small plates make a ship look big.
  plates?: [length: number, height: number];
  // How sharp and bright the sun's reflection is: 0 chalk, 1 paint, 2 lacquer.
  gloss?: number;
  // Colour caught by the edges of the hull.
  sheen?: number;
  // A film of shifting colour, as on a beetle or on oil. 0 to 1.
  film?: number;
  // The hull fades in and out of normal space in drifting patches. 0 to 1.
  phase?: number;
};

// A part with a motion of its own, such as a ring that turns inside a hull.
// With `sway` it swings that many radians to each side instead of turning.
export type Moving = {
  geometry: () => BufferGeometry;
  pivot: Vec3;
  axis: Vec3;
  // Radians a second.
  rate: number;
  sway?: number;
  // Start of the motion, so that several parts do not move as one.
  offset?: number;
};

// Another ship of the catalogue that hangs free in the picture, at its true
// size. The point is the middle of its hull. Roll turns it about its own keel
// line. A ship in a clamp or on a pad belongs in `docked`.
export type Cargo = { ship: string; at: Vec3; roll?: number; yaw?: number };

// A second look at the same ship: a ramp down, a hull split open, the cradles
// full. The first state is the one the page opens on.
export type State = {
  id: string;
  label: string;
  geometry?: () => BufferGeometry;
  moving?: Moving[];
  cargo?: Cargo[];
  // Who is in which bay, by the id of the bay. The clamps close on them.
  docked?: Record<string, string>;
  // Bays that are there only in this state.
  bays?: Bay[];
  // People at their true size, for scale. The points are where their feet stand.
  people?: Vec3[];
  // A flock of the same machine drifting behind the first.
  swarm?: number;
  shot?: Shot;
  // The drives are out, or the ship is a wreck.
  dark?: boolean;
};

export type Armament = {
  name: string;
  bolt: Bolt;
  color: number;
  // Rounds from each barrel in one display, and the seconds between barrels.
  volleys?: number;
  gap?: number;
};

export type ShipModel = {
  geometry: () => BufferGeometry;
  skin?: Skin;
  // Colour of the drive light.
  glow: number;
  drives: Halo[];
  // Two close views, named for what they show: "Railguns", "Hangar".
  close: [Shot, Shot];
  guns?: Armament;
  moving?: Moving[];
  // Where other ships dock with this one, and the clamps that take them.
  bays?: Bay[];
  clamp?: Clamp;
  // Who is in which bay while no state is chosen.
  docked?: Record<string, string>;
  states?: State[];
  // What to call the ship before any state, if "Under way" is not it.
  still?: string;
  // The state a small craft takes to stand in a hangar, if it is not her own
  // shape: wings folded.
  parked?: string;
};

// The shape in which a ship goes into a bay.
export const parked = (model: ShipModel) =>
  (model.states?.find((s) => s.id === model.parked)?.geometry ?? model.geometry)();

// The bays that show in a state, and who is in them. What stands in a hangar
// stays there through every state that has no bays of its own.
export const aboard = (model: Pick<ShipModel, 'bays' | 'docked'>, state?: Pick<State, 'bays' | 'docked'>) => ({
  bays: state?.bays ?? model.bays ?? [],
  docked: { ...(state?.bays ? {} : model.docked), ...state?.docked },
});
