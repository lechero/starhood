import { bridgeLink } from '~/lib/flight/bridge-link';
import { createContext } from 'solid-js';
import type { Accessor } from 'solid-js';
import { categories, type Category } from '~/engine/encyclopedia';
import { movedTo } from '~/engine/encyclopedia-links';
import type { Universe } from '~/data/encyclopedia/page';
import { universeIds } from '~/lib/encyclopedia/universes';

// The address holds everything a reader has chosen: the page, the search and
// the filters. So a link can be shared, and going back goes back.
export const orders = { kind: 'By kind', name: 'By name', size: 'Largest first' } as const;
export type Order = keyof typeof orders;
export type Place = {
  object?: string;
  bridge?: string;
  // A name on the page to scroll to: a ship on the page of her class.
  at?: string;
  q: string;
  kind?: Category;
  universe?: Universe;
  origin?: string;
  order: Order;
};

export function placeOf(search: string): Place {
  const p = new URLSearchParams(search);
  // Links from before the spelling changed say Organisations.
  const kind = categories.find((c) => c === p.get('kind')?.replace('Organis', 'Organiz'));
  const universe = universeIds.find((u) => u === p.get('universe'));
  const order = p.get('order');
  return {
    bridge: bridgeLink(p.get('bridge') ?? undefined),
    object: movedTo(p.get('object') ?? '') || undefined,
    at: p.get('at') || undefined,
    q: p.get('q') ?? '',
    kind,
    universe,
    origin: p.get('origin') || undefined,
    order: order === 'name' || order === 'size' ? order : 'kind',
  };
}

export function addressOf(place: Partial<Place>) {
  const p = new URLSearchParams();
  for (const key of ['object', 'at', 'q', 'kind', 'universe', 'origin', 'bridge'] as const) if (place[key]) p.set(key, place[key]);
  if (place.order && place.order !== 'kind') p.set('order', place.order);
  // A slash is plain to read in an id such as org/halden.
  const text = p.toString().replaceAll('%2F', '/');
  return '/encyclopedia' + (text && '?' + text);
}

export type Browse = {
  place: Accessor<Place>;
  // The address of a page, with the search and the filters as they are.
  to: (object?: string, at?: string) => string;
  // Open a page. For a drawing whose parts are buttons and not links.
  go: (object: string) => void;
  // Change the search or a filter and stay on the page.
  set: (change: Partial<Place>) => void;
  // Show the index with this change made, and go to its search box when the
  // reader wants to type. On a wide screen the index is always there.
  list: (change?: Partial<Place>, typing?: boolean) => void;
};
export const BrowseContext = createContext<Browse>();
