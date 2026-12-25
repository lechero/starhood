import { blackShip, isBlackShip, type BlackShipFleet } from '../black-ship-fleet';
import { clampFor, type Style } from '../exforce/clamps';
import type { Bay, Clamp } from '../exforce/docking';
import { isNewSpecies, newSpecies, type Stock } from '../new-species-fleet';
import type { LibraryHull } from '../library-hulls';

// One clamp takes the ships of every fleet, and each fleet paints it her own way.
type Paint = Omit<Style, 'reach'>;
const navy: Paint = { paint: 0x8d959c, metal: 0x5b636b, dark: 0x23282e, lit: 0xffc98a };
const paints: Partial<Record<Stock | BlackShipFleet, Paint>> = {
  'united-systems': { paint: 0x8592a0, metal: 0x5e6c7c, dark: 0x1a2029, lit: 0x9fd0ff, lamp: 0xf2f7ff },
  republic: { paint: 0xd6cdbb, metal: 0x99907c, dark: 0x4d473c, lit: 0xffd49a },
  'omni-union': { paint: 0x4a4e56, metal: 0x34373d, dark: 0x101216, lit: 0xd8e0ff, lamp: 0xd8e0ff },
  'old-human': { paint: 0xd2d6d8, metal: 0x9a917f, dark: 0x434a50, lit: 0xffe9c4 },
  astor: { paint: 0xd9d4c6, metal: 0xb59a5c, dark: 0x3a3f4a, lit: 0xffd9a0 },
  // Yellow like the grips of their claws.
  'wood-shaft': { paint: 0xb98a2e, metal: 0x6b6256, dark: 0x2a2622, lit: 0xffb45e },
  cayston: { paint: 0x7d7a70, metal: 0x5a5a56, dark: 0x24262a, lit: 0xffb870 },
};
/** Thin enough to stand between the claws on an arm of the outpost, and in the frame of a scout dock. */
const thin: Partial<Style> = { mast: [6.6, 5.9] };
const odd: Partial<Record<string, Partial<Style>>> = { 'tbs-outpost-kaelen': thin, 'tns-ninel': thin };

/** The clamp for all her bays, with a mast as long as the farthest one needs. */
export function clampOf({ ship, metres }: Pick<LibraryHull, 'ship' | 'metres'>, bays: readonly Bay[]): Clamp | undefined {
  const reaches = bays.filter((bay) => bay.kind === 'clamp').map((bay) => bay.reach ?? 0),
    { id } = ship;
  if (!reaches.length) return;
  const fleet = isNewSpecies(id) ? newSpecies[id].fleet : isBlackShip(id) ? blackShip[id].fleet : 'navy';
  return clampFor(metres, { ...(paints[fleet] ?? navy), reach: Math.max(...reaches), ...odd[id] });
}
