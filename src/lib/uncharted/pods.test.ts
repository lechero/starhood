import { describe, expect, it } from 'vitest';
import { lifts, mixedLoad, places, podSizes, podWords, racks, restow, seats, stowage, usualPod, type Load, type Stowed } from './pods';
import { magpie } from './ship';
import { goodsIds, roll, type GoodsId } from './types';
import { lines } from './upgrades';

const at = ({ side, level, outer, bay }: Stowed, i = 0) => [side, level, outer, bay + i].join('/');
const filled = (pods: Stowed[]) => pods.flatMap((pod) => Array.from({ length: pod.size }, (_, i) => at(pod, i)));
const count = (pods: Stowed[]) => pods.reduce((n, pod) => n + pod.size, 0);
/** Every pod on seats she has, and no two on the same one. */
function sound(pods: Stowed[], tier: number) {
  const own = new Set(seats(tier).map(({ side, level, outer, bay }) => [side, level, outer, bay].join('/')));
  const taken = filled(pods);
  expect(new Set(taken).size).toBe(taken.length);
  for (const place of taken) expect(own.has(place), place).toBe(true);
}
const some = (seed: number, most: number): Load[] => {
  const load: Load[] = [];
  for (let n = 0, left = most; n < 6 && left > 0; n++) {
    const pods = 1 + Math.floor(roll(seed, n, 'pods') * Math.min(left, 20));
    load.push({ goods: goodsIds[Math.floor(roll(seed, n, 'goods') * goodsIds.length)], pods });
    left -= pods;
  }
  return load;
};

describe('her racks', () => {
  it('have the places the ship and the yard say they have', () => {
    const steps = [0, 1, 2, 3].map((tier) => seats(tier).length);
    expect(steps).toEqual([...lines.hold.steps]);
    expect(steps[0]).toBe(magpie.pods);
    expect([0, 1, 2, 3].map(places)).toEqual(steps.map((n, i) => n - (steps[i - 1] ?? 0)));
  });

  it('are the same to port and to starboard, and no wider amidships than she was built', () => {
    for (const rack of racks) expect(racks.filter((r) => r.level === rack.level && r.from === rack.from && r.outer === rack.outer)).toHaveLength(2);
    for (const seat of seats(3)) if (seat.outer) expect([3, 4, 5, 6]).not.toContain(seat.bay);
  });

  it('fill from below, and aft before forward', () => {
    const first = stowage([{ goods: 'optics', pods: 20 }], 0).flat();
    expect(first.every((pod) => pod.level === 0)).toBe(true);
    expect(first.slice(0, 3).map(({ bay, side }) => [bay, side])).toEqual([[0, 1], [0, -1], [1, 1]]);
  });
});

describe('stowing a load', () => {
  it('uses the longest pod the goods travel in', () => {
    const [ice, food, optics] = stowage([{ goods: 'ice', pods: 7 }, { goods: 'food', pods: 5 }, { goods: 'optics', pods: 2 }], 0);
    expect(ice.map((pod) => pod.size)).toEqual([4, 2, 1]);
    expect(food.map((pod) => pod.size)).toEqual([2, 2, 1]);
    expect(optics.map((pod) => pod.size)).toEqual([1, 1]);
    expect(podWords(ice)).toBe('a quad, a double and a single');
    expect(podWords(food)).toBe('2 doubles and a single');
    expect(podWords([])).toBe('');
  });

  it('always fits what fits by count, at every tier', () => {
    for (const tier of [0, 1, 2, 3]) {
      const most = seats(tier).length;
      for (const goods of goodsIds) {
        const full = stowage([{ goods, pods: most }], tier).flat();
        expect(count(full), goods).toBe(most);
        expect(Math.max(...full.map((pod) => pod.size))).toBe(usualPod[goods]);
        sound(full, tier);
      }
      for (let seed = 0; seed < 60; seed++) {
        const load = some(seed, most),
          stowed = stowage(load, tier);
        expect(stowed.map(count)).toEqual(load.map((lot) => lot.pods));
        sound(stowed.flat(), tier);
      }
      // More than she holds fills her, and no more.
      expect(count(stowage([{ goods: 'ice', pods: most + 9 }], tier).flat())).toBe(most);
    }
  });

  it('makes up a mixed load with every size in it', () => {
    for (const pods of [0, 1, 7, 12, 20, 32, 64]) expect(mixedLoad(pods).reduce((n, lot) => n + lot.pods, 0)).toBe(pods);
    const sizes = new Set(stowage(mixedLoad(32), 0).flat().map((pod) => pod.size));
    expect([...sizes].sort()).toEqual([...podSizes].sort());
  });
});

describe('lifting pods in and out', () => {
  const play = (from: Stowed[], to: Stowed[]) => {
    const here = new Map(from.map((pod) => [at(pod), pod]));
    for (const { way, pod } of lifts(from, to)) {
      const stands = [...here.values()];
      // Nothing stands over a pod that is lifted, or over the place one is set down in.
      for (const lid of stands)
        if (lid.level > pod.level && lid.side === pod.side && lid.outer === pod.outer)
          expect(lid.bay >= pod.bay + pod.size || pod.bay >= lid.bay + lid.size).toBe(true);
      if (way === 'out') expect(here.delete(at(pod))).toBe(true);
      else {
        const taken = new Set(filled(stands));
        for (let i = 0; i < pod.size; i++) expect(taken.has(at(pod, i))).toBe(false);
        here.set(at(pod), pod);
      }
    }
    return [...here.values()];
  };
  const sorted = (pods: Stowed[]) => pods.map((pod) => at(pod) + pod.size + pod.goods).sort();

  it('leaves every pod that is still wanted where it stands', () => {
    const load: Load[] = [{ goods: 'food', pods: 8 }, { goods: 'ice', pods: 8 }];
    const before = restow([], load, 0);
    const after = restow(before, [load[1]], 0);
    expect(after).toEqual(before.filter((pod) => pod.goods === 'ice'));
    expect(lifts(before, after).every((move) => move.way === 'out' && move.pod.goods === 'food')).toBe(true);
    expect(lifts(after, after)).toEqual([]);
  });

  it('gets from any load to any other, lifting from above, with the sizes of a fresh stowage', () => {
    for (let seed = 0; seed < 80; seed++) {
      const tier = seed % 4,
        most = seats(tier).length;
      let now: Stowed[] = [];
      for (let turn = 0; turn < 4; turn++) {
        const load = some(seed * 10 + turn, most),
          next = restow(now, load, tier);
        sound(next, tier);
        const sizes = (pods: Stowed[]) => pods.map((pod) => pod.goods + pod.size).sort();
        expect(sizes(next)).toEqual(sizes(stowage(load, tier).flat()));
        expect(sorted(play(now, next))).toEqual(sorted(next));
        now = next;
      }
    }
  });

  it('takes the lid off a pod below and puts it back', () => {
    const pod = (level: 0 | 1, goods: GoodsId): Stowed => ({ side: 1, level, outer: false, bay: 0, size: 2, goods });
    const moves = lifts([pod(0, 'food'), pod(1, 'metals')], [pod(1, 'metals')]);
    expect(moves.map(({ way, pod }) => way + ' ' + pod.goods)).toEqual(['out metals', 'out food', 'in metals']);
  });
});
