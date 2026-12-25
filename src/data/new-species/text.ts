import type { Stock } from '../../engine/new-species-fleet';
import type { Article, Fact, Height, Section, ShipArticle } from '../encyclopedia/page';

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

export type SpeciesText = Article & {
  id: SpeciesId;
  name: string;
  /** Two or three words, such as "Six-limbed engineers". */
  type: string;
  color: string;
  /** Standing height. Left out where nobody describes a body. */
  height?: Height;
  /** Body and way of life, then their place in the story and in space, then "Aboard their ships". */
  sections: Section[];
  facts: Fact[];
  faction?: Faction;
};
export type FactionText = Article & {
  id: Faction;
  name: string;
  type: string;
  color: string;
  sections: Section[];
  facts: Fact[];
};
export type ShipText = ShipArticle<SpeciesId>;
