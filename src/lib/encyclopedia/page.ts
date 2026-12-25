// What a page of the encyclopedia can say beside its picture, and the rules
// for it: which universe it belongs to, how sure each fact is, which pages it
// leads to, and what stays covered until a reader asks. Plain data only, so
// that lists and tests need no 3D code.

/** What a page is about, and the heading it is listed under. */
export const kinds = {
  ship: 'Ships',
  craft: 'Small craft',
  ordnance: 'Ordnance',
  part: 'Parts',
  station: 'Stations',
  outpost: 'Outposts',
  world: 'Worlds',
  species: 'Species',
  organization: 'Factions',
  technology: 'Technology',
  battle: 'Battles',
  guide: 'Guides',
} as const;
export type Kind = keyof typeof kinds;
export const kindIds = Object.keys(kinds) as Kind[];

// ── Universes ───────────────────────────────────────────────────────────

export type Credit = { author: string; about: string; links: { label: string; url: string }[]; page?: string };
type Setting = {
  name: string;
  /** A borrowed universe names its author on every page. */
  credit?: Credit;
  /** The books in order. */
  books?: readonly string[];
  /** How many of them we take a new reader to have finished. */
  finished?: number;
  /** Shown only while we work on it. It opens when its author has said yes. */
  waiting?: true;
  /** What a wiki is worth in this universe, where it is not written by readers. */
  wiki?: { name: string; text: string };
};
export const universes = {
  starhood: { name: 'Starhood' },
  frontiers: {
    name: 'Frontiers Saga',
    credit: {
      author: 'Ryk Brown',
      about: 'A fan work. The models are our own, measured from his published sheets where there are any.',
      links: [{ label: 'The Frontiers Saga', url: 'https://frontierssaga.com/' }],
    },
  },
  'new-species': {
    name: 'The New Species',
    credit: {
      author: 'u/itsdirector',
      about: 'A fan work. The models, figures and emblems are our own designs.',
      links: [{ label: 'The story, read by SciFi Stories', url: 'https://www.youtube.com/watch?v=yj2UNaKKjQw' }],
      page: 'guide/tns-credits',
    },
    books: ['The New Species', 'The New Threat'],
    // The ending of book one is what most of this universe gives away.
    finished: 0,
  },
  'black-ship': {
    name: 'The Black Ship',
    credit: {
      author: 'u/EkhidnaWritez',
      about: 'A fan work, and not official. The models are our own, built to the sizes the author has published.',
      links: [
        { label: 'The story, read by SciFi Stories', url: 'https://www.youtube.com/watch?v=YWEGUfIptxI' },
        { label: 'The author on Ko-fi', url: 'https://ko-fi.com/ekhidnawritez' },
        { label: 'The writers’ own wiki, CC BY-SA', url: 'https://tbsu.fandom.com' },
      ],
      page: 'guide/tbs-credits',
    },
    books: ['Book one', 'Book two', 'Book three', 'the later books'],
    finished: 0,
    waiting: true,
    wiki: { name: 'Wiki', text: 'The writers’ own wiki says so.' },
  },
  real: { name: 'Real' },
} as const satisfies Record<string, Setting>;
export type Universe = keyof typeof universes;
export const settingOf = (universe: Universe): Setting => universes[universe];
/** Whether visitors see a universe. One that waits for its author shows on our own machines only. */
export const isOpen = (universe: Universe, working: boolean = !!import.meta.env?.DEV) =>
  working || !settingOf(universe).waiting;
export const universeIds = (Object.keys(universes) as Universe[]).filter((id) => isOpen(id));

// ── Facts ───────────────────────────────────────────────────────────────

/** How sure a fact is. The first five are the levels of the Aurora pages. */
export const levels = {
  official: { name: 'Stated', text: 'The source says so.' },
  author: { name: 'Author', text: 'The author told readers outside the book.' },
  wiki: { name: 'Fan wiki', text: 'Readers wrote it down. We have not checked it.' },
  measured: { name: 'Measured', text: 'We measured it on a published drawing.' },
  worked: { name: 'Worked out', text: 'The source compares things, and we worked the figure out from that.' },
  ours: { name: 'Ours', text: 'The source is silent, so we made it up.' },
} as const;
export type Level = keyof typeof levels;
/** A level in the words of one universe. */
export const levelIn = (universe: Universe, level: Level): { name: string; text: string } =>
  (level === 'wiki' && settingOf(universe).wiki) || levels[level];

export type Fact = {
  label: string;
  /** A number stays a number, so that pages can be compared. */
  value: string | number;
  unit?: string;
  level: Level;
  /** Where the source says it: chapter and time. */
  at?: string;
  spoils?: number;
};
export const factText = ({ value, unit }: Pick<Fact, 'value' | 'unit'>) =>
  (typeof value === 'number' ? value.toLocaleString('en-US') : value) + (unit ? ' ' + unit : '');

/** A few paragraphs under a heading. An empty line starts a new paragraph. */
export type Section = { title: string; text: string; spoils?: number };

// ── Links ───────────────────────────────────────────────────────────────

/** What one page is to another: the heading on its own page, and on the other one. */
export const relations = {
  serves: ['Faction', 'Fleet'],
  'member of': ['Faction', 'Species'],
  'crewed by': ['Crew', 'Ships they crew'],
  carries: ['Carries', 'Carried by'],
  'standard on': ['Standard on', 'Weapons and parts'],
  'sister of': ['Sister ships', 'Sister ships'],
  'built by': ['Built by', 'Builds'],
  'based at': ['Based at', 'Based here'],
  'ally of': ['Friends', 'Friends'],
  'rival of': ['Rivals', 'Rivals'],
  'see also': ['See also', 'See also'],
} as const;
export type Relation = keyof typeof relations;
export type Link = { to: string; as: Relation };

type Linked = { id: string; links?: readonly Link[] };
/** Every link is written once. This gives both ends of each, by page and by heading. */
export function linkIndex(pages: readonly Linked[]): Map<string, Map<string, string[]>> {
  const index = new Map<string, Map<string, string[]>>();
  const add = (from: string, heading: string, to: string) => {
    let headings = index.get(from);
    if (!headings) index.set(from, (headings = new Map()));
    const list = headings.get(heading);
    if (!list) headings.set(heading, [to]);
    else if (!list.includes(to)) list.push(to);
  };
  for (const { id, links } of pages)
    for (const { to, as } of links ?? []) {
      add(id, relations[as][0], to);
      add(to, relations[as][1], id);
    }
  return index;
}

// ── Spoilers ────────────────────────────────────────────────────────────

/** Books finished, by universe, as the reader told us. */
export type Reading = Partial<Record<Universe, number>>;
export const finished = (universe: Universe, reading: Reading) =>
  reading[universe] ?? settingOf(universe).finished ?? 0;
/** `spoils` is the number of the book that something gives away. It stays
 * covered until the reader has finished that book. */
export const covered = (spoils: number | undefined, universe: Universe, reading: Reading) =>
  spoils !== undefined && spoils > finished(universe, reading);
export const parseReading = (text: string | null): Reading => {
  try {
    const saved: unknown = JSON.parse(text ?? '{}');
    if (!saved || typeof saved !== 'object') return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([id, books]) => universeIds.includes(id as Universe) && Number.isInteger(books) && books >= 0,
      ),
    );
  } catch {
    return {};
  }
};
/** The name of a page that would be a spoiler by itself. */
export const lateDiscovery = 'A late discovery';
