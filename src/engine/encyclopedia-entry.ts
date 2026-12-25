import type { Emblem } from '~/data/encyclopedia/emblem';
import type { Article, Fact, Link, Named, Section, Source, Tier, Universe } from '~/data/encyclopedia/page';
import type { SpeciesRecord } from '~/data/exforce/species';
import type { SpeciesId } from '~/data/new-species/text';
import type { Body } from '../lib/astro/types';
import type { Class } from '../lib/flight/registry';
import type { Round } from './aurora/ordnance-flight';
import type { Capital } from './capital-table';
import type { ExforceShip } from './exforce-fleet';
import type { workboats } from './mining-shift';
import type { LibraryId } from './library';
import type { Site } from './outposts/catalog';
import type { Port } from './ship-ports';

// The shape every page of the encyclopedia is brought into, whatever table it
// comes from. Nothing here loads a model or three.js.
export const categories = [
  'Ships',
  'Small craft',
  'Ordnance',
  'Parts',
  'Stations',
  'Outposts',
  'Ports',
  'Worlds',
  'Organisations',
  'Species',
  'Technology',
  'Battles',
  'Overviews',
] as const;
export type Category = (typeof categories)[number];
export type Specimen = 'aurora' | 'petrel' | keyof typeof workboats | Round;
export type Chart = 'sizes' | 'patrons' | 'heights';
/** Drawings that explain something, and which one of them. */
export type Drawing = 'technology' | 'battle' | 'place' | 'line-up' | 'houses' | 'animals' | 'people';

// What stands on the stage: a model the game already has, a hull or a figure
// of the books, a struck emblem, or a chart that takes the whole width. A page
// of words alone has no picture.
export type Picture =
  | { capital: Capital }
  | { port: Port }
  | { site: Site }
  | { body: Body }
  | { model: Specimen }
  | { sol: Class }
  | { exforce: ExforceShip }
  | { species: SpeciesRecord }
  | { skippy: true }
  | { emblem: Emblem }
  | { chart: Chart }
  // A ship, a part of the catalog and a people from the books that src/engine/encyclopedia-books.ts reads.
  | { hull: LibraryId }
  | { part: string }
  | { figure: SpeciesId }
  // A drawing that answers: an idea, a battle in steps, a chart of a place.
  | { scene: Drawing; topic: string }
  | { text: true };

export type Height = { metres: number; tier: Tier };
export type Names = { title: string; list: Named[]; book?: number };
export type Entry = {
  id: string;
  name: string;
  category: Category;
  type: string;
  origin: string;
  universe: Universe;
  description: string;
  color: string;
  size?: string;
  sizeLabel?: string;
  // Length in metres, for the order by size and the size chart.
  metres?: number;
  // How tall a people stands, for the line-up.
  height?: Height;
  aliases?: string;
  emblem?: Emblem;
  // The book the subject turns up in. The name is covered before that.
  book?: number;
  facts: Fact[];
  sections: Section[];
  named: Names[];
  links: Link[];
  sources: Source[];
  source: Picture;
};

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const metres = (m: number) => m.toLocaleString('en-US') + ' m';

type Bare = Omit<Entry, 'facts' | 'sections' | 'named' | 'links' | 'sources'> &
  Partial<Pick<Entry, 'facts' | 'sections' | 'named' | 'links' | 'sources'>>;
export const entry = (e: Bare): Entry => ({ facts: [], sections: [], named: [], links: [], sources: [], ...e });

// A page from its article. Facts and names from the game's own tables come
// first, and the article never repeats one: the game's number is the right one.
export function fromArticle(article: Article, e: Omit<Bare, 'description'>): Entry {
  const facts = e.facts ?? [];
  const told = new Set(facts.map((f) => f.label.toLowerCase()));
  return {
    ...e,
    description: article.summary,
    book: article.book,
    aliases: [e.aliases, ...(article.aliases ?? [])].filter(Boolean).join(', ') || undefined,
    facts: [...facts, ...(article.facts ?? []).filter((f) => !told.has(f.label.toLowerCase()))],
    sections: [...(article.sections ?? []), ...(e.sections ?? [])],
    named: [...(e.named ?? []), ...(article.named ? [article.named] : [])],
    links: [...(e.links ?? []), ...(article.links ?? [])],
    sources: [...(e.sources ?? []), ...(article.sources ?? [])],
  };
}
