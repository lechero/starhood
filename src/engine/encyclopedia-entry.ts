import type { Emblem } from '~/data/encyclopedia/emblem';
import { factText } from '~/data/encyclopedia/page';
import type { Article, Fact, Height, Link, Names, Section, Source, Tier, Universe } from '~/data/encyclopedia/page';
import type { SpeciesRecord } from '~/data/exforce/species';
import type { SpeciesId } from '~/data/new-species/text';
import type { Body } from '../lib/astro/types';
import type { Class } from '../lib/flight/registry';
import type { NavyId } from '../lib/world/navy';
import type { NavyBaseId } from '../lib/world/navy-bases';
import type { PointShipId } from '../lib/world/point-ships';
import type { SpaceNavyId } from '../lib/world/space-navy';
import type { Round } from './aurora/ordnance-flight';
import type { Capital } from './capital-table';
import type { ExforceShip } from './exforce-fleet';
import type { workboats } from './mining-shift';
import type { LibraryId } from './library';
import type { Site } from './outposts/catalog';
import type { Port } from './ship-ports';
import { settingOf } from '../lib/encyclopedia/universes';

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
  'Organizations',
  'Species',
  'Technology',
  'Battles',
  'Overviews',
] as const;
export type Category = (typeof categories)[number];
export type Specimen = 'aurora' | 'petrel' | 'wren' | 'lark' | keyof typeof workboats | Round | NavyId | SpaceNavyId | PointShipId;
export type Chart = 'sizes' | 'patrons' | 'heights';
/** Drawings that explain something, and which one of them. */
export type Drawing = 'technology' | 'battle' | 'place' | 'line-up' | 'houses' | 'animals' | 'people';

// What stands on the stage: a model the game already has, a hull or a figure
// of the books, a struck emblem, or a chart that takes the whole width. A page
// of words alone has no picture.
export type Picture =
  | { capital: Capital }
  | { port: Port }
  /** A base of the Navy, with the ships that lie there and what flies round it. */
  | { base: NavyBaseId }
  | { site: Site }
  | { body: Body }
  | { model: Specimen }
  | { sol: Class }
  | { exforce: ExforceShip }
  | { species: SpeciesRecord }
  | { skippy: true }
  | { emblem: Emblem }
  | { chart: Chart }
  // A ship, a part of the catalog and a people from the books that src/engine/library.ts knows.
  | { hull: LibraryId }
  | { part: string }
  | { figure: SpeciesId }
  // A drawing that answers: an idea, a battle in steps, a chart of a place.
  | { scene: Drawing; topic: string }
  | { text: true };

export type Entry = {
  id: string;
  name: string;
  category: Category;
  type: string;
  origin: string;
  universe: Universe;
  description: string;
  color: string;
  // What stands under the name: see `sized`.
  size?: string;
  sizeLabel?: string;
  sizeTier?: Tier;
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
/** The measure under the name of a page. It is one of her facts, so the two can never disagree. */
export const sized = (fact: Fact) => ({ size: factText(fact), sizeLabel: fact.label, sizeTier: fact.tier });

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

/** Where a series is found. A page that is all our own work has no source to name. */
export const credits = (universe: Universe, facts: readonly Fact[] = []): Source[] =>
  facts.some((f) => f.tier !== 'ours')
    ? (settingOf(universe).credit?.links ?? []).map(({ label, url, tier = 'stated' }) => ({ title: label, url, tier }))
    : [];
