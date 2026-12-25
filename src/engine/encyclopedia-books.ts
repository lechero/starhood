import type { Emblem } from '~/data/encyclopedia/emblem';
import type { Fact, Relation, Tier } from '~/data/encyclopedia/page';
import { blackShipPages } from '../data/black-ship';
import { newSpeciesPages } from '../data/new-species';
import type { SpeciesId } from '../data/new-species/text';
import {
  settingOf,
  type Fact as BookFact,
  type Kind,
  type Level,
  type Link,
  type Relation as BookRelation,
  type Section,
  type Universe,
} from '../lib/encyclopedia/page';
import { components, partById } from '../lib/fitting/components';
import { entry, type Category, type Drawing, type Entry } from './encyclopedia-entry';
import { librarySize, type LibraryId } from './library';
import { partPages } from './part-pages';

// The New Species, The Black Ship and the catalog of ship parts write their
// pages in a shape of their own, in src/lib/encyclopedia/page.ts. Here each is brought into the
// shape that the encyclopedia shows. Another book universe that writes the same
// way needs one line at the bottom.
export type BookPage = {
  id: string;
  name: string;
  kind: Kind;
  universe: Universe;
  type: string;
  origin: string;
  /** What a reader learns in one breath. Longer text goes into sections. */
  description: string;
  color: string;
  size?: string;
  sizeLabel?: string;
  aliases?: string;
  /** How tall a people stands. */
  height?: { meters: number; level: Level };
  /** The sign of a power, which is also its picture. */
  emblem?: Emblem;
  facts?: readonly BookFact[];
  sections?: readonly Section[];
  links?: readonly Link[];
  /** The book this whole page gives away. Her name is covered with it. */
  spoils?: number;
  secret?: true;
  source:
    | { hull: LibraryId }
    | { part: string }
    | { figure: SpeciesId }
    | { emblem: Emblem }
    | { scene: Drawing; topic: string }
    | { text: true };
};

const categories: Record<Kind, Category> = {
  ship: 'Ships',
  craft: 'Small craft',
  ordnance: 'Ordnance',
  part: 'Parts',
  station: 'Stations',
  outpost: 'Outposts',
  world: 'Worlds',
  species: 'Species',
  organization: 'Organisations',
  technology: 'Technology',
  battle: 'Battles',
  guide: 'Overviews',
};
const tiers: Record<Level, Tier> = {
  official: 'stated',
  author: 'author',
  wiki: 'wiki',
  measured: 'measured',
  worked: 'worked',
  ours: 'ours',
};
const relations: Record<BookRelation, Relation> = {
  serves: 'operated by',
  'member of': 'part of',
  'crewed by': 'crewed by',
  carries: 'carries',
  'standard on': 'standard on',
  'sister of': 'sister of',
  'built by': 'built by',
  'based at': 'based at',
  'ally of': 'ally of',
  'rival of': 'rival of',
  'see also': 'see also',
};

const metresOf = ({ source }: BookPage) =>
  'hull' in source ? librarySize(source.hull).metres : 'part' in source ? partById(source.part)?.length : undefined;

export function fromBook(page: BookPage): Entry {
  const { credit } = settingOf(page.universe);
  const facts = (page.facts ?? []).map(({ label, value, unit, level, at, spoils }): Fact => ({
    label,
    value,
    unit,
    tier: tiers[level],
    at,
    book: spoils,
  }));
  return entry({
    id: page.id,
    name: page.name,
    category: categories[page.kind],
    type: page.type,
    origin: page.origin,
    universe: page.universe,
    description: page.description,
    color: page.color,
    size: page.size,
    sizeLabel: page.sizeLabel,
    metres: metresOf(page),
    height: page.height && { metres: page.height.meters, tier: tiers[page.height.level] },
    emblem: page.emblem,
    aliases: page.aliases,
    book: page.spoils,
    facts,
    sections: (page.sections ?? []).map(({ title, text, spoils }) => ({ title, text: text.split('\n\n'), book: spoils })),
    links: (page.links ?? []).map(({ to, as }) => ({ to, as: relations[as] })),
    // A page that is all our own work has no source to name.
    sources: facts.some((f) => f.tier !== 'ours')
      ? (credit?.links ?? []).map(({ label, url, level = 'official' }) => ({ title: label, url, tier: tiers[level] }))
      : [],
    source: page.source,
  });
}

export const bookEntries: Entry[] = [...newSpeciesPages, ...blackShipPages, ...partPages(components)].map(fromBook);
