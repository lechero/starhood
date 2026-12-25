import type { Named, Universe } from '~/data/encyclopedia/page';
import { covered, universes, type Reading } from '../lib/encyclopedia/universes';
import { encyclopedia, type Category, type Entry } from './encyclopedia';

// Words without case, accents or punctuation: "Ta’Akar" and "ta akar" meet.
const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9.]+/g, ' ')
    // Many people type the British spelling, and the pages have the American one.
    .replace(/(arm|col|fav|harb|hon|lab|neighb|rum)our/g, '$1or')
    .replace(/(organ|civil|recogn)is/g, '$1iz')
    .replace(/defence/g, 'defense')
    .replace(/metre/g, 'meter')
    .replace(/centre/g, 'center')
    .replace(/\bgrey/g, 'gray')
    .trim();
const words = (text: string) => plain(text).split(' ').filter(Boolean);

// Whether two words differ by no more than `most` slips: a letter too many, one
// too few, a wrong one, or two that changed places.
export function near(a: string, b: string, most: number) {
  if (Math.abs(a.length - b.length) > most) return false;
  let before: number[] = [],
    last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2] + 1);
      row.push(cost);
    }
    if (Math.min(...row) > most) return false;
    before = last;
    last = row;
  }
  return last[b.length] <= most;
}
const slips = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

// How well one word asked for fits a text: a whole word, the start of one, a
// piece of one, or a word with a slip in it.
function fit(word: string, there: string[]) {
  let best = 0;
  for (const other of there) {
    if (other === word) return 1;
    if (other.startsWith(word)) best = Math.max(best, 0.86);
    else if (word.length > 2 && other.includes(word)) best = Math.max(best, 0.55);
    else if (best < 0.45 && slips(word) && near(word, other.slice(0, word.length + 1), slips(word))) best = 0.45;
    else if (best < 0.45 && slips(word) && near(word, other, slips(word))) best = 0.45;
  }
  return best;
}

type Card = { entry: Entry; name: string[]; bare: string[]; also: string[]; about: string[]; text: string[]; names: { named: Named; words: string[]; book?: number }[] };
// Nobody types the letters before a ship's name.
const prefix = /^(ues|uns|eas|mcs|ev) (?=[a-z])/;
const cards: Card[] = encyclopedia.map((entry) => ({
  entry,
  name: words(entry.name),
  bare: plain(entry.name).replace(prefix, '').split(' '),
  also: words(entry.aliases ?? ''),
  about: words([entry.type, entry.origin, entry.category, universes[entry.universe].name].join(' ')),
  text: [],
  names: entry.named.flatMap(({ list, book }) =>
    list.map((named) => ({
      named,
      words: words([named.name, ...(named.also ?? [])].join(' ')),
      book: Math.max(book ?? 0, named.book ?? 0) || undefined,
    })),
  ),
}));
// The long texts are cut into words once, when somebody searches.
const texts = new WeakMap<Card, { words: string[]; book?: number }[]>();
function textOf(card: Card) {
  let known = texts.get(card);
  if (!known) {
    const { description, facts, sections } = card.entry;
    known = [
      { words: words(description) },
      ...facts.map((f) => ({ words: words(`${f.label} ${f.value}`), book: f.book })),
      ...sections.map((s) => ({ words: words([s.title, ...s.text].join(' ')), book: s.book })),
    ];
    texts.set(card, known);
  }
  return known;
}

export type Filter = { category?: Category; universe?: Universe; origin?: string };
export type Found = { entry: Entry; score: number; named?: Named };

// A piece of a word in a long text means little, so only whole words and the
// starts of words count there.
const spoken = (word: string, there: string[]) =>
  there.some((w) => w === word) ? 1 : word.length > 2 && there.some((w) => w.startsWith(word)) ? 0.7 : 0;

// Without a reading setting, nothing is covered.
export function find(query: string, filter: Filter = {}, reading?: Reading): Found[] {
  const asked = words(query);
  const found: Found[] = [];
  for (const [place, card] of cards.entries()) {
    const { entry } = card;
    if (filter.category && entry.category !== filter.category) continue;
    if (filter.universe && entry.universe !== filter.universe) continue;
    if (filter.origin && entry.origin !== filter.origin) continue;
    if (!asked.length) {
      found.push({ entry, score: 0 });
      continue;
    }
    const open = (part: { book?: number }) => !reading || !covered(part.book, entry.universe, reading);
    if (!open(entry)) continue;
    let score = 0,
      named: Named | undefined,
      whole = true;
    // A ship by name may be on the page of her class. All the words must be hers.
    let best = 0;
    for (const n of card.names) {
      if (!open(n)) continue;
      const fits = asked.map((w) => fit(w, n.words));
      if (fits.some((f) => !f)) continue;
      const sum = fits.reduce((a, b) => a + b, 0) / fits.length;
      const exact = n.words.length === asked.length ? 1.1 : 1;
      if (sum * exact > best) {
        best = sum * exact;
        named = n.named;
      }
    }
    for (const word of asked) {
      const name = fit(word, card.name),
        also = fit(word, card.also),
        about = fit(word, card.about);
      let value = Math.max(name * 100, also * 74, about * 46);
      if (value < 20)
        value = Math.max(value, ...textOf(card).map((t) => (open(t) ? spoken(word, t.words) * 16 : 0)));
      if (!value) whole = false;
      score += value;
    }
    score = whole ? score / asked.length : 0;
    // The name and nothing but the name comes before a longer one.
    if (score) {
      const all = asked.join(' ');
      if (card.name.join(' ') === all || card.bare.join(' ') === all) score += 60;
      else if (card.bare.length === asked.length && asked.every((w) => fit(w, card.bare))) score += 20;
      else if (card.name.join(' ').startsWith(all)) score += 14;
    }
    // People ask for a ship or a company more often than for one yard of many.
    if (entry.category === 'Stations') score *= 0.8;
    if (best * 88 > score) found.push({ entry, score: best * 88, named });
    else if (score) found.push({ entry, score });
    if (found.at(-1)?.entry === entry) found.at(-1)!.score -= place * 1e-4;
  }
  return asked.length ? found.sort((a, b) => b.score - a.score) : found;
}

export const searchEntries = (query: string, category?: Category) => find(query, { category }).map((f) => f.entry);
