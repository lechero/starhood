import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { refitShip } from '~/engine/fitting/voyage';
import { loose, partById, upgrades } from '../fitting/components';
import { stow } from '../fitting/locker';
import { forSale, partRecipes, places, priceOf, scrapOf, terms } from '../fitting/recipes';
import { account, openExchange } from './ship-economy';
import type { Books } from './ship-estate';
import {
  buyLesson,
  buyPart,
  buyPartIssue,
  fitIssue,
  learnIssue,
  lessonPrice,
  orderFit,
  SOFTWARE,
} from './ship-fitting';
import {
  bill,
  industrySchema,
  loadLimit,
  loads,
  openIndustry,
  order,
  orderIssue,
  partOf,
  partRecipeId,
  recipes,
  scrap,
  scrapIssue,
  settle,
  settleFit,
  stopFit,
  storeSize,
  storeTaken,
  type Industry,
} from './ship-industry';
import type { Mining } from './ship-mining';

const epoch = 2461400.5;
const flush = (s: Industry = openIndustry()): Industry => ({
  ...s,
  stores: { ice: 5000, basalt: 5000, hydrate: 5000, metal: 5000, pgm: 5000 },
});
const holding = (parts: Record<string, number>, s = openIndustry()): Industry => ({
  ...s,
  locker: { ...s.locker, parts },
});
const vigil = refitShip('vigil')!;
const mining = {} as Mining;
const books = (credits: number, industry = openIndustry()): Books => ({
  fleet: { shuttles: [], exchange: { ...openExchange(), rewards: credits } } as unknown as Books['fleet'],
  industry,
});
const balance = (b: Books) => account(b.fleet, mining).balance;

describe('parts in the fabricator bays', () => {
  it('has a recipe for every loose part and for nothing that is part of a hull', () => {
    for (const part of loose) {
      expect(partOf(partRecipeId(part.id)), part.id).toBe(part);
      expect(recipes[partRecipeId(part.id)].hours, part.id).toBeGreaterThan(0);
    }
    expect(orderIssue(flush(), partRecipeId('no-such-part'))).toBe('Cannot be made');
  });

  it('builds a chain gun from the first drawings and puts it in the store', () => {
    const id = partRecipeId('chain-gun');
    let s = order(flush(openIndustry()), id);
    expect(s.bays.some((b) => b?.recipe === id)).toBe(true);
    for (const [material, kg] of Object.entries(bill(s, id).cost))
      expect(s.stores[material as keyof typeof s.stores]).toBe(5000 - kg);
    s = settle(s, epoch, bill(s, id).seconds, true);
    // One was in the store when she sailed.
    expect(s.locker.parts['chain-gun']).toBe(2);
  });

  it('says why a part cannot be ordered', () => {
    expect(orderIssue(flush(), partRecipeId('rail-s'))).toBe('Needs the drawings');
    expect(orderIssue(flush(), partRecipeId('cells-m'))).toBe('Needs fabricator tooling of tier 2');
    expect(orderIssue(flush(), partRecipeId('cells-m'), 'yard')).toBeUndefined();
    const full = holding({ 'chain-gun': storeSize(openIndustry()) / terms.S.slots }, flush());
    expect(orderIssue(full, partRecipeId('chain-gun'))).toBe('No room in the parts store');
    expect(order(full, partRecipeId('chain-gun'))).toBe(full);
  });

  it('counts a job under way as room taken in the store', () => {
    const before = storeTaken(flush());
    expect(storeTaken(order(flush(), partRecipeId('chain-gun')))).toBe(before + terms.S.slots);
  });

  it('stops at full racks for every special load', () => {
    for (const id of loads) {
      const s = { ...flush(), loads: { ...flush().loads, [id]: loadLimit } };
      expect(orderIssue(s, id)).toBe('Racks full');
    }
  });

  it('gives back less than a part took, and teaches its drawings', () => {
    const s = holding({ 'rail-s': 1 });
    const { metal } = s.stores;
    const after = scrap(s, 'rail-s');
    expect(after.stores.metal).toBe(metal + scrapOf('rail-s').metal!);
    expect(scrapOf('rail-s').metal!).toBeLessThan(partRecipes['rail-s'].cost.metal!);
    expect(after.locker.parts).toEqual({});
    expect(after.locker.plans).toContain('rail-s');
    expect(scrapIssue(after, 'rail-s')).toBe('None in store');
    expect(scrap(after, 'rail-s')).toBe(after);
  });
});

describe('parts from a yard', () => {
  it('sells a part for its price and nothing without the credits or the dock', () => {
    const price = priceOf('chain-gun');
    expect(buyPartIssue(books(price - 1), mining, 'chain-gun', 'dock')).toBe('Short of 1 cr');
    expect(buyPartIssue(books(price), mining, 'chain-gun', 'none')).toBe('Dock to buy parts');
    const after = buyPart(books(price), mining, 'chain-gun', 'dock')!;
    expect(balance(after)).toBe(0);
    expect(after.industry.locker.parts['chain-gun']).toBe(2);
    expect(after.fleet.exchange.history[0]).toMatchObject({
      kind: 'Upgrade',
      text: 'Chain gun bought',
      change: -price,
    });
  });

  it('never sells a jump disruptor, a part of a hull or a part nobody knows', () => {
    for (const id of ['disruptor', 'disruptor-buoy', 'reactor-l', 'no-such-part'].filter((id) => !forSale(id)))
      for (const place of places) {
        expect(buyPart(books(1e9), mining, id, place), id).toBeUndefined();
        expect(buyLesson(books(1e9), mining, id, place), id).toBeUndefined();
      }
    expect(forSale('disruptor')).toBe(false);
    expect(partById('disruptor')).toBeDefined();
  });

  it('teaches a drawing once, and software the same way', () => {
    const after = buyLesson(books(lessonPrice('rail-s')), mining, 'rail-s', 'yard')!;
    expect(balance(after)).toBe(0);
    expect(after.industry.locker.plans).toContain('rail-s');
    expect(learnIssue(after, mining, 'rail-s', 'yard')).toBe('Aboard already');
    const [software] = upgrades;
    expect(lessonPrice(software.id)).toBe(SOFTWARE);
    expect(buyLesson(books(SOFTWARE), mining, software.id, 'yard')!.industry.locker.plans).toContain(software.id);
  });
});

describe('work on a ship', () => {
  const armed = { fit: { ...vigil.standard.fit, deck: 'chain-gun' } };
  const heavy = { fit: { ...vigil.standard.fit, belly: 'plating-light' } };

  it('puts a small gun on Vigil anywhere, for the gang’s time alone', () => {
    const start = books(0);
    expect(fitIssue(start, mining, vigil, armed, 'none')).toBeUndefined();
    const working = orderFit(start, mining, vigil, armed, 'none')!;
    expect(balance(working)).toBe(0);
    const { yard } = working.industry;
    expect(yard).toMatchObject({ ship: 'vigil', berth: false });
    // The gun stays in store until the work is done.
    expect(settleFit(working.industry, refitShip).locker.fits).toEqual({});
    const done = settleFit({ ...working.industry, at: yard!.done }, refitShip);
    expect(done.yard).toBeNull();
    expect(done.locker.fits.vigil).toEqual({ fit: { deck: 'chain-gun' } });
    expect(done.locker.parts).toEqual({});
  });

  it('needs a yard and its fee for a medium part', () => {
    const start = books(terms.M.fee, holding({ 'plating-light': 1 }));
    expect(fitIssue(start, mining, vigil, heavy, 'dock')).toBe('Dock at a shipyard for a part of this size.');
    expect(fitIssue({ ...start, fleet: books(0).fleet }, mining, vigil, heavy, 'yard')).toBe(
      `Short of ${terms.M.fee} cr`,
    );
    const working = orderFit(start, mining, vigil, heavy, 'yard')!;
    expect(balance(working)).toBe(0);
    expect(working.industry.yard!.berth).toBe(true);
    const stopped = stopFit(working.industry);
    expect(stopped.yard).toBeNull();
    expect(stopped.locker).toBe(working.industry.locker);
  });

  it('does one ship at a time and refuses a part that is not in store', () => {
    const working = orderFit(books(0), mining, vigil, armed, 'none')!;
    expect(fitIssue(working, mining, vigil, armed, 'none')).toMatch(/still at work on her/);
    expect(fitIssue(working, mining, refitShip('defender')!, armed, 'none')).toMatch(/another ship/);
    expect(fitIssue(books(0, holding({})), mining, vigil, armed, 'none')).toMatch(/^Not in store: Chain gun/);
  });

  it('drops the work if the part went elsewhere meanwhile', () => {
    const { industry } = orderFit(books(0), mining, vigil, armed, 'none')!;
    const gone = { ...industry, at: industry.yard!.done, locker: stow(industry.locker, 'chain-gun', -1) };
    const after = settleFit(gone, refitShip);
    expect(after.locker.fits).toEqual({});
    expect(after.log[0].text).toMatch(/^Yard work stopped · Not in store/);
  });
});

describe('a flight saved before there were parts', () => {
  it('opens with an empty yard, the first drawings and one gun in store', () => {
    const { locker: _, loads: __, yard: ___, ...old } = openIndustry();
    const read = v.parse(industrySchema, JSON.parse(JSON.stringify(old)));
    expect(read).toEqual(openIndustry());
    expect(read.locker.parts).toEqual({ 'chain-gun': 1 });
  });

  it('strikes a job for a part this version does not know', () => {
    const s = { ...openIndustry(), queue: ['part/from-the-future'], bays: [null, null] };
    const read = v.parse(industrySchema, JSON.parse(JSON.stringify(s)));
    expect(read.queue).toEqual([]);
    expect(read.log[0].text).toMatch(/1 unknown job/);
  });
});
