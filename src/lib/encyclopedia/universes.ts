// The universes of the encyclopedia, whose they are, and how far a reader has
// come in the books of each. What a page says is in src/data/encyclopedia/page.ts.
// Plain data only, so that lists and tests need no 3D code.
import type { Tier } from '../../data/encyclopedia/page';

/** `tier` is how sure a fact from there is. Without one, the story itself says it. */
export type Credit = { author: string; about: string; links: { label: string; url: string; tier?: Tier }[] };
type Setting = {
  name: string;
  short: string;
  color: number;
  /** A borrowed universe names its author on every page. */
  credit?: Credit;
  /** The books in order. A story between two books has a number between theirs. */
  books?: readonly (readonly [number: number, title: string])[];
  /** How many of them we take a new reader to have finished. */
  finished?: number;
  /** Shown only while we work on it. It opens when its author has said yes. */
  waiting?: true;
  /** The mark for a wiki that readers did not write. */
  wiki?: { mark: string; note: string };
};
export const universes = {
  starhood: { name: 'Starhood', short: 'Starhood', color: 0x8be4ff },
  frontiers: {
    name: 'The Frontiers Saga',
    short: 'Frontiers',
    color: 0xffb27a,
    credit: {
      author: 'Ryk Brown',
      about: 'A fan work. The models are our own, measured from his published sheets where there are any.',
      links: [{ label: 'The Frontiers Saga website', url: 'https://frontierssaga.com/', tier: 'author' }],
    },
  },
  exforce: {
    name: 'Expeditionary Force',
    short: 'ExForce',
    color: 0xb9f27c,
    credit: {
      author: 'Craig Alanson',
      about: 'A fan work. The models, figures and emblems are our own designs.',
      links: [{ label: 'Craig Alanson’s website', url: 'https://www.craigalanson.com/', tier: 'author' }],
    },
    books: [
      [1, 'Columbus Day'],
      [2, 'SpecOps'],
      [3, 'Paradise'],
      [3.5, 'Trouble on Paradise'],
      [4, 'Black Ops'],
      [5, 'Zero Hour'],
      [6, 'Mavericks'],
      [7, 'Renegades'],
      [7.5, 'Homefront'],
      [8, 'Armageddon'],
      [8.5, 'Deathtrap'],
      [9, 'Valkyrie'],
      [9.5, 'Freefall'],
      [10, 'Critical Mass'],
      [11, 'Brushfire'],
      [12, 'Breakaway'],
      [13, 'Fallout'],
      [14, 'Match Game'],
      [15, 'Failure Mode'],
      [16, 'Aftermath'],
      [17, 'Task Force Hammer'],
      [18, 'Gateway'],
      [19, 'Ground State'],
      [20, 'Last Ride'],
    ],
    finished: 1,
  },
  'new-species': {
    name: 'The New Species',
    short: 'New Species',
    color: 0xd9a8ff,
    credit: {
      author: 'u/itsdirector',
      about: 'A fan work. The models, figures and emblems are our own designs.',
      links: [{ label: 'The story, read by SciFi Stories', url: 'https://www.youtube.com/watch?v=yj2UNaKKjQw' }],
    },
    books: [
      [1, 'The New Species'],
      [2, 'The New Threat'],
    ],
    // The ending of book one is what most of this universe gives away.
    finished: 0,
  },
  'black-ship': {
    name: 'The Black Ship',
    short: 'Black Ship',
    color: 0xff9ba3,
    credit: {
      author: 'u/EkhidnaWritez',
      about: 'A fan work, and not official. The models are our own, built to the sizes the author has published.',
      links: [
        { label: 'The story, read by SciFi Stories', url: 'https://www.youtube.com/watch?v=YWEGUfIptxI' },
        { label: 'The author on Ko-fi', url: 'https://ko-fi.com/ekhidnawritez', tier: 'author' },
        { label: 'The writers’ own wiki, CC BY-SA', url: 'https://tbsu.fandom.com', tier: 'wiki' },
      ],
    },
    books: [
      [1, 'Book one'],
      [2, 'Book two'],
      [3, 'Book three'],
      [4, 'The later books'],
    ],
    finished: 0,
    waiting: true,
    wiki: { mark: 'Wiki', note: 'From the writers’ own wiki.' },
  },
} as const satisfies Record<string, Setting>;
export type Universe = keyof typeof universes;
export const settingOf = (universe: Universe): Setting => universes[universe];
/** The page about a universe: what it is, whose it is and where to begin. */
export const aboutPage = (universe: Universe) => 'about/' + universe;
const titleOf = (universe: Universe, book: number) => settingOf(universe).books?.find(([n]) => n === book)?.[1] ?? '';
/** Which book, by its number. Some have no other name than that: "Book two", "The later books". */
export const bookNumber = (universe: Universe, book: number) =>
  /\bbooks?\b/i.test(titleOf(universe, book)) ? titleOf(universe, book) : 'Book ' + book;
/** The name of a book inside a sentence. */
export const bookName = (universe: Universe, book: number) =>
  (titleOf(universe, book) || 'Book ' + book).replace(/^The /, 'the ');
/** Whether visitors see a universe. One that waits for its author shows on our own machines only. */
export const isOpen = (universe: Universe, working: boolean = !!import.meta.env?.DEV) =>
  working || !settingOf(universe).waiting;
export const universeIds = (Object.keys(universes) as Universe[]).filter((id) => isOpen(id));
/** The universes that have something to give away. */
export const serials = universeIds.filter((id) => settingOf(id).books);

// ── Spoilers ────────────────────────────────────────────────────────────

/** The last book the reader has finished, by universe, as the reader told us. */
export type Reading = Partial<Record<Universe, number>>;
/** For a reader who wants to see it all. */
export const everything = 99;
export const finished = (universe: Universe, reading: Reading) =>
  reading[universe] ?? settingOf(universe).finished ?? 0;
/** `book` is the number of the book that something gives away. It stays
 * covered until the reader has finished that book. */
export const covered = (book: number | undefined, universe: Universe, reading: Reading) =>
  book !== undefined && book > finished(universe, reading);
export const parseReading = (text: string | null): Reading => {
  try {
    const saved: unknown = JSON.parse(text ?? '{}');
    if (!saved || typeof saved !== 'object') return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([id, book]) =>
          serials.includes(id as Universe) &&
          (book === 0 || book === everything || settingOf(id as Universe).books!.some(([n]) => n === book)),
      ),
    );
  } catch {
    return {};
  }
};
