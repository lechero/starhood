import type { Fact, Source } from './page';

// Every universe has one page about itself, at about/<universe>, for a reader
// who knows none of the names. All of them have the same headings in the same
// order: src/engine/encyclopedia-introduction.ts puts them together, and adds
// what it can read from the pages and from the table of universes.
export type Introduction = {
  name: string;
  /** One or two sentences. */
  summary: string;
  /** What it is about. */
  about: string[];
  /** Where to begin: why these pages, and their ids in order. */
  begin: { text: string[]; pages: string[] };
  /** Charts and lists of the whole universe. */
  overviews?: string[];
  /** Whose it is. Our own universe has none. */
  whose?: string[];
  /** What is ours. */
  ours: string[];
  /** How sure we are, after the marks have been explained. */
  sure?: string[];
  /** What stays covered, beyond what the page says for every series. */
  covered?: string[];
  facts?: Fact[];
  aliases?: string[];
  /** Places to read on, beyond the links that stand on every page of the series. */
  sources?: Source[];
};
