import type { Object3D } from 'three';
import { galleryBays } from '../craft/bays/gallery';
import type { CraftId } from '../craft/plans';
import type { CraftPlan } from '../craft/types';
import type { Skin } from '../finish/finish';

// The demonstration of the weapons bays in the gallery. The page shows its
// controls by itself when a craft with bays stands on her raised post, and
// works without them when `make` is left out. docs/craft/carrier.md says more.

export type BayStage = {
  id: CraftId;
  plan: CraftPlan;
  /** Everything in the builder units of the craft, as her bays are written. It moves with her. */
  frame: Object3D;
  /** Her own hull in that frame. Ask `craftGeometry(id, { openBays: true })` for one without doors. */
  hull: Object3D;
  /** Meters to one builder unit. */
  unit: number;
  /** An empty frame on the floor beside her, +X to the bow and +Z up, in meters. Loose modules lie here. */
  bench?: { root: Object3D; length: number; width: number };
  /** Her paint, lit by the lamps of the gallery. */
  skin: Skin;
  /** Asks for another picture. */
  wake: () => void;
};
export type BayDemo = {
  modules: readonly { id: string; name: string }[];
  choose(module: string): void;
  /** Opens or shuts the doors. */
  doors(open: boolean): void;
  /** Moves what moves, and says whether it goes on. */
  update(dt: number, reduced: boolean): boolean;
  dispose(): void;
};
export const bayDemo: {
  /** Builds the demonstration for a craft, or nothing if she has no bays. */
  make?: (stage: BayStage) => BayDemo | undefined;
} = { make: galleryBays };
