import { describe, expect, it, vi } from 'vitest';
import type { StoryView } from '../lib/story/story';
import { operationsPicture, operationsWord, type OperationsDesk } from './operations-picture';
import { ShipSession } from './ship-session';

vi.stubGlobal(
  'Worker',
  class {
    postMessage() {}
    terminate() {}
  },
);

/** Aurora at her first berth, with nothing planned. */
function desk(over: Partial<OperationsDesk> = {}, story = false): OperationsDesk {
  const session = new ShipSession(() => {}, 2451545);
  session.nav.discard();
  if (story) session.beginStory();
  const status = session.snapshot(true);
  return {
    status,
    fleet: session.fleet,
    story: status.story,
    drill: 'Fleet exercise',
    muster: true,
    refuel: false,
    holds: { go: () => undefined },
    ...over,
  };
}
const ids = (offers: { id: string }[]) => offers.map((offer) => offer.id);

describe('the one thing to do next', () => {
  it('sends an idle ship to the destinations', () => {
    const { next, open } = operationsPicture(desk());
    expect(next).toMatchObject({ kind: 'open', call: { deed: { to: 'destinations' } } });
    // What the card asks for is not offered a second time.
    expect(ids(open)).not.toContain('course');
    expect(ids(open)).toContain('fabricate');
  });

  it('puts the story order before an open choice, and a raid before the order', () => {
    const told = desk({}, true);
    const order = operationsPicture(told).next;
    expect(order).toMatchObject({ kind: 'order', title: 'Sail to the Moon' });
    expect(order.call).toMatchObject({ word: 'Plot the Moon', deed: { to: 'go', where: 'moon' } });
    const raid = { claim: 'Occator brine', names: ['Rust Heron'], left: 3600, engaged: false } as StoryView['raid'];
    const raided = operationsPicture({ ...told, story: { ...told.story!, raid } });
    expect(raided.next).toMatchObject({ kind: 'raid', call: { deed: { to: 'go', where: 'battle' } } });
  });

  it('says why a held order waits and leads with what can be done', () => {
    const told = desk({ holds: { go: () => 'Aurora is lost' } }, true);
    const { next } = operationsPicture(told);
    expect(next.why).toBe('Aurora is lost.');
    expect(next.call.hold).toBeUndefined();
  });

  it('offers to fill the tanks when a plan only wants fuel', () => {
    const base = desk({ refuel: true });
    const status = { ...base.status, planning: true, target: 'earth', course: null, plot: null };
    const short = { ...status, error: 'Insufficient fuel. Need 140.2 km/s Δv, have 136.5.' };
    expect(operationsPicture({ ...base, status: short }).next).toMatchObject({
      kind: 'fuel',
      call: { deed: { to: 'refuel' } },
    });
    // With no tanks to fill there, only another destination helps.
    expect(operationsPicture({ ...base, refuel: false, status: short }).next).toMatchObject({
      kind: 'course',
      call: { deed: { to: 'destinations' } },
    });
  });
});

describe('what can be started', () => {
  it('sets apart what is held, each with a reason that ends as a sentence', () => {
    const { open, shut } = operationsPicture(
      desk({ holds: { battle: 'Recover the craft first', go: () => undefined } }),
    );
    expect(ids(open)).not.toContain('battle');
    expect(shut.find((offer) => offer.id === 'battle')?.hold).toBe('Recover the craft first.');
    expect(open.every((offer) => !offer.hold)).toBe(true);
    expect(shut.every((offer) => /[.!?]$/.test(offer.hold!))).toBe(true);
  });

  it('keeps a plan in sight while a raid comes first, since it holds the clock', () => {
    const told = desk({}, true);
    const raid = { claim: 'Occator brine', names: ['Rust Heron'], left: 3600, engaged: false } as StoryView['raid'];
    const status = { ...told.status, planning: true, target: 'mars' };
    const { next, open } = operationsPicture({ ...told, status, story: { ...told.story!, raid } });
    expect(next.kind).toBe('raid');
    expect(open[0]).toMatchObject({ id: 'course', name: 'Course to Mars', deed: { to: 'course' } });
  });

  it('never lists the same work twice', () => {
    for (const story of [false, true]) {
      const { open, shut } = operationsPicture(desk({}, story));
      const all = ids([...open, ...shut]);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('gives the tab a word', () => {
    expect(operationsWord(operationsPicture(desk()))).toBeTruthy();
  });
});

it('opens the payment review once instead of suggesting another departure', () => {
  const d = desk({ mission: { name: 'Moon express', ready: true, pay: '1,200 cr' } });
  const result = operationsPicture(d);
  expect(result.next.call.deed).toEqual({ to: 'jobs' });
  expect(result.next.head).toContain('1,200 cr');
  expect(ids(result.open)).not.toContain('jobs');
});

it('separates local shuttles, station work, bounties and practice', () => {
  const { open } = operationsPicture(desk());
  const actions = open.filter((item) => ['haul', 'jobs', 'hunt', 'battle'].includes(item.id));
  expect(new Set(actions.map((a) => a.word)).size).toBe(actions.length);
  expect(open.find((o) => o.id === 'battle')?.word).toBe('Practice');
});
