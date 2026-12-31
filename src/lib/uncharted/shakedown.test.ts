import { expect, it } from 'vitest';
import { tick } from './game';
import { buyFuel, buyProvisions, departureBill, payBerth, payCrew, settleBill } from './harbour';
import { accept, board, handOver, load, settlement } from './jobs';
import { berthing, marsOffer, moonArrival, moonFlight, officeAdvice, phobosAdvice, shackletonAdvice, turnOnWord } from './shakedown';
import { advanceStory, leaveStory, nextOrder, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import { cr, DAY, type Game } from './types';

it('guides the signed Phobos load through the port clock, fees, wages, fuel, stores and deadline', () => {
  let g = lying('shackleton');
  const job = board(g, 'shackleton').find(o => o.id === 'first-propellant')!;
  expect(phobosAdvice(g, 'jobs', 11000)).toBeUndefined();
  g = ok(accept(g, job));
  expect(phobosAdvice(g, 'jobs', 11000)).toMatchObject({ pick: job.id, text: expect.stringMatching(/Load it.*18 pods/) });
  expect(phobosAdvice(g, undefined, 11000)?.door).toBe('jobs');
  expect(phobosAdvice(g, 'bar', 11000)).toBeUndefined();
  expect(phobosAdvice(leaveStory(g), 'jobs', 11000)).toBeUndefined();
  expect(phobosAdvice({ ...g, jobs: [{ ...g.jobs[0], recipient: 'fleet/courier' }] }, 'jobs', 11000)).toBeUndefined();
  g = ok(load(g, job.id));
  expect(phobosAdvice(g, 'jobs', 11000)).toBeUndefined();
  g = tick(g, facts(g.busy!.until + 1, 'moon', 'parked', 1, 11000));
  const office = (fuel = 11000) => phobosAdvice(g, 'harbour', fuel);
  expect(phobosAdvice(g, 'jobs', 11000)).toMatchObject({ door: 'harbour', text: expect.stringContaining('18 pods aboard') });
  // One bill for the lot, and the ledger still shows each line of it.
  const bill = departureBill(g, 'phobos-yard', 11000)!;
  expect(bill.rows.map(row => row.what)).toEqual(['berth', 'wages', 'fuel', 'stores']);
  expect(office()).toMatchObject({ pick: 'bill', text: expect.stringMatching(/fees, wages, fuel and food/) });
  // Not a credit for the fees: two pods are free, and the job paid in advance is cut to fit them.
  expect(phobosAdvice({ ...g, purse: 0 }, 'harbour', 11000)).toMatchObject({ door: 'jobs', text: expect.stringContaining('pays up front') });
  expect(board({ ...g, purse: 0 }, 'shackleton').find(o => o.advance)?.pods).toBe(2);
  const before = g;
  g = ok(settleBill(g, bill));
  expect(before.purse - g.purse).toBe(bill.total);
  expect(g.ledger.slice(0, 4).map(row => row.kind)).toEqual(['Provisions', 'Fuel', 'Wages', 'Berth']);
  expect(office(12000)).toMatchObject({ course: 'phobos-yard', text: expect.stringContaining('left on the contract') });
  // Paid line by line at the counter it comes to the same.
  const byHand = ok(buyProvisions(ok(buyFuel(ok(payCrew(ok(payBerth(before)))), 'shackleton', bill.kg)), 'shackleton', bill.days));
  expect(byHand.purse).toBe(g.purse);
});

it('names the run to Mars once the Moon jobs are paid, and stops when it is signed or sailed', () => {
  const moon = lying('shackleton');
  const g: Game = { ...moon, story: { ...moon.story!, chapter: 3, read: 3 } };
  const offers = (now: Game) => () => board(now, 'shackleton', 4000);
  expect(marsOffer(g, 'jobs', offers(g))).toMatchObject({ pick: 'first-propellant', text: expect.stringContaining('18 pods') });
  expect(marsOffer(g, 'harbour', offers(g))?.door).toBe('jobs');
  expect(marsOffer(g, 'bar', offers(g))).toBeUndefined();
  const signed = ok(accept(g, offers(g)().find(o => o.id === 'first-propellant')!));
  expect(marsOffer(signed, 'jobs', offers(signed))).toBeUndefined();
  expect(marsOffer({ ...g, tally: { ...g.tally, visited: ['shackleton', 'phobos-yard'] } }, 'jobs', offers(g))).toBeUndefined();
  expect(marsOffer({ ...g, story: null }, 'jobs', offers(g))).toBeUndefined();
});

it('asks for the least that will do when the purse is thin, and says what is missing when even that is too much', () => {
  const rich = lying('shackleton');
  const full = departureBill(rich, 'phobos-yard', 4000)!;
  const least = departureBill({ ...rich, purse: full.total - 1 }, 'phobos-yard', 4000)!;
  expect(least.total).toBeLessThan(full.total);
  expect(least.short).toBe(0);
  expect(4000 + least.kg).toBeGreaterThanOrEqual(least.trip.fuelKg);
  const poor = { ...rich, purse: 100 };
  const bill = departureBill(poor, 'phobos-yard', 4000)!;
  expect(bill.short).toBeGreaterThan(0);
  expect(settleBill(poor, bill)).toHaveProperty('no');
  expect(officeAdvice(poor, 4000, 'phobos-yard')?.text).toContain('short');
  expect(departureBill(rich, 'shackleton', 4000)).toBeUndefined();
});

function crossing(ids: string[]) {
  let g = ok(payBerth(readCard(lying())));
  for (const id of ids) {
    g = ok(accept(g, board(g, 'highport', 12000).find(o => o.id === id)!));
    g = ok(load(g, id));
    g = tick(g, facts(g.busy!.until + 1, 'earth', 'parked'));
  }
  g = { ...g, story: { ...g.story!, chapter: 2, read: 2 } };
  return tick(g, facts(g.at + 60, 'earth', 'accelerating'));
}

it.each(['first-machinery', 'first-survey'])('follows both jobs through docking and a first handover of %s', (id) => {
  const flight = crossing(['first-machinery', 'first-survey']);
  expect(moonFlight(flight, 'braking', 'Selene 01')).toMatch(/Shackleton Port.*docks us at Selene 01/);
  expect(moonFlight(flight, 'coasting', 'Selene 01', 0.2)).toMatch(/Engines off/);
  expect(berthing('mars')).not.toBe(berthing('moon'));
  // The turn is told of before it comes. On this crossing it waits for the captain's word.
  expect(moonFlight(flight, 'coasting', 'Selene 01', 0.7)).toMatch(/Next we turn round/);
  expect(moonFlight(flight, 'flipping', 'Selene 01')).toMatch(/Round we go/);
  expect(turnOnWord(flight)).toBe(true);
  expect(turnOnWord({ ...flight, story: { ...flight.story!, chapter: 3 } })).toBe(false);
  expect(turnOnWord(leaveStory(flight))).toBe(false);
  expect(shackletonAdvice(flight)).toBeUndefined();
  let g = tick(flight, facts(flight.at + 1.1 * DAY, 'moon'));
  expect(moonFlight(g, 'braking')).toBeUndefined();
  expect(shackletonAdvice(g)?.door).toBe('jobs');
  expect(shackletonAdvice(g, 'bar')).toBeUndefined();
  expect(shackletonAdvice(g, 'jobs')?.pick).toBe('first-machinery');
  const due = moonArrival(g)!;
  // What broke on the way is mended meanwhile. We are paid first.
  const mending = { ...g, busy: { until: g.at + 12 * 3600, what: 'Mending what broke on the way' } };
  expect(shackletonAdvice(mending, 'jobs')?.pick).toBe('first-machinery');
  ok(handOver(mending, id));
  expect(due.jobs).toHaveLength(2);
  expect(shackletonAdvice(g)?.text).toContain(cr(due.pay));
  const before = g.purse;
  g = advanceStory(ok(handOver(g, id)));
  expect(nextOrder(g)?.id).toBe('paid');
  const other = g.jobs[0];
  const advice = shackletonAdvice(g, 'jobs');
  expect(advice?.pick).toBe(other.id);
  expect(advice?.text).toContain(cr(settlement(g, other).total));
  if (other.party) expect(advice?.text).toContain('tip');
  g = advanceStory(ok(handOver(g, other.id)));
  expect(g.purse - before).toBe(due.pay);
  expect(g.story?.chapter).toBe(3);
  expect(shackletonAdvice(g, 'jobs')).toBeUndefined();
  expect(g.jobs).toHaveLength(0);
});

it('allows just one job, uses late settlement, and leaves free play alone', () => {
  const flight = crossing(['first-machinery']);
  const g = tick(flight, facts(flight.at + 5 * DAY, 'moon'));
  expect(moonArrival(g)?.pay).toBe(settlement(g, g.jobs[0]).total);
  expect(moonArrival(leaveStory(g))).toBeUndefined();
  expect(moonArrival({ ...g, jobs: [{ ...g.jobs[0], recipient: 'fleet/courier' }] })).toBeUndefined();
  expect(advanceStory(ok(handOver(g, g.jobs[0].id))).story?.chapter).toBe(3);
});
