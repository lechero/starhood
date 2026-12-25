import { afterEach, describe, expect, it, vi } from 'vitest';
import { partById } from '../fitting/components';
import { makeIssue, rareDrawings } from '../fitting/recipes';
import { emptyFleet, type Fleet } from './ship-dispatch';
import { findPlaces, settleFinds } from './ship-finds';
import { openIndustry, type Industry } from './ship-industry';

const hunted = (done: number): Fleet => {
  const fleet = emptyFleet();
  return { ...fleet, hunts: { ...fleet.hunts, done } };
};
const flown = (done: Record<string, number>): Fleet => {
  const fleet = emptyFleet();
  return { ...fleet, haulage: { ...fleet.haulage, done } };
};
const found = (before: Fleet, after: Fleet, industry: Industry = openIndustry()) => {
  const plans = settleFinds(before, after, industry).locker.plans;
  return plans.filter((id) => !industry.locker.plans.includes(id));
};

describe('drawings that no yard sells', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('turn up in three places, one at a time', () => {
    const { salvage, order, present } = findPlaces;
    expect(found(hunted(salvage.every - 1), hunted(salvage.every))).toHaveLength(1);
    expect(found(hunted(salvage.every), hunted(salvage.every + 1))).toEqual([]);
    // An order for material counts, and carrying a load does not.
    expect(found(flown({ 'earth/5': order.every - 1 }), flown({ 'earth/5': order.every }))).toHaveLength(1);
    expect(found(flown({ 'earth/0': order.every - 1 }), flown({ 'earth/0': order.every }))).toEqual([]);
    // Twenty runs for one world are a friendship. Twenty for two worlds are none yet.
    const near = { 'earth/0': present.every - 1, 'mars/1': 3 };
    expect(found(flown(near), flown({ ...near, 'earth/0': present.every }))).toHaveLength(1);
    expect(found(flown(near), flown({ ...near, 'mars/1': 4 }))).toEqual([]);
  });

  it('are the same however often the page is opened, and each comes once', () => {
    const [once, again] = [0, 1].map(() => found(hunted(0), hunted(200)));
    expect(again).toEqual(once);
    expect(new Set(once).size).toBe(once.length);
    expect([...once].sort()).toEqual([...rareDrawings()].sort());
    const learned = settleFinds(hunted(0), hunted(200), openIndustry());
    expect(settleFinds(hunted(200), hunted(400), learned)).toBe(learned);
  });

  it('can be built from, and the log says where they came from', () => {
    const next = settleFinds(hunted(1), hunted(2), openIndustry());
    const id = next.locker.plans.at(-1)!;
    expect(next.log[0].text).toBe(`In the hold of a raider · ${partById(id)!.name} drawings`);
    for (const part of rareDrawings()) expect(makeIssue(partById(part)!, 3, 'navy'), part).toBe('');
  });

  it('stay away while their universe is closed to visitors', async () => {
    vi.resetModules();
    vi.stubEnv('DEV', false);
    const finds = await import('./ship-finds'),
      { openIndustry } = await import('./ship-industry');
    const shut = openIndustry();
    expect(finds.settleFinds(hunted(0), hunted(200), shut)).toBe(shut);
  });
});
