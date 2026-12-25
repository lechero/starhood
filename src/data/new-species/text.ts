import type { Fact, Level, Link, Section } from '../../lib/encyclopedia/page';
import type { Stock } from '../../engine/new-species-fleet';

// The shapes of the texts about The New Species, one file for each page.
// Chapter and time go with a fact, in our own words and never as a quote.

export type SpeciesId =
  | 'human'
  | 'gont'
  | 'alumari'
  | 'knuknu'
  | 'uluna'
  | 'urakari'
  | 'iselin'
  | 'junor'
  | 'duii'
  | 'malto-varaka'
  | 'mdkpnz'
  | 'kinran'
  | 'oan'
  | 'dorin';
export type Faction = Exclude<Stock, 'old-human'> | 'dorin';
/** Both book universes have humans, so every id says whose it is. */
export const speciesPage = (id: SpeciesId) => 'species/tns-' + id;
export const factionPage = (id: Faction) => 'org/tns-' + id;

export type SpeciesText = {
  id: SpeciesId;
  name: string;
  /** Two or three words, such as "Six-limbed engineers". */
  type: string;
  /** Who they are, in one sentence. */
  description: string;
  color: string;
  /** Standing height in meters. Left out where nobody describes a body. */
  height?: { meters: number; level: Level; at?: string };
  /** Body and way of life, then their place in the story and in space, then "Aboard their ships". */
  sections: Section[];
  facts: Fact[];
  faction?: Faction;
  links?: Link[];
  aliases?: string;
};
export type FactionText = {
  id: Faction;
  name: string;
  type: string;
  description: string;
  color: string;
  sections: Section[];
  facts: Fact[];
  links?: Link[];
  aliases?: string;
};
/** Name, class and sizes of a ship come from the size table, and her guns from her mounts. */
export type ShipText = {
  /** What she is and did, then how she is built. */
  sections: Section[];
  crew?: SpeciesId[];
  /** How sure the crew line of the size table is. */
  aboard?: { level: Level; at?: string };
  facts?: Fact[];
  links?: Link[];
  /** Spellings of the captions and words a reader may type. */
  aliases?: string;
};
