import { describe, expect, test, vi } from 'vitest';
import { createPlanner } from '~/components/uncharted/line-plans';
import { bays, deedAt, galleryFor, orderBay, restBay } from './bays';
import { alerts, buyVi, changeStops, charterHold, endLine, register, restLine, startLine, transfer, VI } from './company';
import { enter, lineOf } from './company-books';
import { settleCompany } from './company-clock';
import { suggestLines } from './company-plans';
import { BEST, bayIds, type Bay, type Stop } from './company-types';
import { bayRows, bayState, bayWord, bestPlans, callersAt, charterSteps, companyWord, cutShare, easySums, firstLoop, fleetOf, liesAt, liesBy, loadName, loadsFor, loadsWords, loopOf, loopsToTry, newStop, pageAbout, placesFor, pressing, ringAboard, shipState, signed, signOf, standing, wantedAt, weekBars, withLoad } from './company-views';
import { forecast } from './company-plans';
import { bayMarks, crown, CUTAWAY, groundAt, placed } from './gallery-look';
import { newGame } from './game';
import { stow } from './goods';
import { LOOP, onLoop, shipOn, stopsOn } from './loop-look';
import { giveRing } from './ring-orders';
import { regionIds, rockOf, rocksIn } from './rocks';
import { ok } from './test-kit';
import { slipAt } from './slip';
import { DAY, type Deed, type Game } from './types';

const START = 200 * DAY;
/** A captain at Occator with a shaft in a solid rock of iron. */
function captain(): { game: Game; site: string } {
  for (let seed = 1; seed < 400; seed++) {
    const fresh = newGame(seed, 2_461_400.5);
    for (const region of regionIds.slice(0, 3)) for (const site of rocksIn(fresh, region)) {
      const rock = rockOf(site);
      if (!rock?.solid || rock.site?.ore !== 'iron-nickel' || rock.metres < 350) continue;
      const deed: Deed = { site, day: 190, price: 2_000, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
      return { site, game: { ...fresh, at: START, purse: 20_000, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } } };
    }
  }
  throw new Error('no such rock');
}
function company() {
  const { game, site } = captain();
  return { site, game: ok(transfer(ok(buyVi(ok(register(game, 'Norgate & Niece')))), 8_000)) };
}
const loop = (site: string): Stop[] => [newStop('occator'), newStop(site)];
const run = (game: Game, days: number) => settleCompany({ ...game, at: game.at + days * DAY });
const pages = ['company', 'lines', 'bases'] as const;

describe('the desk of the company', () => {
  test('opens the page an alert is about', () => {
    const { game, site } = company();
    expect([pageAbout(game, VI.id), pageAbout(game, site), pageAbout(game), pageAbout(game, 'ship/gone')]).toEqual(['lines', 'bases', 'company', 'company']);
    for (const call of alerts(game)) expect(pageAbout(game, call.about)).toBe(call.kind === 'ship' ? 'lines' : call.kind === 'base' ? 'bases' : 'company');
  });
  test('has no alarm for a ship that earns her hire', () => {
    const { game } = company();
    expect(alerts(game).map((a) => a.id)).toEqual(['free/' + VI.id]);
    expect(pressing(alerts(game))).toEqual([]);
  });
  test('says a whole sentence on every page, whatever the state of things', () => {
    const { game, site } = company(), line = ok(startLine(game, VI.id, loop(site))), laid = run(ok(restLine(line, VI.id, true)), 60);
    const states = [newGame(3), captain().game, { ...captain().game, call: undefined }, game, line, run(line, 120), laid, ok(endLine(line, VI.id)), enter(game, 'wages', -20_000), ok(orderBay(game, site, 'sun'))];
    for (const state of states) for (const page of pages) {
      const said = companyWord(state, page);
      expect(said).toMatch(/[.!?]$/);
      expect(said).not.toMatch(/undefined|NaN|—/);
      expect(said.length).toBeLessThan(170);
    }
    expect(companyWord(laid, 'lines')).toContain('waits for orders');
    expect(companyWord(enter(game, 'wages', -20_000), 'company')).toContain('short');
    // A line that pays nothing is named before a ship that could have one.
    const poor = { ...line, oldShips: [...line.oldShips!, { ...line.oldShips![0], id: 'ship/free' }], company: { ...line.company!, lines: line.company!.lines.map((one) => ({ ...one, loops: 3, last: { cr: -900, days: 30 } })) } };
    expect(companyWord(poor, 'lines')).toContain('next to nothing');
  });
  test('lists what the charter takes, and all of it done is what the registrar asks for', () => {
    const { game } = captain();
    const states = [game, { ...game, deeds: [] }, { ...game, purse: 499 }, { ...game, call: undefined }, { ...game, call: { ...game.call!, town: 'highport' as const } }];
    for (const state of states) expect(charterSteps(state).every((step) => step.done)).toBe(!charterHold(state));
  });
});

describe('the account', () => {
  test('shows twelve weeks, with the quiet ones in their place', () => {
    const { game } = company(), later = enter({ ...game, at: game.at + 15 * DAY }, 'sold', 900), weeks = weekBars(enter(later, 'lost', -300));
    expect(weeks).toHaveLength(12);
    expect(weeks.at(-1)).toMatchObject({ net: 900, lost: 300, before: false, rows: [{ sum: 'sold', cr: 900 }] });
    expect(weeks.at(-2)).toMatchObject({ net: 0, rows: [], before: false });
    expect(weeks[0].before).toBe(true);
    weeks.slice(1).forEach((week, i) => expect(week.n).toBe(weeks[i].n + 1));
  });
  test('offers three round sums and all of it', () => {
    expect(easySums(0)).toEqual([]);
    expect(easySums(-400)).toEqual([]);
    expect(easySums(80.6)).toEqual([80]);
    expect(easySums(4_130)).toEqual([500, 1_000, 2_500, 4_130]);
    expect(easySums(1_000)).toEqual([100, 250, 500, 1_000]);
    const { game } = company();
    for (const sum of easySums(game.purse)) expect('no' in transfer(game, sum)).toBe(false);
  });
  test('writes a sum with its sign, and nothing without one', () => {
    expect([signed(1_250), signed(-90), signed(0), signed(-0.2)]).toEqual(['+1,250 cr', '−90 cr', '0 cr', '0 cr']);
    expect([signOf(3), signOf(-3), signOf(0.3)]).toEqual(['in', 'out', 'none']);
  });
  test('knows how far the next rank is', () => {
    const { game } = company(), at = standing(game);
    expect(at.share).toBeGreaterThanOrEqual(0);
    expect(at.share).toBeLessThanOrEqual(1);
    expect(standing({ ...game, purse: 2_000_000 })).toMatchObject({ name: 'Mogul', share: 1, next: undefined, lines: 24, papers: 24 });
  });
});

test('the Ring is told what the hold has for it, and what that pays', () => {
  const { game } = company(), there: Game = { ...game, call: { ...game.call!, town: 'highport' }, hold: stow([], 'metals', 12, 0) };
  expect(ringAboard(there)).toEqual({ pods: 12, cr: 12 * 360, closes: false, here: true });
  expect(ok(giveRing(there)).purse - there.purse).toBe(12 * 360);
  // What was bought does not count, and more than is wanted is not taken.
  expect(ringAboard({ ...there, hold: stow([], 'metals', 12, 900) }).pods).toBe(0);
  const whole = { ...there, hold: stow(stow([], 'metals', 100, 0), 'ceramics', 30, 0) };
  expect(ringAboard(whole)).toMatchObject({ pods: 80, closes: true });
  expect(ok(giveRing(whole)).purse - whole.purse).toBe(ringAboard(whole).cr);
});

describe('a line', () => {
  test('puts the ships that fly for us first', () => {
    const { game, site } = company(), more = { ...game, oldShips: [{ ...game.oldShips![0], id: 'ship/tow', ready: undefined, use: undefined }, { ...game.oldShips![0], id: 'ship/lab', use: 'laboratory' as const }, { ...game.oldShips![0], id: 'ship/free' }, ...game.oldShips!] };
    expect(fleetOf(ok(startLine(more, VI.id, loop(site)))).map((row) => row.state)).toEqual(['line', 'free', 'busy', 'other']);
    expect(shipState(game, game.oldShips![0])).toBe('free');
    // By its name, and not by what the save calls it.
    for (const ship of more.oldShips!) expect(liesAt(more, ship)).toMatch(/^[A-Z][a-z’]+( [A-Z’a-z]+)*$/);
    expect(liesAt(more, { ...more.oldShips![0], berth: 'ceres' })).toBe('Ceres');
  });
  test('is drawn with her on it, from stop to stop and round again', () => {
    const { game, site } = company();
    let now = ok(startLine(game, VI.id, loop(site))), last = -1;
    const seen = new Set<string>();
    for (let day = 0; day < 200; day++) {
      const at = loopOf(now, lineOf(now, VI.id)!);
      expect(at.at).toBeGreaterThanOrEqual(0);
      expect(at.at).toBeLessThanOrEqual(2);
      // Forward only, but for the step from the last stop to the first.
      if (at.at < last) expect(last).toBeGreaterThanOrEqual(1);
      last = at.at;
      seen.add(at.state);
      now = run(now, 0.5);
    }
    expect([...seen].sort()).toEqual(['flies', 'loads']);
    // Bound for a place that is no longer on her list, she still has a place on the drawing.
    const turned = ok(changeStops(now, VI.id, [newStop('highport'), newStop('shackleton')]));
    expect(Number.isFinite(loopOf(turned, lineOf(turned, VI.id)!).at)).toBe(true);
  });
  test('lies on the ring wherever she is', () => {
    for (const n of [2, 3, 4]) {
      const stops = stopsOn(n);
      expect(stops).toHaveLength(n);
      stops.forEach((stop, i) => expect(shipOn(n, i)).toEqual({ x: stop.x, y: stop.y }));
      expect(shipOn(n, n).x).toBeCloseTo(stops[0].x);
      for (let at = 0; at < n; at += 0.05) {
        const a = shipOn(n, at), b = shipOn(n, at + 0.05);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(24);
        expect(a.x).toBeGreaterThanOrEqual(LOOP.left - 0.01);
        expect(a.x).toBeLessThanOrEqual(LOOP.right + 0.01);
      }
    }
    expect(onLoop(0).x).toBeCloseTo(LOOP.left);
    expect(onLoop(0.5).x).toBeCloseTo(LOOP.right);
  });
  test('can be put together from what there is', () => {
    const { game, site } = company(), ship = game.oldShips![0], stops = [newStop('highport'), newStop(site)];
    expect(placesFor(game).map((group) => group.name)).toEqual(['Our bases', 'Ports we know', 'Other ports']);
    expect(placesFor(game).flatMap((group) => group.places.map((place) => place.at))).toEqual(expect.arrayContaining([site, BEST, 'occator', 'rheasilvia']));
    expect(firstLoop(game).map((stop) => stop.at)).toEqual(['occator', site]);
    expect(loadsFor(game, ship, stops, 0).slice(0, 2)).toEqual(['needs', 'trade']);
    expect(loadsFor(game, ship, stops, 1)).toEqual(['ring', 'makes', 'iron-nickel']);
    // Nothing for the Ring where no port on the loop hands it over, and no base without a base.
    expect(loadsFor(game, ship, [newStop('occator'), newStop(site)], 1)).toEqual(['makes', 'iron-nickel']);
    expect(loadsFor(game, ship, [newStop('occator'), newStop('highport')], 0)[0]).toBe('trade');
    // A tender is asked for nothing she cannot take.
    expect(loadsFor(game, { hull: 'pelican', use: 'tanker' }, stops, 1)).toEqual(['ring', 'makes']);
    const order = withLoad(withLoad(stops[1], 'ring'), 'ring');
    expect(order.loads).toEqual(['makes', 'ring']);
    for (const load of loadsFor(game, ship, stops, 0)) expect(loadName(load)).toBeTruthy();
    expect(loadsWords(['ring', 'makes', 'iron-nickel'])).toBe('for the Ring, what the base can spare, iron-nickel');
  });
  test('is suggested as the rules suggest it', () => {
    const { game } = company(), lists = loopsToTry(game, 24), said = lists.map((stops) => forecast(game, VI.id, stops));
    expect(bestPlans(lists, said)).toEqual(suggestLines(game, VI.id));
    expect(bestPlans(lists, [])).toEqual([]);
  });
});

describe('the planner', () => {
  const { game, site } = company(), lists = [loop(site), [newStop('highport'), newStop(site)]];
  test('reckons by itself where there is no worker, one loop at a time', () => {
    const steps: (() => void)[] = [], done = vi.fn();
    const planner = createPlanner(() => { throw new Error('no workers here'); }, (next) => steps.push(next));
    planner.reckon(game, VI.id, lists, done);
    expect(done).not.toHaveBeenCalled();
    while (steps.length) steps.shift()!();
    expect(done).toHaveBeenCalledExactlyOnceWith(lists.map((stops) => forecast(game, VI.id, stops)));
  });
  test('answers the last question only, and none once it is put away', () => {
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null, onerror: null } as unknown as Worker, first = vi.fn(), second = vi.fn(), said = { days: 1, cr: 1, perDay: 1, loops: 1 };
    const planner = createPlanner(() => worker, () => {});
    const answer = (ask: number, i: number) => worker.onmessage!({ data: { ask, i, said } } as MessageEvent);
    planner.reckon(game, VI.id, lists, first);
    answer(1, 0);
    planner.reckon(game, VI.id, [lists[0]], second);
    answer(1, 1);
    answer(2, 0);
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    planner.reckon(game, VI.id, lists, first);
    planner.stop();
    answer(3, 0);
    answer(3, 1);
    expect(first).not.toHaveBeenCalled();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});

describe('a base', () => {
  test('says how each bay stands', () => {
    const { game, site } = company(), ordered = ok(orderBay(ok(orderBay(game, site, 'sun')), site, 'smelter')), deed = deedAt(ordered, site)!;
    const words = (d: Deed, at: number) => d.gallery!.bays.map((bay) => bayWord(d, bay, at));
    expect(words(deed, ordered.at)).toEqual(['Waits for 2 metals, 1 power cell', 'Waits for 2 machinery, 3 metals']);
    const fed = { ...deed, gallery: { ...deed.gallery!, store: { metals: 9, cells: 2, machinery: 4 } } };
    expect(words(fed, ordered.at)[0]).toBe('Its parts are here, and the drill comes to it next');
    const bay = (more: Partial<Bay>): Bay => ({ id: 'smelter', since: 0, ready: 10 * DAY, ...more });
    expect([bayState(bay({}), 9 * DAY), bayState(bay({}), 10 * DAY), bayState(bay({ rest: true }), 11 * DAY), bayState(bay({ ready: undefined }), 11 * DAY)]).toEqual(['cutting', 'open', 'rests', 'waits']);
    expect(cutShare(bay({}), 10 * DAY - (bays.smelter.days * DAY) / 2)).toBeCloseTo(0.5);
    const word = (more: Partial<Bay>, at = 12) => bayWord(deed, bay(more), at * DAY);
    expect([word({}), word({ ran: 1 }), word({ ran: 0.6 }), word({ ran: 0 }), word({ rest: true }), word({}, 9)]).toEqual(['Runs', 'Runs', 'Runs at 60%', 'Open, with nothing to do', 'Stands still', 'Being cut, 24h to go']);
    expect(ok(restBay({ ...game, deeds: [{ ...deed, gallery: { bays: [bay({})], store: {} } }] }, site, 0, true)).deeds[0].gallery!.bays[0].rest).toBe(true);
  });
  test('puts bays that only stand there in one row, and keeps one with an order by itself', () => {
    const { game, site } = company(), deed = deedAt(game, site)!, at = 20 * DAY;
    const open = (id: Bay['id'], more: Partial<Bay> = {}): Bay => ({ id, since: 0, ready: 10 * DAY, ran: 1, ...more });
    const list = [open('sun'), open('smelter'), open('sun'), open('smelter', { rest: true }), open('sun', { ready: undefined }), open('sun', { ready: 21 * DAY })];
    expect(bayRows({ ...deed, gallery: { bays: list, store: {} } }, at).map((row) => [row.id, row.index, row.n, row.state])).toEqual([['sun', 0, 2, 'open'], ['smelter', 1, 1, 'open'], ['smelter', 3, 1, 'rests'], ['sun', 4, 1, 'waits'], ['sun', 5, 1, 'cutting']]);
    expect(bayRows(deed, at)).toEqual([]);
  });
  test('lists its parts with where they are sold, and who calls', () => {
    const { game, site } = company(), ordered = ok(orderBay(game, site, 'sun')), rows = wantedAt(ordered, deedAt(ordered, site)!);
    expect(rows.map((row) => [row.goods, row.pods, row.coming])).toEqual([['metals', 2, 0], ['cells', 1, 0]]);
    for (const row of rows) expect(row.from.length).toBeGreaterThan(0);
    expect(callersAt(ordered, site)).toEqual([]);
    expect(callersAt(ok(startLine(ordered, VI.id, loop(site))), site).map((ship) => ship.name)).toEqual([VI.name]);
    expect([liesBy(game, site), liesBy({ ...game, inPort: false }, site), liesBy({ ...game, world: 'earth' }, site)]).toEqual([rockOf(site)!.site!.near === 'ceres', false, false]);
    expect(slipAt(game, deedAt(game, site)!)).toBeUndefined();
  });
  test('has a place on its drawing for every bay, in the rock and apart from each other', () => {
    for (const { game, site } of [captain()]) {
      const rock = rockOf(site)!, ground = crown(rock), of = galleryFor(rock.metres);
      const plants = bayIds.filter((id) => id !== 'sun').slice(0, of).map((id): Bay => ({ id, since: 0 })), suns = Array.from({ length: of }, (): Bay => ({ id: 'sun', since: 0 }));
      for (const list of [[], plants, suns, [suns[0], ...plants.slice(0, 3)]]) {
        const { inside, outside } = placed(list, of, ground);
        expect(inside.length + outside.length).toBe(of);
        for (const spot of inside) {
          expect(spot.x).toBeGreaterThanOrEqual(0);
          expect(spot.x + spot.w).toBeLessThanOrEqual(CUTAWAY.w);
          expect(spot.y + spot.h).toBeLessThanOrEqual(CUTAWAY.h);
          expect(spot.y).toBeGreaterThan(groundAt(ground, spot.x + spot.w / 2));
          for (const other of inside) if (other !== spot) expect(spot.x + spot.w <= other.x || other.x + other.w <= spot.x || spot.y + spot.h <= other.y || other.y + other.h <= spot.y).toBe(true);
        }
        expect(new Set(outside.map((spot) => spot.x)).size).toBe(outside.length);
      }
      expect(game.deeds).toHaveLength(1);
    }
    for (const id of bayIds) expect(bayMarks[id]).toMatch(/^M/);
  });
});
