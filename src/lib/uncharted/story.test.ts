import { describe, expect, it } from 'vitest';
import { cameAboard, stoodIn, tick, wentAshore } from './game';
import { stow } from './goods';
import { payBerth, payCrew } from './harbour';
import { accept, firstOffers } from './jobs';
import { book, LEDGER_ROWS } from './money';
import { readGame } from './save';
import { advanceStory, chapterOf, ending, firstBriefing, leaveStory, nextOrder, orders, readCard, unread } from './story';
import { chapters } from './story-script';
import { facts, lying, ok, sailTo } from './test-kit';
import { DAY, type Game } from './types';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('U13: the story', () => {
  it('opens with a short introduction, then cards of 35 to 75 words and actionable orders', () => {
    expect(chapters.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    for (const chapter of chapters) {
      expect(words(chapter.card), 'chapter ' + chapter.n).toBeGreaterThanOrEqual(chapter.n <= 2 ? 20 : 35);
      expect(words(chapter.card), 'chapter ' + chapter.n).toBeLessThanOrEqual(chapter.n === 1 ? 40 : chapter.n === 2 ? 55 : 75);
      expect(chapter.orders.length).toBeGreaterThan(0);
      for (const order of chapter.orders) {
        expect(order.text.length).toBeGreaterThan(5);
        expect(order.hint.length).toBeGreaterThan(10);
      }
      expect(new Set(chapter.orders.map((o) => o.id)).size).toBe(chapter.orders.length);
    }
  });
  it('lets Pip brief the captain aboard without taking them ashore or charging the berth', () => {
    const start = lying();
    expect(chapters[0].card).toMatch(/bought Windfall/);
    expect(chapters[0].card).not.toMatch(/ashore/);
    expect(firstBriefing(start)).toBeUndefined();
    const aboard = readCard(start);
    expect(unread(aboard)).toBeUndefined();
    expect(aboard.purse).toBe(start.purse);
    expect(nextOrder(aboard)?.id).toBe('ashore');
    // Work first: the fee waits for the one bill, unless a course is laid and it is all that is in the way.
    expect(firstBriefing(aboard)).toEqual({ door: 'jobs', hint: expect.stringContaining('Two jobs for the Moon') });
    expect(firstBriefing(aboard, 'Meridian 08')).toEqual({ door: 'harbour', hint: expect.stringMatching(/Meridian 08.*30 cr/) });
    expect(firstBriefing({ ...aboard, crew: [] }, 'Defender')?.hint).toContain('60 cr');
    expect(firstBriefing(ok(payBerth(aboard)), 'Defender')).toBeUndefined();
    expect(firstBriefing(readGame(JSON.parse(JSON.stringify(aboard)))!)).toEqual(firstBriefing(aboard));
    expect(firstBriefing(leaveStory(aboard))).toBeUndefined();
    expect(firstBriefing(readCard(lying('shackleton')))).toBeUndefined();
    // Ashore and back with nothing signed: the two jobs still wait. Once she has signed, the next step is another.
    const shore = wentAshore(aboard);
    expect(nextOrder(shore)?.id).toBe('moon-job');
    expect(firstBriefing(cameAboard(shore))?.door).toBe('jobs');
    const signed = ok(accept(shore, firstOffers.find((o) => o.id === 'first-machinery')!));
    expect(firstBriefing(cameAboard(signed))).toBeUndefined();
  });
  it('keeps every card to 100 words, so it reads aloud in under 40 seconds', () => {
    // Why 100: a card is read aloud at 150 words a minute, and 40 seconds of that is 100 words.
    // A card that grows past it is cut, not read faster.
    const ALOUD_WORDS = 100;
    for (const chapter of chapters) for (const card of [chapter.card, ...(chapter.other ? [chapter.other.card] : [])])
      expect(words(card), 'chapter ' + chapter.n + ': ' + chapter.title).toBeLessThanOrEqual(ALOUD_WORDS);
    // The ending is read the same way, so it keeps to the same length.
    expect(words(ending(lying('occator')).text)).toBeLessThanOrEqual(ALOUD_WORDS);
  });
  it('names no fixed number of days for a crossing: the days follow the calendar', () => {
    for (const chapter of chapters)
      for (const text of [chapter.card, ...chapter.orders.flatMap((o) => [o.text, o.hint])])
        expect(text, 'chapter ' + chapter.n).not.toMatch(/(twenty|thirty|forty|\b\d\d) days (out|from)|About \d+ days/);
  });
  it('ticks an order off when the game shows it done, once, and a reload keeps it', () => {
    const game = lying('highport');
    expect(chapterOf(game)?.n).toBe(1);
    expect(advanceStory(game)).toEqual(game);
    const moved = advanceStory(advanceStory(wentAshore(game)));
    expect(readGame(JSON.parse(JSON.stringify(moved)))!.story).toEqual(moved.story);
    expect(new Set(moved.story!.done).size).toBe(moved.story!.done.length);
  });
  it('turns the page when a chapter is through, and shows its card until it is read', () => {
    const at2: Game = { ...lying('highport'), story: { chapter: 2, done: [], began: 0, read: 1, purse: 2_500 } };
    expect(unread(at2)).toMatchObject({ kind: 'chapter', chapter: { n: 2 } });
    expect(unread(readCard(at2))).toBeUndefined();
    expect(nextOrder(at2)?.id).toBe('reach-moon');
    // Reach the Moon, hand over a job, pay the crew: chapter 3.
    let game = sailTo(ok(payBerth(at2)), 'shackleton', 1.1);
    expect(orders(game).find((o) => o.id === 'reach-moon')?.done).toBe(true);
    game = tick({ ...game, ledger: [{ at: game.at, kind: 'Freight', text: 'a job', amount: 500 }, ...game.ledger], owed: 40 }, facts(game.at + 1_000, 'moon', 'parked'));
    game = advanceStory(ok(payCrew(game)));
    expect(chapterOf(game)?.n).toBe(3);
    expect(unread(game)).toMatchObject({ kind: 'chapter', chapter: { n: 3 } });
  });
  it('marks an order moot when the captain went another way, so nobody is stuck on it', () => {
    const at3: Game = { ...lying('phobos-yard'), story: { chapter: 3, done: [], began: 0, read: 3, purse: 2_500 }, tally: { ...lying('phobos-yard').tally, visited: ['phobos-yard'] } };
    expect(orders(at3).find((o) => o.id === 'mars-cargo')).toMatchObject({ done: false, skipped: true });
    const flown = advanceStory(cameAboard(wentAshore(at3)));
    expect(chapterOf(flown)?.n).toBe(4);
  });
  it('goes on with the crossing when she flies straight to Ceres: nothing is asked of the Moon or Mars', () => {
    const start = advanceStory(wentAshore(readCard(lying('highport'))));
    expect(chapterOf(start)?.n).toBe(1);
    const course = { planned: false, target: 'ceres' } as never;
    const away = tick(ok(payBerth(start)), { ...facts(start.at + 600, 'earth', 'accelerating'), transfer: course });
    expect(chapterOf(away)).toMatchObject({ n: 4, where: 'Straight to Ceres', card: expect.stringMatching(/straight past Mars/) });
    expect(words(chapterOf(away)!.card)).toBeLessThanOrEqual(75);
    // One page turned in the log, not three, and nothing ticked that she did not do.
    expect(away.log.filter((l) => /^Chapter \d/.test(l.text)).map((l) => l.text)).toEqual(['Chapter 4: The long leg.']);
    expect(away.story!.done).not.toContain('2:reach-moon');
    expect(away.story!.done).not.toContain('3:reach-mars');
    expect(orders(away).filter((o) => !o.skipped).map((o) => o.id)).toEqual(['shadow', 'reach-ceres']);
    const there = sailTo(away, 'occator', 44, 2.8);
    expect(chapterOf(there)?.n).toBe(5);
    // And a save keeps it.
    expect(readGame(JSON.parse(JSON.stringify(there)))!.story).toEqual(there.story);
  });
  it('goes straight on to Mars when she leaves out the Moon', () => {
    const start = advanceStory(wentAshore(readCard(lying('highport'))));
    const away = tick(ok(payBerth(start)), { ...facts(start.at + 600, 'earth', 'accelerating'), transfer: { planned: false, target: 'mars' } as never });
    expect(chapterOf(away)).toMatchObject({ n: 3, where: 'Earth to Mars', card: expect.stringMatching(/left the Moon for later/) });
    expect(words(chapterOf(away)!.card)).toBeLessThanOrEqual(75);
    const there = sailTo(away, 'phobos-yard', 25, 1.5);
    expect(orders(there).filter((o) => !o.done && !o.skipped).map((o) => o.id)).toEqual(['shuttle']);
    expect(chapterOf(advanceStory(cameAboard(wentAshore(there))))).toMatchObject({ n: 4, where: 'Mars to Ceres' });
  });
  it('turns no page for a course that is only plotted, or for a trip to the Moon', () => {
    const start = advanceStory(wentAshore(readCard(lying('highport'))));
    expect(chapterOf(tick(start, { ...facts(start.at + 600, 'earth', 'parked'), transfer: { planned: true, target: 'ceres' } as never }))?.n).toBe(1);
    const moon = tick(ok(payBerth(start)), { ...facts(start.at + 600, 'earth', 'accelerating'), transfer: { planned: false, target: 'moon' } as never });
    expect(chapterOf(moon)!.n).toBeLessThanOrEqual(2);
  });
  it('frees an old save that lay at Occator with the orders of the Moon or Mars still open', () => {
    for (const chapter of [1, 2, 3, 4]) {
      const at = lying('occator');
      const old = { ...at, story: { chapter, done: [], began: 0, read: chapter, purse: 4_000 }, tally: { ...at.tally, visited: ['highport', 'occator'], casts: 1, ashore: 1, shuttleRuns: 1 } };
      const game = readGame(JSON.parse(JSON.stringify(old)))!;
      expect(chapterOf(advanceStory(game))?.n, 'from chapter ' + chapter).toBe(5);
    }
  });
  it('tells the voyage by the Moon and Mars as it always was', () => {
    const by = (town: 'shackleton' | 'phobos-yard', chapter: number, visited: string[]): Game => ({ ...lying(town), story: { chapter, done: [], began: 0, read: chapter, purse: 4_000 }, tally: { ...lying(town).tally, visited: visited as never } });
    expect(chapterOf(by('shackleton', 3, ['highport', 'shackleton']))).toMatchObject({ where: 'The Moon to Mars', card: chapters[2].card });
    expect(chapterOf(by('phobos-yard', 4, ['highport', 'shackleton', 'phobos-yard']))).toMatchObject({ where: 'Mars to Ceres', card: chapters[3].card });
  });
  it('credits Vesta at Rheasilvia Works and remembers visits made before she had a port', () => {
    const game: Game = { ...lying('occator'), story: { chapter: 8, done: [], began: 0, read: 8, purse: 4_000, script: 2 } };
    const reached = (g: Game) => orders(advanceStory(g)).find((o) => o.id === 'vesta')?.done;
    expect(reached(game)).toBe(false);
    expect(reached(sailTo(ok(payBerth(game)), 'rheasilvia', 1))).toBe(true);
    expect(reached({ ...game, tally: { ...game.tally, far: ['vesta'] } })).toBe(true);
  });
  it('carries a voyage from the first telling over: its last orders keep their ticks and the new chapters open', () => {
    const old = { ...lying('occator'), story: { chapter: 6, done: ['5:sold', '6:three', '6:drive'], began: 0, read: 6, purse: 4_000, ended: true } };
    const game = readGame(JSON.parse(JSON.stringify(old)))!;
    expect(game.story).toEqual({ chapter: 6, done: ['5:sold', '8:three', '8:drive'], began: 0, read: 5, purse: 4_000, ended: true, script: 2 });
    expect(unread(game)).toMatchObject({ kind: 'chapter', chapter: { n: 6, title: 'Off the paper' } });
    // Read again it is left alone, and so is a story that has not come that far.
    expect(readGame(JSON.parse(JSON.stringify(readCard(game))))!.story).toEqual(readCard(game).story);
    const early = { ...lying(), story: { chapter: 3, done: ['3:shuttle'], began: 0, read: 3, purse: 4_000 } };
    expect(readGame(early)!.story).toEqual({ ...early.story, script: 2 });
    expect(readGame({ ...early, story: null })!.story).toBeNull();
  });
  it('counts cargo purchases, the deed and the drill in the first claim recap', () => {
    let game = lying('occator');
    game = book(game, 'Trade', 'Food', -575);
    game = book(game, 'Trade', 'Food', 1_782);
    game = book(game, 'Claim', 'Haulani Rim', -1_800);
    game = book(game, 'Craft', 'Drill pack', -500);
    game = book(game, 'Ore', 'Water ice', 1_517);
    const recap = ending(game);
    expect(recap).toMatchObject({ spent: 2_875, earned: 3_299 });
    expect(recap.purse).toBe(game.story!.purse + recap.earned - recap.spent);
  });
  it('labels the recap as recent activity when the ledger has filled up', () => {
    let game = lying('occator');
    for (let i = 0; i <= LEDGER_ROWS; i++) game = book(game, 'Ore', 'Water ice', 50);
    expect(ending(game).text).toContain('last ' + LEDGER_ROWS + ' entries');
  });
  it('ends after the first ore is sold with a card of what it cost and what she earned, and goes on with no orders owed', () => {
    const done: Game = {
      ...lying('occator'), at: 80 * DAY,
      story: { chapter: 5, done: [], began: 0, read: 5, purse: 2_500 },
      deeds: [{ site: 'haulani-rim', day: 70, price: 1_800, taken: 4, state: 'held' }],
      hold: stow([], 'ice', 4, 0),
    };
    let game = stoodIn(done, 'claims');
    game = advanceStory({ ...game, tally: { ...game.tally, dug: 4, oreSold: 4 } });
    expect(chapterOf(game)?.n).toBe(6);
    const card = unread(game);
    expect(card?.kind).toBe('ending');
    expect(ending(game).text).toMatch(/It took 80 days\./);
    expect(ending(game).purse).toBe(game.purse);
    const read = readCard(game);
    expect(unread(read)).toMatchObject({ kind: 'chapter', chapter: { n: 6 } });
    expect(unread(readCard(read))).toBeUndefined();
    expect(orders(read).map((o) => o.id)).toEqual(['survey', 'map', 'core', 'file']);
    // The last chapter has no end, and the story can be left at any time.
    const last: Game = { ...read, story: { ...read.story!, chapter: 8, read: 8 } };
    expect(orders(last).map((o) => o.id)).toEqual(['tug', 'full', 'three', 'drive', 'vesta', 'list']);
    expect(advanceStory({ ...last, upgrades: { drive: 2 } }).story?.chapter).toBe(8);
    expect(leaveStory(read).story).toBeNull();
    expect(orders(leaveStory(read))).toEqual([]);
    expect(advanceStory(leaveStory(read)).story).toBeNull();
  });
});
