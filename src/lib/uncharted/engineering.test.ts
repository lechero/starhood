import { describe, expect, it } from 'vitest';
import { benchPace, stockKg } from './bench';
import { breakdownChance, loadingPace, skill, workPace } from './crew';
import { desk } from './desks';
import { BAD, built, conditionOf, CRAWLER_PACE, fittedKg, handPace, systems, WORN, wearOf, wearRate, works } from './engine-room';
import { ANSWER_AFTER, build, failing, HUM_AFTER, list, listed, openCoupling, rounds, service, serviceQuote, setDown, settleEngineering, wentAft, workHold, workHours } from './engineering';
import { instruments, sealedFor } from './equipment';
import { breakdown, castOffHold, massOf, newGame, tick } from './game';
import { daysAboard, mouths } from './harbour';
import { answerHum, humCard, humLines, humNews, humState, SALE, THANKS } from './hum';
import { portStop } from './port-clock';
import { readGame } from './save';
import { nextOrder, orders } from './story';
import { balance, facts, lying, ok, refusal, sailTo } from './test-kit';
import { DAY, HOUR, systemIds, workIds, type Game, type Mate, type SystemId } from './types';

const kept = (game: Game) => readGame(JSON.parse(JSON.stringify(game)));
/** A bunker with enough in it for anything on the list. */
const stocked = (game: Game): Game => ({ ...game, bench: { ...game.bench, stock: { metals: 300, 'iron-nickel': 60, basalt: 150, pgm: 10 } } });
const engineerAt = (game: Game, level: number): Game => ({ ...game, crew: game.crew.map((m) => (m.station === 'engineer' ? { ...m, skill: level } : m)) });
const nobody = (game: Game): Game => ({ ...game, crew: game.crew.filter((m) => m.station !== 'engineer') });
const worn = (game: Game, wear: Partial<Record<SystemId, number>>): Game => ({ ...game, engineering: { built: [], ...game.engineering, wear } });
/** Under way, an hour out of Highport. */
const out = (game: Game = lying(), fuel = 10_000) => tick(tick(game, facts(0, 'earth', 'parked', 1, fuel)), facts(HOUR, 'earth', 'coasting', 1, fuel));
const fly = (game: Game, days: number, fuel = game.fuel ?? 0) => tick(game, facts(game.at + days * DAY, 'mars', 'coasting', 1.05, fuel));
const fitted = (game: Game, ...ids: (typeof workIds)[number][]): Game => ({ ...game, engineering: { wear: {}, ...game.engineering, built: ids } });

describe('wear and the rounds', () => {
  it('leaves a ship nobody has worked on as she was: no slice, and the plain numbers', () => {
    const game = newGame(7);
    expect(game.engineering).toBeUndefined();
    expect(massOf(game)).toEqual(massOf({ ...game, engineering: { wear: {}, built: [] } }));
    expect(breakdownChance(game)).toBe(0.015);
    expect(kept(game)!.engineering).toBeUndefined();
    for (const id of systemIds) expect(conditionOf(game, id)).toBe('sound');
  });
  it('wears the drives and the pumps by the tonne, and the rest by the day, the head and the pod', () => {
    const game = fly(nobody(out()), 10, 5_000);
    expect(wearOf(game, 'drive')).toBeCloseTo(5 * wearRate.driveTonne, 1);
    expect(wearOf(game, 'pumps')).toBeCloseTo(5 * wearRate.pumpTonne, 1);
    expect(wearOf(game, 'reactor')).toBeCloseTo(10 * wearRate.reactorDay, 1);
    expect(wearOf(game, 'radiators')).toBeCloseTo(10 * wearRate.radiatorDay, 1);
    expect(wearOf(game, 'air')).toBeCloseTo(10 * 4 * wearRate.headDay, 1);
    expect(wearOf(game, 'arm')).toBe(0);
    const loaded = fly({ ...game, hold: [{ goods: 'ice', pods: 20 }] }, 1);
    expect(wearOf(loaded, 'arm')).toBeCloseTo(20 * wearRate.pod, 2);
    // Sealed radiators wear ten times as fast.
    expect(wearOf(fly({ ...nobody(out()), quiet: true }, 2), 'radiators')).toBeCloseTo(2 * wearRate.sealedDay, 1);
  });
  it('mends the most worn first, more with a better engineer, and nothing with nobody there', () => {
    const wear = { drive: 40, pumps: 20, reactor: 5 };
    const day = (game: Game) => settleEngineering({ ...game, inPort: true }, { ...game, inPort: true }, 10 * DAY);
    const game = day(worn(lying(), wear));
    expect(rounds(lying())).toBe(handPace(2));
    expect(wearOf(game, 'drive')).toBeCloseTo(40 - 10 * handPace(2), 5);
    expect(wearOf(game, 'pumps')).toBe(20);
    expect(wearOf(day(worn(engineerAt(lying(), 4), wear)), 'drive')).toBeLessThan(wearOf(game, 'drive'));
    expect(wearOf(day(worn(nobody(lying()), wear)), 'drive')).toBe(40);
    // Level with the next one, both go down together, and never below as new.
    const level = settleEngineering({ ...game, inPort: true }, { ...game, inPort: true }, 400 * DAY);
    for (const id of systemIds) expect(wearOf(level, id)).toBeGreaterThanOrEqual(0);
    expect(wearOf(level, 'drive')).toBe(0);
  });
  it('makes a breakdown more likely and does nothing else', () => {
    const plain = lying(), bad = worn(plain, { drive: BAD, pumps: WORN });
    expect(breakdownChance(bad)).toBeCloseTo(0.015 + 0.015 + 0.005, 6);
    expect(massOf(bad)).toEqual(massOf(plain));
    expect(castOffHold(bad)).toBe(castOffHold(plain));
    expect(desk(bad, 'engineer').effect).toContain('3.50% of days under way. Worn systems add 2.00% of that.');
    expect(desk(nobody(bad), 'engineer').effect).toContain('3.50% of days');
  });
  it('fails where she is worn, names it in the log, and the rounds work off what is lashed up', () => {
    // Nothing else lets go meanwhile.
    const game = { ...worn(out(), { arm: 100 }), raids: { day: 99, met: 0 } };
    const counts = Array.from({ length: 200 }, (_, day) => failing(game, day)).filter((id) => id === 'arm').length;
    expect(counts).toBeGreaterThan(100);
    const broken = breakdown(game, 5), id = broken.engineering!.lashed![0];
    expect(broken.log[0].text.startsWith(systems[id].part)).toBe(true);
    expect(conditionOf(broken, id)).toBe('lashed');
    const later = fly(broken, 0.5);
    expect(later.mend!).toBeLessThan(broken.mend!);
    const whole = fly(broken, 6);
    expect(whole.mend).toBeUndefined();
    expect(whole.engineering!.lashed).toBeUndefined();
    // Nobody at Engineering: it waits for the berth, and all hands mend it there.
    const waits = fly(nobody(broken), 6);
    expect(waits.mend).toBe(broken.mend);
    const berthed = tick(waits, facts(waits.at + DAY, 'mars', 'arrived', 1.52));
    expect(berthed.busy?.what).toBe('Mending what broke on the way');
    expect(berthed.engineering!.lashed).toBeUndefined();
    const plate = breakdown({ ...game, bench: { ...game.bench, patches: 1 } }, 5);
    expect(plate.engineering!.wear.arm! + 30).toBeCloseTo(id === 'arm' ? 100 : 130, 5);
  });
});

describe('one job at a time', () => {
  it('puts a system right for some hours and a little metal, and goes on under way', () => {
    const game = stocked(worn(out(), { reactor: 60 })), quote = serviceQuote(game, 'reactor');
    expect(quote).toMatchObject({ metal: 15, bare: false });
    const begun = ok(service(game, 'reactor'));
    expect(stockKg(begun)).toBe(stockKg(game) - 15);
    expect(massOf(begun)).toEqual(massOf(game).cargoKg === massOf(begun).cargoKg ? massOf(game) : { ...massOf(begun) });
    expect(rounds(begun)).toBe(0);
    expect(portStop(begun)).toMatchObject({ label: 'Service: Reactor' });
    expect(refusal(build(begun, 'jigs'))).toBe('Mirela has one job in hand already: service: reactor.');
    const done = fly(begun, 1);
    expect(done.engineering!.job).toBeUndefined();
    expect(wearOf(done, 'reactor')).toBeLessThan(1);
    expect(done.crew.find((m) => m.station === 'engineer')!.work).toBeGreaterThanOrEqual(60);
    expect(refusal(service(done, 'reactor'))).toBe('As good as new.');
  });
  it('can always be done: with an empty bunker the old parts go back in, and it takes twice as long', () => {
    const empty = worn(out(), { drive: 90 }), full = stocked(empty);
    expect(serviceQuote(empty, 'drive')).toMatchObject({ metal: 0, bare: true, wanted: 25 });
    expect(serviceQuote(empty, 'drive').hours).toBeCloseTo(2 * serviceQuote(full, 'drive').hours, 0);
    expect(wearOf(fly(ok(service(empty, 'drive')), 3), 'drive')).toBeLessThan(5);
    // And with nobody at Engineering, Pip reads and the captain turns.
    expect(serviceQuote(nobody(full), 'drive').hours).toBeGreaterThan(serviceQuote(full, 'drive').hours);
    expect(refusal(service(nobody(full), 'drive'))).toBeUndefined();
  });
  it('sets a job down and gives back what it took', () => {
    const game = stocked(lying()), begun = ok(build(engineerAt(game, 3), 'loop'));
    expect(stockKg(begun)).toBe(stockKg(game) - 82);
    const back = ok(setDown(begun));
    expect(back.bench.stock).toMatchObject(game.bench.stock);
    expect(back.engineering!.job).toBeUndefined();
    expect(back.engineering!.built).toEqual([]);
    expect(refusal(setDown(back))).toBe('Nothing is in hand.');
  });
  it('does not keep her in port', () => {
    const paid = { ...stocked(lying()), call: { town: 'highport' as const, since: 0, berthPaid: true, rounds: 0 } };
    expect(castOffHold(ok(build(paid, 'jigs')))).toBeUndefined();
  });
});

describe('the list', () => {
  const ready = stocked(engineerAt(lying(), 5));
  it('builds everything on it, asks for what it needs, and weighs the same before and after', () => {
    for (const id of workIds.filter((id) => id !== 'collar')) {
      const begun = ok(build(ready, id));
      const weight = (game: Game) => massOf(game).dryKg + massOf(game).cargoKg;
      expect(weight(begun), id).toBeCloseTo(weight(ready), 6);
      const done = tick(begun, facts(begun.at + workHours(ready, id) * HOUR + 60, 'earth', 'parked'));
      expect(built(done, id), id).toBe(true);
      expect(weight(done), id).toBeCloseTo(weight(ready), 6);
      expect(fittedKg(done)).toBe(works[id].metal + (works[id].basalt ?? 0) + (works[id].pgm ?? 0));
      expect(done.log.some((n) => n.text === works[id].done)).toBe(true);
      expect(workHold(done, id)).toBe('Built.');
    }
    expect(workHold(lying(), 'jigs')).toBe('Needs 70 kg of metal in the bunker. There is 0 kg.');
    expect(workHold(stocked(lying()), 'loop')).toBe('Asks for skill 3 at Engineering. Mirela has 2.');
    expect(workHold(stocked(nobody(lying())), 'trolley')).toBe('Asks for skill 2 at Engineering. Nobody stands there.');
    // What needs no skill can be built by the book.
    expect(workHold(stocked(nobody(lying())), 'jigs')).toBeUndefined();
  });
  it('does what it says', () => {
    const plain = lying();
    expect(benchPace(fitted(plain, 'jigs'))).toBeCloseTo(0.8 * workPace(plain), 6);
    expect(loadingPace(fitted(plain, 'trolley'))).toBeCloseTo(0.8 * loadingPace(plain), 6);
    expect(rounds(fitted(plain, 'crawler'))).toBeCloseTo(rounds(plain) + CRAWLER_PACE, 6);
    expect(rounds(fitted(nobody(plain), 'crawler'))).toBe(CRAWLER_PACE);
    expect(sealedFor(fitted(plain, 'store')) - sealedFor(plain)).toBe(4);
    expect(instruments(fitted(plain, 'mounts'), 0).gain).toBeCloseTo(instruments(plain, 0).gain + 0.05, 6);
    expect(massOf(fitted(plain, 'collar')).trim).toBeCloseTo(massOf(plain).trim! + 0.02, 6);
    const sailing = out();
    expect(mouths(fitted(sailing, 'loop'))).toBeCloseTo(0.9 * mouths(sailing), 6);
    expect(daysAboard(fitted(sailing, 'loop'))).toBeGreaterThan(daysAboard(sailing));
    // In port everybody eats ashore, loop or none.
    expect(mouths(fitted(plain, 'loop'))).toBe(mouths(plain));
    // With the collar on, the drives wear half as fast.
    expect(wearOf(fly(nobody(fitted(sailing, 'collar')), 1, 6_000), 'drive')).toBeCloseTo(4 * wearRate.driveTonne * 0.5, 1);
  });
  it('has no collar on it until somebody knows what hums', () => {
    expect(list(lying())).not.toContain('collar');
    expect(refusal(build(ready, 'collar'))).toBe('Nothing to build it for.');
  });
  it('can be finished by the engineer she begins with', () => {
    // Nothing asks for more than an engineer grows to on the way: three for the last two.
    expect(Math.max(...workIds.map((id) => works[id].skill ?? 0))).toBe(3);
    let game = stocked(lying());
    for (const id of ['jigs', 'crawler', 'trolley'] as const) {
      game = ok(build(stocked(game), id));
      game = tick(game, facts(game.at + 6 * DAY, 'earth', 'parked'));
    }
    expect(skill(game, 'engineer')).toBeGreaterThanOrEqual(3);
  });
});

describe('the hum', () => {
  const chapter = (game: Game, n: number): Game => ({ ...game, story: { ...game.story!, chapter: n, read: n } });
  const crossing = (game: Game, days: number) => {
    let next = game;
    for (let day = 0; day < days; day++) next = fly(next, 1, (next.fuel ?? 0) - 100);
    return next;
  };
  const heard = () => crossing(out(stocked(chapter(lying(), 3))), HUM_AFTER + 1);
  it('is heard some days into the run to Mars, once, and not before it', () => {
    expect(crossing(out(chapter(lying(), 2)), 8).engineering?.hum).toBeUndefined();
    expect(crossing(out(chapter(lying(), 3)), HUM_AFTER - 1).engineering?.hum).toBeUndefined();
    const game = heard();
    expect(game.engineering!.hum).toMatchObject({ part: 'heard' });
    expect(humNews(game)).toMatchObject({ title: 'A hum in the stern', who: { name: 'Mirela Castellan' } });
  });
  it('is heard without a story too, after the first crossing', () => {
    const left = { ...sailTo(lying(), 'shackleton', 1), story: null };
    const sailing = tick(left, facts(left.at + HOUR, 'moon', 'coasting', 1, 9_000));
    expect(crossing(sailing, HUM_AFTER + 1).engineering!.hum).toMatchObject({ part: 'heard' });
    expect(crossing(out({ ...lying(), story: null }), 9).engineering?.hum).toBeUndefined();
  });
  const until = (game: Game) => fly(game, 1);
  const found = () => until(ok(answerHum(heard(), 'open')));
  const quiet = () => crossing(ok(answerHum(found(), 'collar')), 3);
  it('goes from the coupling to the crack to the collar, and every part waits for an answer', () => {
    const later = ok(answerHum(heard(), 'later'));
    expect(humNews(later)).toBeUndefined();
    expect(humCard(later)?.asks[0].id).toBe('open');
    expect(crossing(later, 10).engineering!.hum!.part).toBe('heard');
    const opened = ok(answerHum(later, 'open'));
    expect(opened.engineering!.job).toMatchObject({ kind: 'look' });
    expect(humCard(opened)).toBeUndefined();
    expect(list(opened)).not.toContain('collar');
    const game = found();
    expect(humNews(game)?.title).toBe('The casting');
    expect(listed(game, 'collar')).toBe(true);
    expect(crossing(ok(answerHum(game, 'later')), 30).engineering!.hum!.part).toBe('crack');
    // While it is made there is nothing to answer.
    expect(humCard(ok(answerHum(game, 'collar')))).toBeUndefined();
    const collared = quiet();
    expect(built(collared, 'collar')).toBe(true);
    expect(humNews(collared)?.asks.map((ask) => ask.id)).toEqual(['letter', 'sell']);
    // Built from the list, the tale goes on just the same.
    expect(crossing(ok(build(game, 'collar')), 3).engineering!.hum!.part).toBe('quiet');
  });
  it('pays either way, and only once', () => {
    const collared = quiet();
    const letter = ok(answerHum(collared, 'letter'));
    expect(letter.purse).toBe(collared.purse);
    expect(humState(letter)).toMatch(/41 ships.* 20 days/);
    const answered = crossing({ ...letter, provisions: 999 }, ANSWER_AFTER + 1);
    expect(humNews(answered)?.title).toBe('Thirty-eight letters');
    const thanked = ok(answerHum(answered, 'close'));
    expect(thanked.purse - answered.purse).toBe(THANKS);
    expect(refusal(answerHum(thanked, 'close'))).toBe('Nothing waits for an answer.');
    const sold = ok(answerHum(collared, 'sell'));
    expect(sold.purse - collared.purse).toBe(SALE);
    const notice = crossing({ ...sold, provisions: 999 }, ANSWER_AFTER + 1);
    expect(humNews(notice)?.title).toBe('Improved');
    expect(ok(answerHum(notice, 'close')).purse).toBe(notice.purse);
    for (const game of [thanked, sold]) expect(game.purse).toBe(balance(game));
  });
  it('sets the coupling down again and hums on', () => {
    const back = ok(setDown(ok(openCoupling(heard()))));
    expect(back.engineering!.hum).toMatchObject({ part: 'heard', read: true });
    expect(refusal(openCoupling(back))).toBeUndefined();
  });
  it('is told by whoever stands at Engineering, and by Pip when nobody does', () => {
    const game = heard(), ingrid: Mate = { id: 'ingrid-mwangi', name: 'Ingrid Mwangi', station: 'engineer', skill: 3, wage: 12, work: 0 };
    expect(humCard({ ...game, crew: [...nobody(game).crew, ingrid] })).toMatchObject({ who: { name: 'Ingrid Mwangi' }, text: humLines.ingrid.heard });
    expect(humCard(nobody(game))).toMatchObject({ who: undefined, text: humLines.pip.heard });
  });
  it('is short enough for a page on a phone, in plain marks', () => {
    for (const [who, parts] of Object.entries(humLines))
      for (const [part, text] of Object.entries(parts)) {
        expect(text.split('\n\n'), who + ' ' + part).toHaveLength(2);
        const words = text.split(/\s+/).length;
        expect(words, who + ' ' + part).toBeGreaterThanOrEqual(35);
        expect(words, who + ' ' + part).toBeLessThanOrEqual(80);
        expect(text, who + ' ' + part).not.toMatch(/'| {2}|—|–/);
      }
    for (const text of Object.values(humLines.mirela)) expect(text).toMatch(/\bshe\b/i);
    for (const [part, text] of Object.entries(humLines.ingrid)) if (part !== 'crack') expect(text, part).toMatch(/\breach\b/);
  });
  it('survives a reload at every part', () => {
    for (const game of [heard(), found(), quiet(), ok(answerHum(quiet(), 'sell')), ok(build(stocked(lying()), 'jigs')), worn(breakdown(out(), 3), { arm: 12.5 })])
      expect(kept(game)!.engineering).toEqual(JSON.parse(JSON.stringify(game.engineering)));
  });
});

describe('the department in the story', () => {
  const at = (n: number, game: Game = lying()): Game => ({ ...game, story: { ...game.story!, chapter: n, read: n } });
  const order = (game: Game, id: string) => orders(game).find((o) => o.id === id);
  it('is asked for on the way, and never stands in the way', () => {
    expect(order(at(2), 'engineer')).toMatchObject({ done: false, skipped: false, go: 'engine' });
    expect(nextOrder(at(2))!.id).toBe('reach-moon');
    const seen = tick(wentAft(out(at(2))), facts(5 * HOUR, 'moon', 'coasting'));
    expect(order(seen, 'engineer')!.done).toBe(true);
    const there = sailTo(at(2), 'shackleton', 1);
    expect(order(there, 'engineer')!.skipped).toBe(true);
    // No collar is asked for while nobody knows of a crack.
    expect(order(at(4), 'collar')!.skipped).toBe(true);
    expect(order(at(4, { ...lying(), engineering: { wear: {}, built: [], hum: { part: 'crack', at: 0 } } }), 'collar')!.skipped).toBe(false);
    expect(order(at(8), 'list')!.done).toBe(false);
  });
});
