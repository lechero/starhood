import { encyclopedia, entryOf, type Entry } from './encyclopedia';
import type { Picture } from './encyclopedia-entry';
import { spaceNavy, type SpaceNavyId } from '../lib/world/space-navy';

// Which ships can lie beside which, for the scale view and the docking view of
// every ship page. No universe has a list of its own. Whatever has a hull and a
// length is in it, so a new fleet joins when its pages do.
export type ShipSource = Extract<Picture, { exforce: unknown } | { hull: unknown } | { capital: unknown } | { model: unknown } | { sol: unknown }>;

/** Built of many parts, and moored nowhere. */
const bases = ['karuzara', 'ton-emora'];
/** Past this one of the two is a speck, whatever the camera does. */
const most = 250;

/** The model of a page, if that page is about a ship with a length. */
export function shipOf({ id, category, source, metres }: Entry): ShipSource | undefined {
  if (!metres || !(category === 'Ships' || category === 'Small craft') || bases.includes(id)) return undefined;
  return 'exforce' in source || 'hull' in source || 'capital' in source || 'model' in source || 'sol' in source ? source : undefined;
}
export const ships = encyclopedia.filter(shipOf);

/** Every ship that can lie beside this one and still be seen. */
export const mates = (page: Entry) =>
  shipOf(page)
    ? ships.filter((s) => s !== page && Math.max(s.metres! / page.metres!, page.metres! / s.metres!) <= most)
    : [];

/** Who lies beside her until the reader picks another. A world takes Earth, which her own stage brings. */
export function usualMate(page: Entry): Entry | undefined {
  // The fighters of the Frontiers books have a line-up of their own.
  if (!shipOf(page) || ('capital' in page.source && page.category === 'Small craft')) return undefined;
  if (page.id === 'aurora') return entryOf('avendahl');
  // A ship of the Navy's second flight lies beside the first, which is as long.
  const before = spaceNavy[page.id as SpaceNavyId]?.before;
  if (before) return entryOf(before);
  const id = page.metres! >= 100 ? 'aurora' : page.id === 'petrel' ? 'eagle' : page.metres! < 40 ? 'petrel' : 'eagle';
  return mates(page).find((s) => s.id === id);
}
