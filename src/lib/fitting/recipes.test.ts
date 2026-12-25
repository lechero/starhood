import { describe, expect, it } from 'vitest';
import { materialIds, partOf, partRecipeId, recipeIds, recipes } from '../flight/ship-industry';
import { components, loose, partById } from './components';
import {
  firstPlans,
  fittingHours,
  forSale,
  makeIssue,
  partRecipes,
  planPrice,
  priceOf,
  resaleOf,
  scrapOf,
} from './recipes';

const cost = (id: string) => partRecipes[id].cost;
const part = (id: string) => partById(id)!;

describe('recipes for parts', () => {
  it('makes every part that is not bound to its ship, and nothing else', () => {
    expect(Object.keys(partRecipes).sort()).toEqual(loose.map((p) => p.id).sort());
    for (const p of loose) expect(partOf(partRecipeId(p.id))).toBe(p);
    for (const p of components.filter((c) => c.bound)) expect(recipes[partRecipeId(p.id)]).toBeUndefined();
  });

  it('asks what the card asks for the first parts', () => {
    expect(partRecipes['chain-gun']).toEqual({ cost: { metal: 160, basalt: 20, pgm: 2 }, hours: 8 });
    expect(partRecipes.pdl).toEqual({ cost: { metal: 90, basalt: 30, ice: 20, pgm: 8 }, hours: 10 });
    expect(partRecipes['mac-mini']).toEqual({ cost: { metal: 420, basalt: 60, pgm: 12 }, hours: 24 });
    expect(partRecipes['cells-m']).toEqual({ cost: { metal: 260, basalt: 80, hydrate: 30 }, hours: 16 });
    expect(partRecipes['shield-m'].hours).toBe(30);
    expect(partRecipes['reactor-m'].cost).toEqual({ metal: 380, basalt: 120, hydrate: 80, ice: 80, pgm: 30 });
    expect(recipes.sabot).toMatchObject({ cost: { metal: 60, pgm: 1 }, hours: 2 });
  });

  it('gives back less than a part took, so making and scrapping never gains', () => {
    for (const p of loose)
      for (const material of materialIds)
        expect(scrapOf(p.id)[material] ?? 0, p.id).toBeLessThanOrEqual((cost(p.id)[material] ?? 0) * 0.4);
  });

  it('sells no part back for more than it was bought for', () => {
    for (const p of loose) {
      expect(resaleOf(p.id)).toBeLessThan(priceOf(p.id));
      expect(planPrice(p.id)).toBeGreaterThan(priceOf(p.id));
    }
  });

  it('keeps the prices of the four refits', () => {
    expect(['pdl-grid', 'plating-light', 'sensor-suite', 'cells-m'].map(priceOf)).toEqual([1500, 2500, 4000, 7500]);
  });

  it('asks for better tools and larger yards as parts grow', () => {
    expect(makeIssue(part('chain-gun'), 0, 'none')).toBe('');
    expect(makeIssue(part('mac-mini'), 1, 'none')).toContain('tier 2');
    expect(makeIssue(part('mac-mini'), 2, 'none')).toBe('');
    expect(makeIssue(part('mac'), 3, 'dock')).toContain('shipyard');
    expect(makeIssue(part('mac'), 0, 'yard')).toBe('');
    expect(makeIssue(part('mac-heavy'), 3, 'yard')).toContain('navy yard');
    expect(makeIssue(part('mac-heavy'), 3, 'navy')).toBe('');
  });

  it('starts a captain with plans she can use, and a chain gun within a day', () => {
    for (const id of firstPlans) expect(part(id).bound).toBeFalsy();
    expect(partRecipes['chain-gun'].hours).toBeLessThan(24);
  });

  it('lets a captain come by each part of The Black Ship in one way', () => {
    const black = components.filter((c) => c.universe === 'black-ship');
    const way = (p: (typeof black)[number]) =>
      p.bound ? 'never' : p.from === 'wreck' ? 'wreck' : p.from === 'drawing' ? 'drawing' : 'shop';
    const ids = (kind: string) => black.filter((p) => way(p) === kind).map((p) => p.id);
    expect(ids('never')).toEqual(['core-antimatter-xl']);
    expect(ids('wreck')).toEqual(['shell-l', 'shell-xl']);
    expect(ids('drawing')).toEqual(
      expect.arrayContaining(['skin-l', 'pulse-beam', 'shield-twin-l', 'core-plasma-l', 'captains-chair']),
    );
    expect(ids('shop')).toEqual(
      expect.arrayContaining(['hawk-pod', 'laser-m', 'heat-bank-m', 'reactive-s', 'medicare']),
    );
    for (const p of black) expect(forSale(p.id), p.id).toBe(way(p) === 'shop');
    // Shell grows and is never made, whatever the yard.
    expect(makeIssue(part('shell-l'), 3, 'navy')).toMatch(/wreck/);
    expect(makeIssue(part('skin-m'), 3, 'navy')).toBe('');
  });

  it('works on several mounts at once', () => {
    expect(fittingHours([])).toBe(0);
    expect(fittingHours(['chain-gun'])).toBe(1);
    expect(fittingHours(['cells-m', 'chain-gun', 'chain-gun'])).toBe(7);
  });
});

it('keeps every recipe that older saves name', () => {
  for (const id of ['missiles', 'torpedoes', 'scout', 'harvester', 'fabricator', 'bunkers', 'frames', 'drives'])
    expect(recipeIds).toContain(id);
  for (const id of ['tooling', 'sensors', 'racks', 'pickets', 'drones']) expect(recipeIds).toContain(id);
});
