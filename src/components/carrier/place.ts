import { isCraftId, readyCraft, type CraftId } from '~/engine/craft/plans';

// The addresses of the page: the ship, her gallery, or one craft in it. Each
// can be shared, and the browser's own back button walks through them.
export type Spot = { deck: 'ship' | 'gallery'; craft?: CraftId };

/** Reads an address. A craft that is not finished is not on show, so her address opens the gallery. */
export function spotOf(search: string, craft: readonly CraftId[] = readyCraft): Spot {
  const params = new URLSearchParams(search),
    id = params.get('craft');
  if (id && isCraftId(id) && craft.includes(id)) return { deck: 'gallery', craft: id };
  return { deck: id || params.get('deck') === 'gallery' ? 'gallery' : 'ship' };
}
export const spotLink = ({ deck, craft }: Spot) =>
  '/carrier' + (craft ? `?craft=${craft}` : deck === 'gallery' ? '?deck=gallery' : '');
