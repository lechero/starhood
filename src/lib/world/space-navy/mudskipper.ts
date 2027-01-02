import type { SpaceNavySheet } from './types';

/** The lander of the new assault ships. The old one is drawn on a deck only, and has no page. */
export const mudskipper: SpaceNavySheet = {
  id: 'mudskipper',
  class: 'Mudskipper',
  number: '07',
  role: 'Lander',
  metres: 46,
  crew: 4,
  carries: '60 marines, or two vehicles',
  armament: 'Two door guns',
  room: { beam: 48, up: 20, down: 14 },
  ready: false,
};
