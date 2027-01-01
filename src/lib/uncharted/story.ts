import { peopleIn } from './bays';
import { worth } from './company';
import { berthFee } from './harbour';
import { LEDGER_ROWS, note } from './money';
import { ringBook, ringClosed } from './ring-orders';
import { chapters, type Chapter, type Order } from './story-script';
import { cr, dayOf, daysOf, type Game, type StoryState } from './types';

/** The telling the chapter numbers belong to. The first had six chapters: prospecting and the base came in between with the second. */
export const SCRIPT = 2;
/** A story begun under the first telling, carried over: its last chapter is the eighth now, and the sixth is new to it. */
export function retold(story: StoryState): StoryState {
  if (story.script === SCRIPT) return story;
  if (story.chapter < 6) return { ...story, script: SCRIPT };
  return { ...story, script: SCRIPT, chapter: 6, read: Math.min(story.read, 5), done: story.done.map((id) => (id.startsWith('6:') ? '8:' + id.slice(2) : id)) };
}

/** The chapter the story stands at, or nothing once it is left. */
export function chapterOf(game: Game): Chapter | undefined {
  const chapter = game.story ? chapters[Math.min(game.story.chapter, chapters.length) - 1] : undefined;
  return chapter?.other?.when(game) ? { ...chapter, where: chapter.other.where, card: chapter.other.card } : chapter;
}

export interface OrderRow extends Order {
  done: boolean;
  skipped: boolean;
}
/** The orders of the chapter as a board shows them. */
export function orders(game: Game): OrderRow[] {
  const chapter = chapterOf(game);
  if (!chapter || !game.story) return [];
  const row = (n: number) => (o: Order): OrderRow => {
    const done = game.story!.done.includes(n + ':' + o.id);
    return { ...o, done, skipped: !done && !!o.moot?.(game) };
  };
  // What was left open in the chapters before comes after the orders of this one.
  const open = chapters.slice(0, chapter.n - 1).flatMap((c) => c.orders.filter((o) => o.side).map(row(c.n)).filter((o) => !o.done && !o.skipped));
  const own = chapter.orders.map(row(chapter.n));
  return [...own.filter((o) => !o.side), ...own.filter((o) => o.side), ...open];
}
/** The first unfinished order on the Story board. */
export const nextOrder = (game: Game) => orders(game).find((o) => !o.done && !o.skipped);

/** Pip’s first report: until the captain has been ashore, or signed for something. With a course laid the fee is what is in the way. */
export function firstBriefing(game: Game, destination?: string): { hint: string; door: 'jobs' | 'harbour' } | undefined {
  if (game.story?.chapter !== 1 || !game.story.read || game.call?.town !== 'highport' || game.tally.casts) return;
  if (destination && !game.call.berthPaid && !game.tally.ashore)
    return { hint: `Before we head for ${destination}: we owe Highport’s harbour office ${cr(berthFee(game, 'highport'))} in docking fees.`, door: 'harbour' };
  if (destination || game.jobs.length || game.taken.length) return;
  return { hint: 'Two jobs for the Moon are waiting on Highport’s board, Captain. We have room for both.', door: 'jobs' };
}

/**
 * Tick off what the game shows done, and turn the page when a chapter is
 * through. `bound` is the world she is under way to: a captain who flies
 * straight to Mars or the belt goes on with the chapter of that crossing, and
 * is not held to the ports she left out.
 */
export function advanceStory(game: Game, bound?: string): Game {
  const next = turnPages(game, bound);
  const n = next.story?.chapter;
  return n && n !== game.story?.chapter ? note(next, 'Chapter ' + n + ': ' + chapters[n - 1].title + '.') : next;
}
function turnPages(game: Game, bound?: string): Game {
  let next = game;
  for (let guard = 0; guard < chapters.length; guard++) {
    const story = next.story;
    const chapter = chapterOf(next);
    if (!story || !chapter) return next;
    const met = chapters.slice(0, chapter.n).flatMap((c) => c.orders.filter((o) => (c.n === chapter.n || o.side) && !story.done.includes(c.n + ':' + o.id) && o.met(next)).map((o) => c.n + ':' + o.id));
    if (met.length) next = { ...next, story: { ...story, done: [...story.done, ...met] } };
    const through = chapter.orders.every((o) => o.side || next.story!.done.includes(chapter.n + ':' + o.id) || o.moot?.(next, bound));
    // The last chapter has no end.
    if (!through || chapter.n >= chapters.length) return next;
    next = { ...next, story: { ...next.story!, chapter: chapter.n + 1 } };
  }
  return next;
}

/** The card that waits to be read: a chapter's, the sum after the fifth, or the last page. */
export function unread(game: Game) {
  const story = game.story;
  if (!story) return undefined;
  if (story.chapter >= 6 && !story.ended) return { kind: 'ending' as const, ...ending(game) };
  if (story.read < story.chapter) return { kind: 'chapter' as const, chapter: chapterOf(game)! };
  if (story.chapter === chapters.length && ringClosed(game) && !story.whole) return { kind: 'finale' as const, ...finale(game) };
}
export function readCard(game: Game): Game {
  const story = game.story;
  if (!story) return game;
  if (story.chapter >= 6 && !story.ended) return { ...game, story: { ...story, ended: true } };
  if (story.read >= story.chapter && ringClosed(game)) return { ...game, story: { ...story, whole: true } };
  return { ...game, story: { ...story, read: story.chapter } };
}
/** Leave the story. The flight, the purse and the claims stay as they are. */
export const leaveStory = (game: Game): Game => ({ ...game, story: null });

/** What it cost, what she earned and how many days: the card after the first claim. */
export function ending(game: Game) {
  let spent = 0;
  let earned = 0;
  for (const { amount } of game.ledger) {
    if (amount < 0) spent -= amount;
    else earned += amount;
  }
  const scope = game.ledger.length >= LEDGER_ROWS ? 'The last ' + LEDGER_ROWS + ' entries show ' : 'The ledger shows ';
  const days = dayOf(game.at - (game.story?.began ?? 0));
  return {
    days,
    spent,
    earned,
    purse: game.purse,
    text:
      'It took ' + daysOf(days) + '. ' + scope + cr(earned) + ' in and ' + cr(spent) + ' out. The purse stands at ' + cr(game.purse) +
      ' against the ' + cr(game.story?.purse ?? 0) + ' you began with. I’ve logged our first ore sale, Captain. The ground is yours.',
  };
}

/** The last page: what stands out there now, and who lives in it. */
export function finale(game: Game) {
  const days = dayOf(game.at - (game.story?.began ?? 0)), ships = (game.oldShips?.length ?? 0) + 1;
  const people = game.deeds.reduce((n, d) => n + peopleIn(d, game.at), 0);
  return {
    days,
    text:
      'The last plate went in this morning. I watched it on every camera we have.\n\n' +
      'You came with ' + cr(game.story?.purse ?? 0) + ' and other people’s boxes. That was ' + daysOf(days) + ' ago. ' +
      (game.company?.name ?? 'The company') + ' flies ' + ships + (ships === 1 ? ' ship, ' : ' ships, ') + (people ? people + ' people live in rocks we lit, ' : '') +
      'and ' + ringBook(game).pods.toLocaleString('en-US') + ' pods we made ourselves hold the Ring together. The bank puts it all at ' + cr(worth(game)) + '.\n\n' +
      'The walk round takes four months. Your aunt would have asked who pays for the shoes. I thought we might.\n\nThere are still rocks nobody has looked at, Captain.',
  };
}
