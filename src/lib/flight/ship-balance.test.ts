import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { chainOf, inflows, lacking, materialFlow, outlook, outputs } from './ship-balance';
import {
  beltFields,
  cancel,
  gather,
  launch,
  openIndustry,
  order,
  recipeIds,
  recipes,
  settle,
  type Industry,
} from './ship-industry';
import { localSites } from './ship-sites';

const epoch = 2461400.5;
const earth: Vec3 = [AU_KM, 0, 0];
const flush = (s: Industry): Industry => ({
  ...s,
  stores: { ice: 5000, basalt: 5000, hydrate: 5000, metal: 5000, pgm: 5000 },
});
const rich = beltFields(epoch).find((f) => f.deposits.length)!;
const known: Industry = { ...openIndustry(), surveyed: [rich.index] };

describe('what comes in', () => {
  it('counts a standing order by the day, and a single run once', () => {
    const run = { craft: 'harvester' as const, field: rich.index, deposit: 0 };
    const { material } = rich.deposits[0];
    const once = launch(known, run, epoch, 0, earth);
    const { kg, leg, work } = once.sorties[0];
    expect(materialFlow(once, epoch)[material]).toMatchObject({ inbound: kg, daily: 0 });
    const standing = launch(known, { ...run, repeat: true }, epoch, 0, earth);
    expect(materialFlow(standing, epoch)[material].daily).toBeCloseTo((kg! * DAY) / (2 * leg + work));
    expect(inflows(standing, epoch)).toMatchObject([{ from: rich.name + ' field', material, kg, repeat: true }]);
  });

  it('counts the work of the world she circles, and no scouts', () => {
    const site = localSites('earth').find((x) => !x.hidden)!;
    const s = gather(openIndustry(), { craft: 'harvester', site: site.id, repeat: true }, 0);
    expect(inflows(s, epoch)).toMatchObject([{ from: site.name, material: site.material, repeat: true }]);
    expect(inflows(launch(s, { craft: 'scout', field: 0 }, epoch, 0, earth), epoch)).toHaveLength(1);
  });

  it('counts what is tied up in the bays at what was paid for it', () => {
    const s = flush(openIndustry());
    let busy = order(order(order(s, 'bunkers'), 'bunkers'), 'takaran', undefined, 2);
    const flows = materialFlow(busy, epoch);
    for (const id of ['ice', 'basalt', 'hydrate', 'metal', 'pgm'] as const)
      expect(flows[id].working).toBe(s.stores[id] - busy.stores[id]);
    busy = settle(busy, epoch, 90 * DAY);
    expect(Object.values(materialFlow(busy, epoch)).every((flow) => flow.working === 0)).toBe(true);
  });
});

describe('the chain', () => {
  it('follows a fighter through its components to raw material', () => {
    const { materials, components } = chainOf('eagle');
    expect([...components]).toEqual(['airframe', 'engine', 'avionics', 'guns']);
    expect([...materials]).toEqual(['basalt', 'hydrate', 'metal', 'pgm']);
    expect([...chainOf('missiles').components]).toEqual([]);
  });
  it('shows everything the bays make but refits, components and hardpoint parts', () => {
    const shown = outputs.flatMap((output) => output.ids);
    expect(new Set(shown).size).toBe(shown.length);
    for (const id of recipeIds)
      expect(shown.includes(id), id).toBe(!['Refit', 'Fighter components'].includes(recipes[id].group));
  });
  it('says what is lacking, and how long the standing orders need to bring it', () => {
    const [lack] = lacking(openIndustry(), epoch, 'torpedoes');
    expect(lack).toEqual({ material: 'pgm', kg: 5, wait: undefined });
    const metal = beltFields(epoch).find((f) => f.deposits.some((d) => d.material === 'metal'))!;
    const deposit = metal.deposits.findIndex((d) => d.material === 'metal');
    const empty = { ...openIndustry(), surveyed: [metal.index], stores: { ...openIndustry().stores, metal: 0 } };
    const run = launch(empty, { craft: 'harvester', field: metal.index, deposit, repeat: true }, epoch, 0, earth);
    const { kg, wait } = lacking(run, epoch, 'missiles')[0];
    expect(kg).toBe(40);
    expect(wait).toBeCloseTo((40 / materialFlow(run, epoch).metal.daily) * DAY);
  });
});

describe('the outlook', () => {
  const short = (eagle: number, s = openIndustry()): Industry => ({
    ...s,
    magazine: { missiles: 120, torpedoes: 60 },
    wings: { ...s.wings, eagle },
  });
  it('puts a wing that is short before the magazines', () => {
    expect(outlook(openIndustry(), 'eagle')).toEqual({
      text: '24 missiles short of full magazines. The bunkers can cover it.',
      tone: 'short',
      pick: 'missiles',
    });
    expect(outlook(short(45), 'eagle').text).toBe(
      '3 Eagles short of a full wing. Material aboard for 1, then short of platinum group.',
    );
    expect(outlook(flush(short(45)), 'eagle').text).toBe('3 Eagles short of a full wing. The bunkers can cover it.');
    // The Corinari are a wing of their own.
    expect(outlook(short(45), 'corinari').tone).toBe('good');
  });
  it('says so when nothing can be made, and when all is well', () => {
    const bare = { ...short(47), components: { airframe: 0, engine: 0, avionics: 0, guns: 0 } };
    expect(outlook(bare, 'eagle')).toMatchObject({
      text: '1 Eagle short of a full wing. Short of platinum group.',
      tone: 'stopped',
    });
    expect(outlook(order(flush(short(47)), 'eagle'), 'eagle').text).toBe('Everything she is short of is on order.');
    expect(outlook(short(48), 'eagle').tone).toBe('good');
    expect(outlook(short(48), 'eagle', 'Fabrication offline').text).toBe('Bays standing idle. Fabrication offline');
  });
  it('names the component a fighter waits for in vain', () => {
    const s = order({ ...flush(short(47)), components: { airframe: 0, engine: 0, avionics: 0, guns: 0 } }, 'eagle');
    expect(outlook(cancel(s, s.queue.indexOf('guns')), 'eagle')).toEqual({
      text: '1 Eagle on order, and no bay making the gun pair.',
      tone: 'stopped',
      pick: 'guns',
    });
  });
});
