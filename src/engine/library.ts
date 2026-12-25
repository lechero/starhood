import { isOpen } from '../lib/encyclopedia/universes';
import { partById } from '../lib/fitting/components';
import type { Ship } from '../lib/fitting/locker';
import * as black from './black-ship/hulls';
import { blackShip, blackShipUniverse, isBlackShip, type BlackShipHull } from './black-ship-fleet';
import type { SizeRow } from './fleet-table';
import * as species from './new-species/hulls';
import { isNewSpecies, newSpecies, type NewSpeciesHull } from './new-species-fleet';

// Ships one can look up and never meet. They are in no orbit, on no chart and
// in no roster, because the game's own list, `capitals`, does not know them.
// A new fleet needs one table of sizes, one table of hulls and a line in each
// of the functions here. Nothing in this file loads three.js, so that a page can
// name a ship without any 3D code. Her shape and her coat are in library-hulls.ts.
export type LibraryId = NewSpeciesHull | BlackShipHull;
export const isLibraryHull = (id: string): id is LibraryId => isNewSpecies(id) || isBlackShip(id);
/** Her row in the size table of her fleet. */
export const librarySize = (id: LibraryId): SizeRow<string> => (isNewSpecies(id) ? newSpecies[id] : blackShip[id]);
export const libraryHulls: readonly LibraryId[] = [...species.builtHulls, ...black.builtHulls];
/** Those a visitor may see. A universe that waits for its author has none. */
export const openHulls = libraryHulls.filter((id) => isOpen(isNewSpecies(id) ? 'new-species' : blackShipUniverse));
/** One of these ships as the fitting rules see her, once she is built. */
export const libraryShip = (id: LibraryId): Ship | undefined =>
  isNewSpecies(id) ? species.newSpeciesShip(id) : black.blackShipShip(id);
/** Whether she can go dark, and is lit until the reader asks for it. */
export const canHide = (id: LibraryId) =>
  Object.values(libraryShip(id)?.standard.fit ?? {}).some((part) => partById(part ?? '')?.effect.kind === 'cloak');
