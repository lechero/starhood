import { expect, it } from 'vitest';
import { tick } from './game';
import { buyFuel, buyProvisions, crossingSupplies, payBerth, payCrew } from './harbour';
import { accept, board, handOver, load, settlement } from './jobs';
import { moonArrival, moonFlight, phobosAdvice, shackletonAdvice } from './shakedown';
import { advanceStory, leaveStory, nextOrder, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import { cr, DAY } from './types';

it('guides the signed Phobos load through the port clock, fees, wages, fuel, stores and deadline', () => {
  let g = lying('shackleton');
  const job = board(g, 'shackleton').find(o => o.id === 'first-propellant')!;
  expect(phobosAdvice(g, 'jobs', 11000)).toBeUndefined();
  g = ok(accept(g, job));
  expect(phobosAdvice(g, 'jobs', 11000)).toMatchObject({ pick: job.id, text: expect.stringMatching(/Load it.*18 pods.*Skip ahead/) });
  expect(phobosAdvice(g, undefined, 11000)?.door).toBe('jobs');
  expect(phobosAdvice(g, 'bar', 11000)).toBeUndefined();
  expect(phobosAdvice(leaveStory(g), 'jobs', 11000)).toBeUndefined();
  expect(phobosAdvice({ ...g, jobs: [{ ...g.jobs[0], recipient: 'fleet/courier' }] }, 'jobs', 11000)).toBeUndefined();
  g = ok(load(g, job.id));
  expect(phobosAdvice(g, 'jobs', 11000)).toBeUndefined();
  g = tick(g, facts(g.busy!.until + 1, 'moon', 'parked', 1, 11000));
  const office = (fuel = 11000) => phobosAdvice(g, 'harbour', fuel)?.text;
  expect(phobosAdvice(g, 'jobs', 11000)).toMatchObject({ door: 'harbour', text: expect.stringContaining('18 pods aboard') });
  expect(office()).toContain('docking fees');
  expect(phobosAdvice({ ...g, purse: 0 }, 'harbour', 11000)?.text).toContain('shuttle');
  g = ok(payBerth(g));
  expect(office()).toContain('Crew wages');
  g = ok(payCrew(g));
  expect(office()).toContain('Fill the tanks');
  g = ok(buyFuel(g, 'shackleton', 1000));
  const trip = crossingSupplies(g, 'shackleton', 'phobos-yard');
  expect(office(12000)).toContain('Provisions');
  g = ok(buyProvisions(g, 'shackleton', trip.stores));
  expect(office(12000)).toMatch(/Navigation.*deadline/);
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
  expect(moonFlight(flight, 'braking', 'Selene 01')).toMatch(/Selene 01.*dock/);
  expect(shackletonAdvice(flight)).toBeUndefined();
  let g = tick(flight, facts(flight.at + 1.1 * DAY, 'moon'));
  expect(moonFlight(g, 'braking')).toBeUndefined();
  expect(shackletonAdvice(g)?.door).toBe('jobs');
  expect(shackletonAdvice(g, 'bar')).toBeUndefined();
  expect(shackletonAdvice(g, 'jobs')?.pick).toBe('first-machinery');
  const due = moonArrival(g)!;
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
