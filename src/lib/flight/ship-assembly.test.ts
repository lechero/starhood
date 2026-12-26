import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { parking } from '../../engine/aurora/airframes';
import { wingTypes } from './aurora/grid';
import { componentIds, fighterIds, fighterWorks, rackSize, wingLimit, wingStands } from './ship-assembly';
import {
  awaiting,
  cancel,
  claimed,
  forecast,
  industrySchema,
  loseFighter,
  materialIds,
  mostOf,
  openIndustry,
  order,
  orderIssue,
  pending,
  quote,
  recipes,
  settle,
  spare,
  stored,
  type Industry,
  type RecipeId,
} from './ship-industry';

const epoch = 2461400.5;
const bare = { airframe: 0, engine: 0, avionics: 0, guns: 0 };
const flush = (s: Industry): Industry => ({
  ...s,
  stores: { ice: 5000, basalt: 5000, hydrate: 5000, metal: 5000, pgm: 5000 },
});
const jobs = (s: Industry) => s.bays.flatMap((b) => (b ? [b.recipe] : []));
const spent = (from: Industry, to: Industry) => stored(from) - stored(to);

describe('the tables', () => {
  it('has a recipe for every wing she can carry, and a stand for every fighter in it', () => {
    expect(fighterIds).toEqual([...wingTypes]);
    for (const wing of wingTypes) expect(wingStands[wing]).toBe(parking(wing).stands.length);
  });
  it('makes a fighter of components only, and components of raw material only', () => {
    for (const id of fighterIds) {
      expect(recipes[id].cost).toEqual({});
      expect(Object.values(fighterWorks[id].needs).every((n) => n > 0)).toBe(true);
    }
    for (const id of componentIds) {
      expect(recipes[id].needs).toBeUndefined();
      expect(Object.keys(recipes[id].cost).length).toBeGreaterThan(0);
    }
  });
});

describe('building a fighter', () => {
  it('puts the first one together from the components that came aboard with her', () => {
    const s = openIndustry();
    expect(quote(s, 'eagle')).toEqual({ cost: {}, seconds: 7200, make: {}, jobs: 1 });
    const building = order(s, 'eagle');
    expect(jobs(building)).toEqual(['eagle']);
    expect(building.components).toEqual(bare);
    expect(building.stores).toEqual(s.stores);
    const done = settle(building, epoch, 7200);
    expect(done.wings.eagle).toBe(49);
    expect(done.built.eagle).toBe(1);
    expect(done.log[0]).toEqual({ at: 7200, text: 'Eagle rolled out · 49 aboard' });
  });

  it('orders and pays for the components she lacks, and no others', () => {
    const s = { ...flush(openIndustry()), components: { ...bare, airframe: 1 } };
    const wanted = quote(s, 'takaran');
    expect(wanted.make).toEqual({ engine: 2, avionics: 1, guns: 1 });
    expect(wanted.jobs).toBe(5);
    expect(wanted.cost).toEqual({ metal: 70, hydrate: 40, basalt: 10, pgm: 1 });
    const building = order(s, 'takaran');
    expect(spent(s, building)).toBe(121);
    expect([...jobs(building), ...building.queue]).toEqual(['engine', 'engine', 'avionics', 'guns', 'takaran']);
    // The one in the racks is hers, and the next fighter has to have its own.
    expect(spare(building, 'airframe')).toBe(0);
    expect(quote(building, 'eagle').make).toEqual({ airframe: 1, engine: 1, avionics: 1, guns: 1 });
  });

  it('lets the jobs behind her go ahead while she waits for components', () => {
    let s = order({ ...flush(openIndustry()), components: { ...bare }, bays: [null] }, 'eagle');
    s = order(s, 'missiles');
    // The components first, then the fighter, then what was ordered after her.
    const { slots, stuck } = forecast(s);
    expect(slots.map((slot) => slot.recipe)).toEqual(['airframe', 'engine', 'avionics', 'guns', 'eagle', 'missiles']);
    expect(stuck).toEqual([]);
    // With two bays the reload does not wait for the fighter.
    const two = order(order({ ...flush(openIndustry()), components: { ...bare } }, 'eagle'), 'missiles');
    const at = (id: RecipeId) => forecast(two).slots.find((slot) => slot.recipe === id)!.start;
    expect(at('missiles')).toBeLessThan(at('eagle') + 7200);
  });

  it('gives the same answer for a jump as for the same time a step at a time', () => {
    let s: Industry = { ...flush(openIndustry()), components: { ...bare } };
    s = order(order(order(s, 'corinari', undefined, 3), 'tooling'), 'eagle', undefined, 4);
    const end = 3.3 * 86400;
    const jump = settle(s, epoch, end);
    let steps = s;
    for (let t = 1700; t < end; t += 1700) steps = settle(steps, epoch, t);
    steps = settle(steps, epoch, end);
    expect(steps.wings).toEqual(jump.wings);
    expect(steps.queue).toEqual(jump.queue);
    expect(steps.components).toEqual(jump.components);
    steps.bays.forEach((bay, i) => {
      expect(bay?.recipe).toBe(jump.bays[i]?.recipe);
      expect(bay?.left ?? 0).toBeCloseTo(jump.bays[i]?.left ?? 0, 3);
    });
  });

  it('builds a whole squadron on one order, with nothing left over', () => {
    const s = { ...flush(openIndustry()), components: { ...bare }, wings: { eagle: 30, corinari: 40, takaran: 40 } };
    const { cost, jobs: count } = quote(s, 'eagle', 12);
    expect(count).toBe(60);
    expect(cost).toEqual({ metal: 960, basalt: 240, hydrate: 240, pgm: 12 });
    const ordered = order(s, 'eagle', undefined, 12);
    expect(ordered.queue.length + jobs(ordered).length).toBe(60);
    const { slots } = forecast(ordered);
    expect(slots).toHaveLength(60);
    const done = settle(ordered, epoch, Math.max(...slots.map((slot) => slot.end)) + 1);
    expect(done.wings.eagle).toBe(42);
    expect(done.components).toEqual(bare);
    expect(done.queue).toEqual([]);
    expect(jobs(done)).toEqual([]);
  });

  it('says what stops an order, and never takes part of one', () => {
    const s = openIndustry();
    // One is in pieces aboard. The second lacks the platinum for its avionics.
    expect(orderIssue(s, 'eagle')).toBeUndefined();
    expect(orderIssue(s, 'eagle', 'none', 2)).toBe('Short of platinum group');
    expect(order(s, 'eagle', undefined, 2)).toBe(s);
    expect(mostOf(s, 'eagle')).toEqual({ count: 1, issue: 'Short of platinum group' });
    const full = { ...flush(s), wings: { ...s.wings, eagle: wingLimit('eagle') - 2 } };
    expect(mostOf(full, 'eagle')).toEqual({ count: 2, issue: 'Hangars full' });
    expect(mostOf(flush(s), 'airframe')).toEqual({ count: rackSize - 1, issue: 'Racks full' });
    for (const times of [0, -1, 1.5, NaN]) expect(order(flush(s), 'eagle', undefined, times).queue).toEqual([]);
  });

  it('keeps the components when a fighter is struck, and gives the material of a component back', () => {
    const s = { ...flush(openIndustry()), components: { ...bare } };
    const ordered = order(s, 'eagle');
    const struck = cancel(ordered, ordered.queue.indexOf('eagle'));
    expect(struck.stores).toEqual(ordered.stores);
    expect(struck.queue).toEqual(['avionics', 'guns']);
    // What was made for the first serves the next, and costs nothing more.
    expect(quote(struck, 'eagle').cost).toEqual({});
    const without = cancel(ordered, ordered.queue.indexOf('guns'));
    expect(without.stores.metal).toBe(ordered.stores.metal + 25);
    expect(spare(without, 'guns')).toBe(-1);
    const later = settle(without, epoch, 30 * 86400);
    expect(later.queue).toEqual(['eagle']);
    expect(awaiting(later, 'eagle')).toEqual(['guns']);
    expect(forecast(later).stuck).toEqual(['eagle']);
    // The clock leaves a waiting state alone, and one more gun pair frees her.
    expect(settle(later, epoch, later.at).queue).toBe(later.queue);
    expect(settle(order(later, 'guns'), epoch, 31 * 86400).wings.eagle).toBe(49);
  });

  it('never makes or loses a component, whatever is ordered and struck', () => {
    let s: Industry = flush(openIndustry());
    const total = (x: Industry) =>
      componentIds.map((part) => x.components[part] + pending(x, part) - claimed(x, part) - spare(x, part));
    let seed = 7;
    const roll = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 300; i++) {
      const pick = roll(3);
      if (pick === 0) s = order(s, fighterIds[roll(3)], undefined, 1 + roll(3));
      else if (pick === 1 && s.queue.length) s = cancel(s, roll(s.queue.length));
      else s = settle(s, epoch, s.at + roll(20_000));
      expect(total(s)).toEqual([0, 0, 0, 0]);
      for (const part of componentIds) expect(s.components[part]).toBeGreaterThanOrEqual(0);
      for (const id of materialIds) expect(s.stores[id]).toBeGreaterThanOrEqual(0);
      for (const id of fighterIds) expect(s.wings[id]).toBeLessThanOrEqual(wingLimit(id));
      expect(v.safeParse(industrySchema, JSON.parse(JSON.stringify(s))).success).toBe(true);
    }
  });
});

describe('the wing', () => {
  it('loses a fighter that does not come home, down to the last', () => {
    const s = openIndustry();
    expect(loseFighter(s, 'eagle').wings).toEqual({ ...s.wings, eagle: 47 });
    const none = { ...s, wings: { ...s.wings, takaran: 0 } };
    expect(loseFighter(none, 'takaran')).toBe(none);
  });
  it('is at full strength on flights saved before the bays built fighters', () => {
    const { components: _components, wings: _wings, ...older } = openIndustry();
    const read = v.parse(industrySchema, older);
    expect(read.wings).toEqual(wingStands);
    expect(read.components).toEqual({ airframe: 1, engine: 1, avionics: 1, guns: 1 });
  });
});

describe('the bay plan', () => {
  it('ends every job when the clock does', () => {
    let s = order(flush(openIndustry()), 'tooling');
    s = order(s, 'fabricator');
    s = order(s, 'eagle', undefined, 12);
    const { slots } = forecast(s);
    const last = Math.max(...slots.map((slot) => slot.end));
    expect(settle(s, epoch, last - 1).bays.some(Boolean)).toBe(true);
    const done = settle(s, epoch, last + 1);
    expect(done.bays.every((bay) => !bay)).toBe(true);
    // The third bay takes work as soon as it is built.
    expect(slots.some((slot) => slot.bay === 2)).toBe(true);
    // No bay does two jobs at once.
    for (const bay of [0, 1, 2]) {
      const mine = slots.filter((slot) => slot.bay === bay).sort((a, b) => a.start - b.start);
      mine.slice(1).forEach((slot, i) => expect(slot.start).toBeGreaterThanOrEqual(mine[i].end - 1e-6));
    }
  });
});
