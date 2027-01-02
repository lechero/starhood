import type { BayId, Gallery } from './company-types';
import type { PieceId, PrintId } from './fab-types';
import type { OwnerId } from './owners';
import type { Kit } from './rooms';
import type { Game } from './types';

// What can be ordered by the piece. One of them is weeks of work for a plant,
// takes parts out of the store the day it is begun, and stands on the dock of
// the base until the last layer is on. Only the table, and how many are left to
// begin: `bays.ts` asks that every day, so nothing large is loaded here.

export interface Piece {
  id: PieceId;
  name: string;
  many: string;
  /** The plant it is laid down in, and the days one of the first size needs for it. */
  plant: BayId;
  days: number;
  kit: Kit;
  /** What they add because hardly anybody makes it. */
  rare?: number;
  /** Who orders such a thing, and what for. */
  asks: readonly OwnerId[];
  word: string;
}
export const pieces: Record<PieceId, Piece> = {
  pump: { id: 'pump', name: 'pump house', many: 'pump houses', plant: 'workshop', days: 9, kit: { machinery: 6, metals: 10, cells: 3 }, asks: ['occator', 'ironvale', 'halden', 'jovian', 'titan-assembly', 'selene', 'freehold'], word: 'The old one is held together by the people who know how to hit it.' },
  shield: { id: 'shield', name: 'entry shield', many: 'entry shields', plant: 'kiln', days: 8, kit: { ceramics: 24, metals: 6 }, asks: ['mars-commonwealth', 'earth-accord', 'ishtar', 'meridian', 'titan-assembly'], word: 'For a lander that comes down hot, with people in it who would like not to.' },
  frames: { id: 'frames', name: 'set of hull frames', many: 'sets of hull frames', plant: 'frameshop', days: 12, kit: { sections: 4, metals: 20, plastics: 4 }, asks: ['earth-accord', 'selene', 'mars-commonwealth', 'longline', 'ishtar'], word: 'The yards have a keel down and nothing to hang on it.' },
  clinic: { id: 'clinic', name: 'clinic', many: 'clinics', plant: 'frameshop', days: 14, kit: { sections: 5, filters: 6, glass: 6 }, asks: ['mars-commonwealth', 'occator', 'ishtar', 'jovian', 'freehold', 'titan-assembly', 'ironvale'], word: 'Four beds and a door that shuts. The waiting list is longer than the corridor.' },
  array: { id: 'array', name: 'solar array', many: 'solar arrays', plant: 'sheetmill', days: 12, kit: { sheet: 14, metals: 10, cells: 4 }, asks: ['earth-accord', 'selene', 'occator', 'mars-commonwealth', 'ironvale', 'halden', 'far-wardens'], word: 'It unfolds by itself. Folding it back has never been done twice.' },
  crown: { id: 'crown', name: 'bore crown', many: 'bore crowns', plant: 'toolshop', days: 12, kit: { bits: 8, alloy: 10, machinery: 4 }, asks: ['halden', 'ironvale', 'occator', 'jovian', 'selene'], word: 'Three metres across, for a shaft that has eaten two of them.' },
  swarm: { id: 'swarm', name: 'survey swarm', many: 'survey swarms', plant: 'droneshop', days: 8, kit: { drones: 8, optics: 6, electronics: 3 }, rare: 1.2, asks: ['meridian', 'halden', 'longline', 'jovian', 'far-wardens', 'freehold', 'earth-accord'], word: 'Forty small ones that look at everything and agree about most of it.' },
  boards: { id: 'boards', name: 'set of flight boards', many: 'sets of flight boards', plant: 'chipworks', days: 8, kit: { electronics: 10, plastics: 4, metals: 2 }, rare: 1.4, asks: ['longline', 'meridian', 'titan-assembly', 'jovian', 'mars-commonwealth', 'far-wardens'], word: 'Long ships carry three sets, and trust the two that agree.' },
  skin: { id: 'skin', name: 'light hull', many: 'light hulls', plant: 'frameshop', days: 20, kit: { titanium: 24, sections: 4, electronics: 3 }, asks: ['earth-accord', 'selene', 'mars-commonwealth', 'meridian', 'longline'], word: 'All titanium. The designer cried, and then the accountant did.' },
};

/** Whether a kind of bay is busy with an order at a base, and makes nothing else. */
export const onOrder = (g: Gallery | undefined, id: BayId) => !!g?.cradle && pieces[g.cradle.piece].plant === id;
/** Pieces of an order nobody has begun on yet. */
export function unbegun(game: Pick<Game, 'powers' | 'deeds'>, order: string) {
  const c = game.powers?.signed.find((s) => s.id === order);
  return c ? c.want - (c.done ?? 0) - game.deeds.filter((d) => d.gallery?.cradle?.order === order && d.gallery.cradle.laid !== undefined).length : 0;
}
/** The parts a base puts by for an order: those of the next one it can begin. */
export function cradleKit(game: Pick<Game, 'powers' | 'deeds'>, g: Gallery | undefined): Kit {
  return g?.cradle && unbegun(game, g.cradle.order) > 0 ? pieces[g.cradle.piece].kit : {};
}
/** Whether we have the drawings of something. */
export const knows = (game: Pick<Game, 'fab'>, id: PrintId) => !!game.fab?.prints.includes(id);
