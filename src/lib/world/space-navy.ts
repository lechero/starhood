import { barracudaII } from './space-navy/barracuda-ii';
import { decaturII } from './space-navy/decatur-ii';
import { mudskipper } from './space-navy/mudskipper';
import { tarawaII } from './space-navy/tarawa-ii';
import type { SpaceNavyId, SpaceNavySheet } from './space-navy/types';
import { yellowjacketII } from './space-navy/yellowjacket-ii';
import { yorktownII } from './space-navy/yorktown-ii';

// The Earth Navy's ships as they are when nobody has put them in water: the
// second flight of each class at Norfolk. The first flight, in navy.ts, looks
// like the ships of the sea. It stays as it is, and it is as long, so that the
// two can lie side by side. Each ship has a file of her own here.
export type { SpaceNavyId, SpaceNavySheet } from './space-navy/types';

export const spaceNavy: Record<SpaceNavyId, SpaceNavySheet> = {
  'yorktown-ii': yorktownII,
  'tarawa-ii': tarawaII,
  'decatur-ii': decaturII,
  'barracuda-ii': barracudaII,
  'yellowjacket-ii': yellowjacketII,
  mudskipper,
};
/** What a ship is called, by the number that is painted on her. No two of any class have the same. */
export const shipNames: Record<string, string> = {
  // Carriers. The 17 is being built at Bremerton.
  16: 'Lexington',
  17: 'Saratoga',
  18: 'Wasp',
  // Assault ships, and the 19, which was made a hospital.
  3: 'Kearsarge',
  5: 'Bataan',
  19: 'Mercy',
  // Destroyers.
  92: 'Sterett',
  94: 'Barry',
  96: 'Bainbridge',
  97: 'Halsey',
  99: 'Farragut',
  100: 'Preble',
  101: 'Gridley',
  103: 'Truxtun',
  104: 'Porter',
  106: 'Lawrence',
  107: 'Gravely',
  // Attack boats.
  31: 'Moray',
  32: 'Hake',
  33: 'Lamprey',
  34: 'Tench',
  35: 'Wahoo',
  36: 'Tautog',
  37: 'Grayling',
};
/** Her name in the Navy's capitals, as it stands on her stern. */
export const sternName = (number: string, otherwise: string) => (shipNames[number] ?? otherwise).toUpperCase();
/** All of them, whether anyone may see them yet or not. */
export const everySpaceNavyId = Object.keys(spaceNavy) as SpaceNavyId[];
/** Those that are done. */
export const spaceNavyIds = everySpaceNavyId.filter((id) => spaceNavy[id].ready);
