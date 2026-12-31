import { expect, it } from 'vitest';
import { tick } from './game';
import { payBerth } from './harbour';
import { accept, board, handOver, load, settlement } from './jobs';
import { moonArrival, moonFlight, shackletonAdvice } from './shakedown';
import { advanceStory, leaveStory, nextOrder, readCard } from './story';
import { facts, lying, ok } from './test-kit';
import { cr, DAY } from './types';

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
