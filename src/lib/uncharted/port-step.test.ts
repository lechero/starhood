import { describe, expect, it } from 'vitest';
import { tick } from './game';
import { buyProvisions, departureBill, payBerth } from './harbour';
import { accept, board, load } from './jobs';
import { LOW_STORES, portStep } from './port-step';
import { LIMP_HULL } from './raiders';
import { rocksIn } from './rocks';
import { debtAdvice, stockUp } from './shakedown';
import { leaveStory } from './story';
import { ownPods, stow } from './goods';
import { buyLoad, runTo } from './straight-run';
import { DEC_2026, facts, lying, ok } from './test-kit';
import { DAY, cr, townIds, type Game, type PlaceId, type TownId } from './types';
import { towns } from './towns';

const free = (town: TownId, seed = 3): Game => leaveStory(lying(town, seed));
const step = (g: Game, place?: PlaceId, fuel = 4000) => portStep(g, place, fuel, () => board(g, g.call!.town, fuel));
/** A step the captain can act on: somewhere to go, something to press, or the next port. */
const leads = (s: ReturnType<typeof step>) => !!(s.door || s.pick || s.course || s.skip || s.local);

describe('Pip’s next step in port', () => {
  it('is never missing, at any counter of any port, rich or poor, on any day', () => {
    for (const town of townIds) for (let seed = 1; seed <= 6; seed++) for (const purse of [0, 40, 900, 60_000]) {
      const g = { ...free(town, seed), purse, at: seed * 3 * DAY };
      for (const place of [undefined, ...towns[town].places]) {
        const tip = step(g, place, seed * 1500);
        expect(leads(tip), [town, seed, purse, place, tip.text].join(' · ')).toBe(true);
        expect(tip.title && tip.text).toBeTruthy();
        // A key that leads to the counter she stands at leads nowhere.
        expect(tip.door, tip.text).not.toBe(place ?? 'nowhere');
      }
    }
  });
  it('says at the counter what it sent the captain there for', () => {
    const g = { ...free('shackleton'), purse: 9_000 };
    const away = step(g);
    expect(away).toMatchObject({ door: 'jobs', title: 'Find the next job' });
    const there = step(g, 'jobs');
    expect(board(g, 'shackleton', 4000).map(o => o.id)).toContain(there.pick);
  });
  it('goes from the dock to the harbour office to the course, one step at a time', () => {
    let g: Game = { ...free('shackleton'), purse: 20_000 };
    const job = board(g, 'shackleton').find(o => o.to === 'phobos-yard' && o.pods)!;
    g = ok(accept(g, job));
    expect(step(g)).toMatchObject({ door: 'jobs', title: expect.stringMatching(/^Load /) });
    expect(step(g, 'jobs').pick).toBe(job.id);
    g = ok(load(g, job.id));
    g = tick(g, facts(g.busy!.until + 1, 'moon', 'parked', 1, 4000));
    expect(step(g)).toMatchObject({ door: 'harbour', title: 'Stock up for Phobos Yard' });
    expect(step(g, 'harbour')).toMatchObject({ pick: 'bill' });
    g = ok(payBerth(ok(buyProvisions(g, 'shackleton'))));
    expect(step({ ...g, owed: 0 }, 'harbour', 12_000)).toMatchObject({ course: 'phobos-yard' });
  });
  describe('the straight run to Ceres', () => {
    /** Highport with an empty job board, so many days after Christmas 2026. */
    const quiet = (purse: number, day = 0, seed = 3): Game => ({ ...leaveStory(lying('highport', seed, DEC_2026)), purse, at: day * DAY });
    const next = (g: Game, place?: PlaceId, fuel = 400, offers = [] as ReturnType<typeof board>) => portStep(g, place, fuel, () => offers);
    it('goes from the exchange to the harbour office to the course while the window is open', () => {
      let g = quiet(8_000);
      expect(next(g)).toMatchObject({ door: 'exchange', title: 'Buy cargo for Occator Exchange', text: expect.stringMatching(/Flying straight there leaves us about .* Good window until/) });
      expect(next(g, 'exchange')).toMatchObject({ pick: 'runs', text: expect.stringMatching(/^Load \d+ \w+/) });
      g = ok(buyLoad(g, 'highport', runTo(g, 'highport', 'occator', 400).load));
      expect(ownPods(g, 'electronics')).toBeGreaterThan(4);
      expect(next(g)).toMatchObject({ door: 'harbour', title: 'Stock up for Occator Exchange' });
      // No job names the port, so the word itself does: without it the office has no one bill to show.
      const office = next(g, 'harbour'), bill = departureBill(g, office.bound!, 400)!;
      expect(g.jobs).toEqual([]);
      expect(office).toMatchObject({ pick: 'bill', bound: 'occator', text: expect.stringContaining('One bill for Occator Exchange') });
      expect(office.text).toContain(cr(bill.total));
      expect(bill).toMatchObject({ short: 0, ready: false });
      g = ok(payBerth(ok(buyProvisions(g, 'highport'))));
      expect(next({ ...g, owed: 0 }, undefined, 12_000)).toMatchObject({ course: 'occator', bound: 'occator', title: 'Plot a course to Occator Exchange' });
    });
    it('gives way to the run by Mars while the worlds stand badly, and the reason is given', () => {
      const shut = quiet(8_000, 80);
      expect(next(shut)).toMatchObject({ door: 'exchange', title: 'Buy cargo for Phobos Yard', text: expect.stringMatching(/By way of Mars is the better run.*Next good window/) });
      const laden = ok(buyLoad(shut, 'highport', runTo(shut, 'highport', 'occator', 400, 'phobos-yard').load));
      expect(next(laden)).toMatchObject({ door: 'harbour', title: 'Stock up for Phobos Yard' });
      expect(next(laden, 'harbour')).toMatchObject({ pick: 'bill', bound: 'phobos-yard' });
      // And when neither pays, she says so and names what does.
      const neither = ok(buyProvisions(ok(payBerth(quiet(8_000, 260))), 'highport', 30));
      expect(next(neither)).toMatchObject({ local: true, text: expect.stringMatching(/cost us more than it brings.*local shuttle run does pay/) });
    });
    it('waits behind work that pays more for a day, and behind the story’s first voyages', () => {
      const g = quiet(8_000), moon = board(g, 'highport', 400).filter(o => o.to === 'shackleton');
      expect(moon.length).toBeGreaterThan(0);
      expect(next(g, undefined, 400, moon)).toMatchObject({ door: 'jobs', title: 'Find the next job' });
      const told = { ...lying('highport', 3, DEC_2026), purse: 8_000 };
      expect(told.story?.chapter).toBe(1);
      expect(next(told).door).not.toBe('exchange');
    });
    it('does not give up the hold for a job that leaves less than our own goods in it', () => {
      const g = quiet(8_000, 0, 5), job = board(g, 'highport', 400).find(o => o.to === 'occator' && o.pods)!;
      // The same job, once for little more than the way costs and once well paid. It fills the hold.
      expect(next(g, undefined, 400, [{ ...job, pods: 32, pay: 3_100 }])).toMatchObject({ door: 'exchange', title: 'Buy cargo for Occator Exchange' });
      expect(next(g, undefined, 400, [{ ...job, pods: 32, pay: 7_000 }])).toMatchObject({ door: 'jobs', title: 'Find the next job' });
    });
    it('fills the hold with our own goods after a job for the belt', () => {
      let g = quiet(12_000, 0, 5);
      const job = board(g, 'highport', 400).find(o => o.to === 'occator' && o.pods && o.pods < 24)!;
      g = ok(load(ok(accept(g, job)), job.id));
      g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked', 1, 400));
      expect(next(g)).toMatchObject({ door: 'exchange', text: expect.stringMatching(/room to spare/) });
    });
  });
  it('sells the hold to clear a debt, and takes the job paid up front only when there is nothing to sell', () => {
    // As she docks at Ceres after the straight run: the last credits went into the cargo, the wages into the log.
    const bare: Game = { ...leaveStory(lying('occator', 4, DEC_2026)), purse: 0, owed: 1_384 };
    const laden = { ...bare, hold: stow(stow([], 'electronics', 8, 4_882), 'food', 16, 1_461) };
    for (const place of [undefined, 'harbour', 'jobs'] as const)
      expect(debtAdvice(laden, place), place).toMatchObject({ door: 'exchange', text: expect.stringMatching(/^We owe 1,\d+ cr here and have 0 cr\. Our .*electronics.* will bring [\d,]+ cr/) });
    // At the counter itself the step says what to press.
    expect(debtAdvice(laden, 'exchange')).toBeUndefined();
    expect(portStep(laden, 'exchange', 400, () => [])).toMatchObject({ title: 'Sell our cargo', pick: 'electronics' });
    expect(debtAdvice(bare, undefined)).toMatchObject({ door: 'jobs' });
    // A pod or two that leaves her in debt is no way out.
    expect(debtAdvice({ ...bare, hold: stow([], 'food', 2, 180) }, undefined)).toMatchObject({ door: 'jobs' });
  });
  it('sells what she brought before anything else, and keeps what pays better farther on', () => {
    const with_ = (town: TownId, goods: 'electronics' | 'food', cost: number, purse = 0) => ({ ...free(town), purse, hold: stow([], goods, 10, cost) });
    // The last credits went into the cargo: the fees are in the hold.
    expect(step(with_('occator', 'electronics', 6_100))).toMatchObject({ door: 'exchange', title: 'Sell our cargo', text: expect.stringMatching(/10 electronics will bring/) });
    expect(step(with_('occator', 'electronics', 6_100), 'exchange')).toMatchObject({ pick: 'electronics' });
    expect(step(with_('shackleton', 'electronics', 6_100, 5_000)).title).not.toBe('Sell our cargo');
    // Parts for a base on a rock of her own are not for sale.
    const miner = { ...with_('occator', 'food', 800, 5_000), deeds: [{ site: rocksIn(free('occator'), 'shallows')[0], day: 0, price: 0, taken: 0, state: 'held' }] } as unknown as Game;
    expect(step(miner).title).not.toBe('Sell our cargo');
  });
  it('sends a worn hull to the yard before the next crossing, and only while a point can be paid for', () => {
    const g = { ...free('shackleton'), purse: 5_000, hull: 20 };
    expect(step(g)).toMatchObject({ door: 'yard', title: 'Mend the hull' });
    expect(step(g, 'yard')).toMatchObject({ pick: 'repairs' });
    expect(step({ ...g, purse: 0 }).door).not.toBe('yard');
  });
  it('restocks low lockers once the berth is paid and no freight pays', () => {
    const g = { ...ok(payBerth({ ...free('shackleton'), purse: 5_000 })), provisions: 4 };
    const quiet = portStep(g, undefined, 4000, () => []);
    expect(quiet).toMatchObject({ door: 'harbour', text: expect.stringContaining('of food left') });
    expect(portStep(g, 'harbour', 4000, () => [])).toMatchObject({ pick: 'stores' });
    expect(LOW_STORES).toBeGreaterThan(1);
  });
  it('gives a way out of whatever holds her at a paid berth', () => {
    const paid = ok(payBerth({ ...free('shackleton'), purse: 5_000 }));
    const to = (g: Game, place?: PlaceId) => stockUp(g, place, 12_000, 'shackleton', 'phobos-yard', 'Lead');
    expect(to({ ...paid, hull: LIMP_HULL })).toMatchObject({ door: 'yard' });
    expect(to({ ...paid, busy: { what: 'Loading', until: paid.at + 3600 } as Game['busy'] })).toMatchObject({ skip: true });
    const wren = { ...paid.craft[0], away: { site: 'x', task: 'survey', since: 0, until: paid.at + 9 } } as unknown as Game['craft'][number];
    expect(to({ ...paid, craft: [wren] })).toMatchObject({ door: 'aboard', board: 'belt' });
  });
});
