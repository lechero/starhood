import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGame } from './game';
import { portRows } from './guide';
import { charted } from './legs';
import { MIN_TOLL } from '../world/encounters';
import { lying, ok, refusal } from './test-kit';
import { keepers, placeName, townOn, towns } from './towns';
import { lineIds, placeIds, townIds, type TownId } from './types';
import { lines, offerOf } from './upgrades';
import { buyCraft, craftOn, fitDrill, repair, repairQuote, sellCraft, REPAIR_OUTFITTER, REPAIR_YARD } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');

describe('T1: four port towns', () => {
  it('has every port under its id, on a world the chart knows', () => {
    expect(Object.keys(towns)).toEqual([...townIds]);
    for (const id of townIds) {
      expect(towns[id].id).toBe(id);
      expect(charted(towns[id].world), id).toBe(true);
      expect(townOn(towns[id].world)?.id).toBe(id);
    }
    expect(townOn('vesta')).toBeUndefined();
  });
  it('has only places from the list of six, each with a name and a keeper', () => {
    for (const id of townIds) {
      const town = towns[id];
      for (const place of town.places) {
        expect(placeIds, id + ' ' + place).toContain(place);
        expect(placeName(town, place).length).toBeGreaterThan(2);
        const keeper = town.keepers[place];
        expect(keeper, id + ' ' + place + ' has a keeper').toBeDefined();
        expect(keepers[keeper!].id).toBe(keeper);
      }
      expect(new Set(town.places).size).toBe(town.places.length);
    }
    // Only Occator has a claims office.
    expect(townIds.filter((id) => towns[id].places.includes('claims'))).toEqual(['occator']);
  });
  it('is the table in the guide', () => {
    for (const row of portRows()) expect(guide, row).toContain(row);
  });
});

describe('T9: what each yard offers, and nothing else', () => {
  const offered = (town: TownId) => {
    const out: string[] = [];
    for (const id of lineIds)
      for (const tier of [0, 1, 2] as const) {
        const offer = offerOf({ upgrades: { [id]: tier } }, town, id);
        if (!offer.hold) out.push(id + ':' + (tier + 1));
      }
    return out;
  };
  const every = lineIds.flatMap((id) => [1, 2, 3].map((t) => id + ':' + t));
  const small = lineIds.filter((id) => lines[id].dept === 'Operations' || lines[id].dept === 'Engineering');
  it('fits every tier at Highport and Phobos Yard, two tiers at Shackleton, and the small lines once at the outfitter', () => {
    expect(offered('highport')).toEqual(every);
    expect(offered('phobos-yard')).toEqual(every);
    expect(offered('shackleton')).toEqual(every.filter((x) => !x.endsWith(':3')));
    expect(offered('occator')).toEqual(small.map((id) => id + ':1'));
    expect(offerOf({ upgrades: {} }, 'occator', 'drive').hold).toMatch(/Operations and Engineering only/);
    expect(offerOf({ upgrades: { hold: 1 } }, 'occator', 'hold').hold).toMatch(/job for a yard/);
    expect(offerOf({ upgrades: { hold: 2 } }, 'shackleton', 'hold').hold).toMatch(/Highport or Phobos Yard/);
    expect(offerOf({ upgrades: { hold: 3 } }, 'highport', 'hold').hold).toMatch(/as far as it goes/);
  });
  it('sells small craft at the yards, a fighter only at Phobos Yard to a captain raiders know, and none at the outfitter', () => {
    const game = newGame(1);
    const kinds = (town: TownId, g = game) => craftOn(town, g).map((c) => c.kind);
    expect(kinds('highport')).toEqual(['wren', 'harvester']);
    expect(kinds('shackleton')).toEqual(['wren', 'harvester']);
    expect(kinds('phobos-yard')).toEqual(['wren', 'harvester']);
    expect(kinds('occator')).toEqual([]);
    const known = { ...game, tally: { ...game.tally, meetings: 3 } };
    expect(kinds('phobos-yard', known)).toEqual(['wren', 'harvester', 'fighter']);
    expect(kinds('highport', known)).toEqual(['wren', 'harvester']);
    // Shackleton builds them: a tenth off.
    expect(craftOn('shackleton', game).map((c) => c.price)).toEqual([1_260, 3_420]);
  });
  it('buys a craft for an empty cradle only, and sells one back for half', () => {
    const game = { ...lying('highport'), purse: 20_000 };
    const two = ok(buyCraft(game, 'highport', 'wren'));
    expect(two.craft.map((c) => c.name)).toEqual(['Wren One', 'Wren Two']);
    expect(game.purse - two.purse).toBe(1_400);
    expect(refusal(buyCraft(two, 'highport', 'wren'))).toMatch(/Both cradles are taken/);
    expect(refusal(buyCraft(game, 'occator', 'wren'))).toMatch(/does not sell one/);
    const sold = ok(sellCraft(two, 'highport', 1));
    expect(sold.purse - two.purse).toBe(700);
    expect(sold.craft).toHaveLength(1);
    expect(refusal(sellCraft(sold, 'highport', 1))).toMatch(/cradle is empty/);
    expect(refusal(sellCraft(two, 'occator', 1))).toMatch(/does not deal in craft/);
    // A drill pack is sold back at half with her.
    const drilled = ok(fitDrill(two, 'highport', 1));
    expect(two.purse - drilled.purse).toBe(600);
    expect(ok(sellCraft(drilled, 'highport', 1)).purse - drilled.purse).toBe(1_000);
  });
  it('mends a hull for less than a raider asks: 20 points under the smallest toll at every port', () => {
    expect(20 * REPAIR_YARD).toBeLessThan(MIN_TOLL);
    expect(20 * REPAIR_OUTFITTER).toBeLessThan(MIN_TOLL);
    for (const id of townIds) {
      const game = { ...lying(id), hull: 30 };
      const q = repairQuote(game, id, 20);
      expect(q.points).toBe(20);
      expect(q.cost, id).toBeLessThan(MIN_TOLL);
      expect(q.rate).toBe(id === 'occator' ? REPAIR_OUTFITTER : REPAIR_YARD);
      const mended = ok(repair(game, id, 20));
      expect(mended.hull).toBe(50);
      expect(game.purse - mended.purse).toBe(q.cost);
    }
  });
});
