import { launchTubes, lift as auroraLift, liftTop, slot } from '../../aurora/airframes';
import { metresPerUnit as m } from '../../aurora/profile';
import type { Mark } from '../../battle-art';
import * as simurgh from '../../carrier/ship';
import type { Berths } from './shots';

// Where the cameras of the deck look, for each ship that carries a wing. In
// metres from her middle, with the bow along +X and port along +Y.

const aurora: Berths = {
  tube: [slot.fore * m, ((launchTubes[0].y + launchTubes[1].y) / 2) * m, launchTubes[0].z * m],
  lift: [auroraLift.x * m, auroraLift.y * m, liftTop * m],
  clear: 17,
};
const phoenix: Berths = {
  tube: [simurgh.bow, 0, simurgh.floor + simurgh.throat.height / 2],
  lift: [simurgh.lift.x, 0, simurgh.deck],
  clear: simurgh.deck - simurgh.floor - simurgh.throat.height / 2 + 14,
};
/** A ship without a flight deck of her own still has a bow to look at. */
export const berthsOf = (model: Mark, length: number): Berths =>
  model === 'aurora'
    ? aurora
    : model === 'simurgh'
      ? phoenix
      : {
          tube: [0.5 * length, 0.04 * length, 0],
          lift: [0.2 * length, 0.03 * length, 0.06 * length],
          clear: 0.08 * length,
        };
