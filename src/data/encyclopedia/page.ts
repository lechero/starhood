// What one page of the encyclopedia says, as plain data. Nothing in here may
// import a model, a screen or three.js: the whole index loads with the page.

import { settingOf, type Universe } from '../../lib/encyclopedia/universes';

export { universes, type Universe } from '../../lib/encyclopedia/universes';

// How sure we are of a line, from the surest down. The Aurora pages in
// src/engine/aurora/canon.ts have most of these steps too.
export const tiers = {
  official: { mark: 'Official', note: 'From an official drawing, sheet or book page.' },
  stated: { mark: 'Stated', note: 'The story itself says so.' },
  author: { mark: 'Author', note: 'From the author’s own posts.' },
  wiki: { mark: 'Fan wiki', note: 'From the fan wiki. We have not checked it against the books.' },
  worked: { mark: 'Worked out', note: 'We worked this out from what the source compares or shows.' },
  measured: { mark: 'Estimate', note: 'Measured or estimated by us from what is known.' },
  ours: { mark: 'Ours', note: 'Made up for Starhood. The source does not say.' },
} as const;
export type Tier = keyof typeof tiers;
/** The mark in the words of one universe. Not every wiki is written by readers. */
export const tierIn = (universe: Universe, tier: Tier): { mark: string; note: string } =>
  (tier === 'wiki' && settingOf(universe).wiki) || tiers[tier];

// A label and a value. Keep a number a number, so pages can be compared. With
// `book`, the line is covered until the reader has read that far. `at` is where
// the source says it: a chapter and a time.
export type Fact = { label: string; value: string | number; unit?: string; tier?: Tier; at?: string; book?: number };
export const factText = ({ value, unit }: Pick<Fact, 'value' | 'unit'>) =>
  (typeof value === 'number' ? value.toLocaleString('en-US') : value) + (unit ? ' ' + unit : '');

// A heading and its paragraphs. A paragraph is plain text.
export type Section = { title: string; text: string[]; tier?: Tier; book?: number };

// A ship, a unit or a person by name on the page of its class or its people.
export type Named = { name: string; also?: string[]; note?: string; book?: number; id?: string };

// A list of names under a heading: ships of a class, squadrons of a navy.
export type Names = { title: string; list: Named[]; tier?: Tier; book?: number };
/** Those of one class. Every universe calls them this. */
export const classmates = (list: Named[], tier?: Tier): Names[] =>
  list.length ? [{ title: 'Ships of this class', list, tier }] : [];

// Links are written once, on the page they are most at home on. The page at
// the other end shows the same link in its own words: see `reverse`.
export const reverse = {
  'built by': 'built',
  'operated by': 'operates',
  'owned by': 'owns',
  'crewed by': 'crews',
  'client of': 'patron of',
  'part of': 'includes',
  'based at': 'home of',
  'stands at': 'has here',
  'carried by': 'carries',
  carries: 'carried by',
  'standard on': 'fitted with',
  'made from': 'gave parts to',
  'led by': 'leads',
  'protected by': 'protects',
  'serves with': 'has serving',
  'comes from': 'gave rise to',
  'ally of': 'ally of',
  'rival of': 'rival of',
  'enemy of': 'enemy of',
  'sister of': 'sister of',
  'start with': 'a way into',
  'see also': 'see also',
} as const;
export type Relation = keyof typeof reverse;
export type Link = { to: string; as: Relation; note?: string; book?: number };

export type Source = { title: string; url: string; tier?: Tier; by?: string };

// The words of a page, whatever its picture is.
export type Article = {
  // One or two sentences. Shown first, and in search results.
  summary: string;
  // The book in which the subject turns up, for a spoiler. The whole page and
  // its name are covered for a reader who has not come that far.
  book?: number;
  aliases?: string[];
  facts?: Fact[];
  sections?: Section[];
  named?: Names;
  links?: Link[];
  sources?: Source[];
};

/** How tall a people stands, how sure that is and where the source says it. */
export type Height = { metres: number; tier: Tier; at?: string };

// The words about a ship whose name, class and sizes stand in a table, and
// whose guns are read from her mounts.
export type ShipArticle<People extends string> = Omit<Article, 'summary' | 'book'> & {
  /** What she is and did, then how she is built. */
  sections: Section[];
  crew?: People[];
  /** How sure the crew line of the table is. */
  aboard?: { tier: Tier; at?: string };
};

const wiki = 'https://expeditionary-force-by-craig-alanson.fandom.com/wiki/';
// A page of the Expeditionary Force fan wiki, by its address name.
export const exforceWiki = (page: string, title = page.replaceAll('_', ' ')): Source => ({
  title,
  url: wiki + page,
  tier: 'wiki',
});
// A picture there. It is linked and never copied, and the artist is named.
export const exforcePicture = (file: string, title: string, by?: string): Source => ({
  title: `Picture: ${title}`,
  url: `${wiki}File:${file}`,
  tier: 'wiki',
  by,
});
