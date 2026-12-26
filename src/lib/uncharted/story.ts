import { note } from './money';
import { chapters, type Chapter, type Order } from './story-script';
import { cr, dayOf, daysOf, type Game, type LedgerKind } from './types';

/** The chapter the story stands at, or nothing once it is left. */
export const chapterOf = (game: Game): Chapter | undefined =>
  game.story ? chapters[Math.min(game.story.chapter, chapters.length) - 1] : undefined;

export interface OrderRow extends Order {
  done: boolean;
  skipped: boolean;
}
/** The orders of the chapter as a board shows them. */
export function orders(game: Game): OrderRow[] {
  const chapter = chapterOf(game);
  if (!chapter || !game.story) return [];
  return chapter.orders.map((o) => {
    const done = game.story!.done.includes(chapter.n + ':' + o.id);
    return { ...o, done, skipped: !done && !!o.moot?.(game) };
  });
}
/** The first order still to do: what the Port board names as the next step. */
export const nextOrder = (game: Game) => orders(game).find((o) => !o.done && !o.skipped);

/** Tick off what the game shows done, and turn the page when a chapter is through. */
export function advanceStory(game: Game): Game {
  let next = game;
  for (let guard = 0; guard < chapters.length; guard++) {
    const story = next.story;
    const chapter = chapterOf(next);
    if (!story || !chapter) return next;
    const met = chapter.orders.filter((o) => !story.done.includes(chapter.n + ':' + o.id) && o.met(next)).map((o) => chapter.n + ':' + o.id);
    if (met.length) next = { ...next, story: { ...story, done: [...story.done, ...met] } };
    const through = chapter.orders.every((o) => next.story!.done.includes(chapter.n + ':' + o.id) || o.moot?.(next));
    // The last chapter has no end.
    if (!through || chapter.n >= chapters.length) return next;
    next = note({ ...next, story: { ...next.story!, chapter: chapter.n + 1 } }, 'Chapter ' + (chapter.n + 1) + ': ' + chapters[chapter.n].title + '.');
  }
  return next;
}

/** The card that waits to be read: a chapter's, or the ending after the fifth. */
export function unread(game: Game) {
  const story = game.story;
  if (!story) return undefined;
  if (story.chapter >= 6 && !story.ended) return { kind: 'ending' as const, ...ending(game) };
  if (story.read < story.chapter) return { kind: 'chapter' as const, chapter: chapterOf(game)! };
}
export function readCard(game: Game): Game {
  const story = game.story;
  if (!story) return game;
  if (story.chapter >= 6 && !story.ended) return { ...game, story: { ...story, ended: true } };
  return { ...game, story: { ...story, read: story.chapter } };
}
/** Leave the story. The flight, the purse and the claims stay as they are. */
export const leaveStory = (game: Game): Game => ({ ...game, story: null });

const costs: LedgerKind[] = ['Fuel', 'Provisions', 'Wages', 'Berth', 'Repair', 'Refit', 'Toll'];
/** What it cost, what she earned and how many days: the card after the first claim. */
export function ending(game: Game) {
  const spent = -game.ledger.filter((r) => costs.includes(r.kind) && r.amount < 0).reduce((n, r) => n + r.amount, 0);
  const earned = game.ledger.filter((r) => r.amount > 0).reduce((n, r) => n + r.amount, 0);
  const days = dayOf(game.at - (game.story?.began ?? 0));
  return {
    days,
    spent,
    earned,
    purse: game.purse,
    text:
      'It took ' + daysOf(days) + '. Fuel, stores, wages, berths and the yard came to ' + cr(spent) + '. She has earned ' + cr(earned) +
      ', and the purse stands at ' + cr(game.purse) + ' against the ' + cr(game.story?.purse ?? 0) + ' you began with. The paper says the ground is yours. From here the orders are your own.',
  };
}
