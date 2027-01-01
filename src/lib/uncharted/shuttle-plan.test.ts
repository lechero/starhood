import { describe, expect, it } from 'vitest';
import { captainOf } from './captains';
import { hires } from './crew';
import { castOffHold, courseHold, feeDue, tick } from './game';
import { readGame } from './save';
import { fillOrder } from './shipboard';
import { bookingOf, launchShuttle, localRuns, shuttleOffers } from './shuttle';
import { atArrival, bestPlan, bookBest, bookRun, fits, flightPlan, giveBack, planFor, runsIn, type Ahead } from './shuttle-plan';
import { BURN_MARGIN, MAX_PLAN, runsOf } from './shuttle-roster';
import { balance, facts, lying, ok, refusal } from './test-kit';
import { DAY, HOUR, type Game } from './types';

const restore = (g: Game) => readGame(JSON.parse(JSON.stringify(g)))!;
const paid = (game: Game): Game => ({ ...game, call: game.call && { ...game.call, berthPaid: true } });
const pilot = (({ id, name, station, wage, skill }) => ({ id, name, station, wage, skill, work: 0 }))(hires.find((p) => p.station === 'pilot')!);
const two = (game: Game): Game => ({
  ...game, crew: [...game.crew, pilot], upgrades: { cradles: 1 }, craft: [{ kind: 'wren', name: 'Wren One' }, { kind: 'lark', name: 'Lark Two' }],
});
const parked = (at: number, world = 'earth') => facts(at, world, 'parked');
const waiting = (at: number, leaves: number) => ({ ...facts(at, 'earth', 'waiting'), leaves,
  transfer: { origin: 'earth', target: 'moon', drive: 1, start: 0, arrival: leaves + DAY } });
const moon: Ahead = { town: 'shackleton', at: 2.5 * DAY };
const under = (at: number, target = 'moon') => ({ ...facts(at, 'earth', 'burning'), transfer: { origin: 'earth', target, drive: 1, start: 0, arrival: moon.at } });
const nets = (game: Game) => (game.plan ?? []).reduce((n, r) => n + r.gross - r.fuel, 0);

describe('booked shuttle runs', () => {
  it('fly one after another with a single boat, and leave on the minute in one long step of the clock', () => {
    const game = lying();
    let plan = game;
    for (const run of localRuns(game).slice(0, 3)) plan = ok(bookRun(plan, run.id));
    // The first leaves as soon as it is booked. The clock need not run for that.
    expect(runsOf(plan)).toMatchObject([{ since: 0 }]);
    expect(plan.plan).toHaveLength(2);
    const { flights, misses } = flightPlan(plan, plan.plan!);
    expect(misses).toEqual([]);
    expect(flights.map((f) => f.since)).toEqual([runsOf(plan)[0].until, flights[0].until]);
    const end = flights[1].until;
    const slow = Array.from({ length: Math.ceil(end / 60) + 1 }, (_, n) => n * 60).reduce((g, at) => tick(g, parked(at)), restore(plan));
    const jump = tick(restore(plan), parked(slow.at));
    for (const done of [slow, jump]) {
      expect(done.plan).toBeUndefined();
      expect(runsOf(done)).toEqual([]);
      expect(done.purse).toBe(game.purse + nets(plan) + runsOf(plan)[0].gross - runsOf(plan)[0].fuel);
      expect(done.purse).toBe(balance(done));
      expect(done.tally.shuttleRuns).toBe(3);
    }
    const midway = tick(plan, parked(flights[0].since + HOUR / 2));
    expect(runsOf(midway)).toHaveLength(1);
    expect(midway.plan).toHaveLength(1);
    expect(restore(midway)).toEqual(midway);
  });

  it('takes a run off the board while it is booked, and puts it back', () => {
    const game = lying();
    const [first, run] = localRuns(game);
    const out = ok(bookRun(game, first.id));
    const booked = ok(bookRun(out, run.id));
    expect(localRuns(booked).some((r) => r.slot === run.slot)).toBe(false);
    expect(refusal(bookRun(booked, run.id))).toMatch(/changed/);
    const back = giveBack(booked, 0);
    expect('plan' in back).toBe(false);
    expect(localRuns(back).map((r) => r.id)).toEqual(localRuns(out).map((r) => r.id));
  });

  it('gives two boats two pilots, no pods to a Lark, and the passengers to her', () => {
    const game = two(lying());
    const { flights } = flightPlan(game, bestPlan(game));
    for (const { run, cradle } of flights) if (run.manifest.pods) expect(cradle).toBe(0);
    for (const a of flights) for (const b of flights) {
      if (a === b || a.until <= b.since || b.until <= a.since) continue;
      expect(a.cradle).not.toBe(b.cradle);
      expect(a.pilot).not.toBe(b.pilot);
    }
    expect(new Set(flights.map((f) => f.cradle)).size).toBe(2);
    const first = ok(bookBest(game));
    expect(runsOf(first)).toHaveLength(2);
    expect(first.plan).toHaveLength(flights.length - 2);
    expect(first.call!.portLaunch).toBe(true);
  });

  it('books no more than a captain can keep an eye on', () => {
    const game = lying();
    const full = { ...game, plan: Array.from({ length: MAX_PLAN }, () => bookingOf(localRuns(game)[0])) };
    expect(refusal(bookRun(full, localRuns(game)[1].id))).toMatch(/12 runs/);
    expect(bestPlan(full)).toEqual([]);
    expect(refusal(bookRun({ ...game, craft: [] }, localRuns(game)[0].id))).toMatch(/Buy a shuttle/);
  });

  it('waits for the loading crew, and gives a run back when its offer ends or the order is gone', () => {
    const game = lying();
    const run = localRuns(game)[0];
    const busy = ok(bookRun({ ...game, busy: { until: 2 * HOUR, what: 'Loading food' } }, run.id));
    expect(runsOf(busy)).toEqual([]);
    expect(runsOf(tick(busy, parked(HOUR)))).toEqual([]);
    expect(runsOf(tick(busy, parked(2.5 * HOUR)))[0].since).toBe(2 * HOUR);
    const late = tick({ ...busy, busy: { until: 5 * DAY, what: 'A refit' } }, parked(4 * DAY));
    expect(late.plan).toBeUndefined();
    expect(late.log.some((l) => l.text.includes('the offer ended'))).toBe(true);
    const freight = shuttleOffers(game).find((r) => r.cargo)!;
    const waits = ok(bookRun({ ...game, busy: { until: 30, what: 'Loading food' } }, freight.id));
    const gone = tick(fillOrder(waits, freight.cargo!.key, 99), parked(60));
    expect(gone.plan).toBeUndefined();
    expect(runsOf(gone)).toEqual([]);
    expect(gone.log.some((l) => l.text.includes(freight.captain.name))).toBe(true);
  });
});

describe('runs before a burn', () => {
  it('lets her commit to a burn with a boat out that is home in time', () => {
    const game = paid(lying());
    const out = ok(launchShuttle(game, localRuns(game)[0].id, 0));
    const { until } = runsOf(out)[0];
    const ask = { from: 'earth', to: 'moon', seconds: DAY, fuelKg: 1_000 };
    expect(courseHold(out, ask)).toMatch(/Wait for the shuttle/);
    expect(courseHold(out, { ...ask, burn: until + BURN_MARGIN - 1 })).toMatch(/Wait for the shuttle/);
    expect(courseHold(out, { ...ask, burn: until + BURN_MARGIN })).toBeUndefined();
    expect(castOffHold(out)).toMatch(/Wait for the shuttle/);
    // The docking fee can be paid from the course sheet all the same.
    const owing = ok(launchShuttle(lying(), localRuns(lying())[0].id, 0));
    expect(feeDue(owing)).toBeUndefined();
    expect(feeDue(owing, until + BURN_MARGIN)).toBe(30);
  });

  it('flies what fits while she waits, and nothing is out when she burns', () => {
    const game = paid(two(lying()));
    const burn = 3 * HOUR;
    let now = tick(game, waiting(60, burn));
    expect(now.leaves).toBe(burn);
    expect(now.call?.town).toBe('highport');
    const late = bestPlan(game).length;
    const fit = bestPlan(now);
    expect(fit.length).toBeGreaterThan(1);
    expect(fit.length).toBeLessThan(late);
    now = ok(bookBest(now));
    for (let at = 60; at < burn; at += 300) now = tick(now, waiting(at, burn));
    expect(runsOf(now)).toEqual([]);
    expect(now.tally.shuttleRuns).toBe(fit.length);
    const [left] = localRuns(now);
    expect(refusal(launchShuttle(now, left.id, now.at))).toMatch(/before the burn/);
    expect(refusal(bookRun(now, left.id))).toMatch(/before the burn/);
    const gone = tick(now, under(burn + 60));
    expect('leaves' in gone).toBe(false);
  });

  it('gives back what was booked for later when she leaves', () => {
    const game = paid(lying());
    let now = game;
    for (const run of localRuns(game).slice(0, 3)) now = ok(bookRun(now, run.id));
    now = tick(now, waiting(60, 1.5 * HOUR));
    expect(runsOf(now)).toHaveLength(1);
    expect(now.plan).toHaveLength(2);
    now = tick(tick(now, waiting(1.4 * HOUR, 1.5 * HOUR)), under(1.5 * HOUR + 60));
    expect(now.plan).toBeUndefined();
    expect(now.log.some((l) => l.text.includes('2 booked runs at Highport'))).toBe(true);
    expect(now.tally.shuttleRuns).toBe(1);
  });
});

describe('runs booked before she is there', () => {
  it('shows the board of the day she arrives, and leaves on arrival', () => {
    let now = tick(paid(lying()), under(HOUR));
    const offers = runsIn(now, moon);
    expect(offers.length).toBeGreaterThan(4);
    for (const run of offers.slice(0, 2)) now = ok(bookRun(now, run.id, moon));
    expect(runsIn(now, moon).some((r) => r.slot === offers[0].slot)).toBe(false);
    now = restore(tick(now, under(DAY)));
    expect(now.plan).toHaveLength(2);
    expect(runsOf(now)).toEqual([]);
    now = tick(now, facts(moon.at, 'moon', 'arrived'));
    expect(runsOf(now)).toHaveLength(1);
    expect(runsOf(now)[0]).toMatchObject({ since: moon.at, route: offers[0].route, gross: offers[0].gross });
    expect(now.plan).toHaveLength(1);
    const earned = now.purse;
    now = tick(now, parked(moon.at + 4 * HOUR, 'moon'));
    expect(now.plan).toBeUndefined();
    expect(now.purse).toBe(earned + offers[0].net + offers[1].net);
    expect(localRuns(now).some((r) => r.slot === offers[0].slot)).toBe(false);
  });

  it('keeps a booking that is a day late, and none for a town she does not reach', () => {
    const start = tick(paid(lying()), under(HOUR));
    const booked = ok(bookRun(start, runsIn(start, moon)[0].id, moon));
    const late = tick(booked, facts(moon.at + DAY, 'moon', 'arrived'));
    expect(runsOf(late)).toHaveLength(1);
    const turned = tick(booked, under(DAY, 'mars'));
    expect(turned.plan).toBeUndefined();
    expect(turned.log.some((l) => l.text.includes('bound for Phobos Yard'))).toBe(true);
    const back = tick(booked, facts(DAY, 'earth', 'arrived'));
    expect(back.plan).toBeUndefined();
  });

  it('may be booked from the berth for the next port, beside the runs of this one', () => {
    const game = paid(lying());
    let now = ok(bookRun(game, localRuns(game)[0].id));
    now = ok(bookRun(now, runsIn(now, moon)[0].id, moon));
    now = tick(now, parked(3 * HOUR));
    expect(planFor(now, 'highport')).toEqual([]);
    expect(planFor(now, 'shackleton')).toHaveLength(1);
    expect(now.tally.shuttleRuns).toBe(1);
  });

  it('works the same toward a captain in orbit', () => {
    const game = lying();
    const to: Ahead = { town: 'highport', at: 2 * HOUR, alongside: 'fleet/vigil' };
    const passage = { ...facts(HOUR, 'earth', 'coasting'), withShip: true };
    let now = tick(game, passage);
    const run = runsIn(now, to)[0];
    expect(run.client.name).toBe(captainOf('fleet/vigil')!.name);
    now = tick(ok(bookRun(now, run.id, to)), { ...passage, elapsed: 1.5 * HOUR });
    expect(now.plan).toHaveLength(1);
    now = tick(now, { ...facts(2 * HOUR, 'earth', 'parked'), withShip: true });
    expect(runsOf(now)).toHaveLength(1);
  });

  it('reckons with the boats as they will be, and says what does not fit', () => {
    const game = lying();
    const there = atArrival({ ...game, busy: { until: 9 * DAY, what: 'A refit' } }, moon);
    expect(there).toMatchObject({ world: 'moon', inPort: true, at: moon.at });
    expect(there.busy).toBeUndefined();
    const run = runsIn(game, moon)[0];
    expect(fits(game, run, moon).flight!.since).toBe(moon.at);
    expect(fits(game, run, moon, moon.at + HOUR).miss).toBe('burn');
    const lark: Game = { ...game, craft: [{ kind: 'lark', name: 'Lark One' }] };
    const freight = runsIn(lark, moon).find((r) => r.cargo)!;
    expect(refusal(bookRun(lark, freight.id, moon))).toMatch(/Wren/);
  });

  it('opens a save with a broken plan as no game at all', () => {
    const game = lying();
    const run = bookingOf(localRuns(game)[0]);
    expect(readGame({ ...game, plan: [run] })).toBeDefined();
    expect(readGame({ ...game, plan: [{ ...run, gross: 0 }] })).toBeUndefined();
    expect(readGame({ ...game, plan: Array.from({ length: MAX_PLAN + 1 }, () => run) })).toBeUndefined();
  });
});
