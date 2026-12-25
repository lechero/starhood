import { reverse, type Relation } from '~/data/encyclopedia/page';
import { components } from '../lib/fitting/components';
import { aboutPage, isOpen, universeIds } from '../lib/encyclopedia/universes';
import { blackShipEntries } from './encyclopedia-black-ship';
import { exforceEntries } from './encyclopedia-exforce';
import { categories, entry, type Entry } from './encyclopedia-entry';
import { frontiersEntries } from './encyclopedia-frontiers';
import { introductionPage } from './encyclopedia-introduction';
import { newSpeciesEntries } from './encyclopedia-new-species';
import { starhoodEntries } from './encyclopedia-starhood';
import { partPages } from './part-pages';

export { categories, type Category, type Chart, type Entry, type Specimen } from './encyclopedia-entry';

// Everything the encyclopedia holds, from every universe. Each page is brought
// into one shape by the file of its universe. This one puts them together and
// finds the links between them. A universe that waits for its author is left out.
const pages = [
  ...frontiersEntries,
  ...exforceEntries,
  ...newSpeciesEntries,
  ...blackShipEntries,
  ...partPages(components),
  ...starhoodEntries,
].filter((e) => isOpen(e.universe));
const introductions = universeIds.map((universe) => introductionPage(universe, pages));
const peopled = universeIds.filter((universe) => pages.some((e) => e.height && e.universe === universe));
const charts: Entry[] = [
  entry({
    id: 'chart/patrons',
    name: 'Who serves whom',
    category: 'Overviews',
    type: 'Chart of patrons',
    origin: 'Expeditionary Force',
    universe: 'exforce',
    color: '#b8f7c6',
    description:
      'Two old species lead the galaxy, and everybody else is somebody’s client. Pick a species to open its page.',
    aliases: 'coalition clients hierarchy tiers rindhalu maxolhx',
    links: [{ to: aboutPage('exforce'), as: 'see also' }],
    source: { chart: 'patrons' },
  }),
  entry({
    id: 'chart/heights',
    name: 'Shoulder to shoulder',
    category: 'Overviews',
    type: 'Chart of heights',
    origin: 'All universes',
    universe: 'starhood',
    color: '#ffe3b8',
    description:
      'Every people with a body, of every series, on one floor and to one scale. A solid line marks a height that the books or their readers give, and a dashed one our own estimate.',
    aliases: 'species size tall short compare people peoples',
    links: peopled.map((universe) => ({ to: aboutPage(universe), as: 'see also' as const })),
    source: { chart: 'heights' },
  }),
  entry({
    id: 'chart/sizes',
    name: 'Ships to scale',
    category: 'Overviews',
    type: 'Chart of sizes',
    origin: 'All universes',
    universe: 'starhood',
    color: '#83e8ff',
    description: 'Ships of all the books and of Starhood on one scale, from a dropship to a battle platform.',
    aliases: 'ship size compare length silhouettes biggest smallest',
    source: { chart: 'sizes' },
  }),
];

const order = new Map(categories.map((c, i) => [c, i]));
export const encyclopedia: Entry[] = [
  ...pages,
  ...introductions,
  ...charts,
].sort((a, b) => order.get(a.category)! - order.get(b.category)!);
/** Those with a page. A universe that waits for its author can leave a kind empty. */
export const listed = categories.filter((c) => encyclopedia.some((e) => e.category === c));
const byId = new Map(encyclopedia.map((e) => [e.id, e]));
export const entryOf = (id: string) => byId.get(id);

// A link is written once, on one page. The page it leads to shows it too, in
// its own words: a station is "operated by" a company, which "operates" it.
export type Tie = { entry: Entry; note?: string; book?: number };
export type Ties = { as: string; ties: Tie[] };
const inward = new Map<string, { from: Entry; as: Relation; note?: string; book?: number }[]>();
for (const from of encyclopedia)
  for (const { to, as, note, book } of from.links) {
    const list = inward.get(to) ?? [];
    list.push({ from, as, note, book });
    inward.set(to, list);
  }
// The order the groups are shown in: who they belong to, then what they have.
const relations = [...new Set(Object.entries(reverse).flat())];

export function related(page: Entry): Ties[] {
  const groups = new Map<string, Map<string, Tie>>();
  const add = (as: string, tie: Tie) => {
    if (tie.entry === page) return;
    const group = groups.get(as) ?? new Map<string, Tie>();
    // Told twice, the link that has something to add wins.
    if (!group.get(tie.entry.id)?.note) group.set(tie.entry.id, tie);
    groups.set(as, group);
  };
  for (const { to, as, note, book } of page.links) {
    const there = byId.get(to);
    if (there) add(as, { entry: there, note, book });
  }
  for (const { from, as, note, book } of inward.get(page.id) ?? []) add(reverse[as], { entry: from, note, book });
  return relations.flatMap((as) => {
    const group = groups.get(as);
    return group ? [{ as, ties: [...group.values()] }] : [];
  });
}

// Pages worth opening first, for a reader who came to look round.
export const showcase = [
  'aurora',
  'dutchman-1',
  'tns-thanatos',
  'species/jeraptha',
  'org/halden',
  'org/pirates',
  'ton-emora',
  'species/tns-urakari',
];
