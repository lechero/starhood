import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { castOffHold, newGame } from './game';
import { LIMP_HULL } from './raiders';
import { payBerth } from './harbour';
import { portRows } from './guide';
import { charted } from './legs';
import { MIN_TOLL } from '../world/encounters';
import { portOf } from '../world/ports';
import { lying, ok, refusal } from './test-kit';
import { keepers, placeName, townOn, towns } from './towns';
import { furtherTownIds, lineIds, placeIds, townIds, type TownId } from './types';
import { lines, offerOf } from './upgrades';
import { buyCraft, craftOn, craftSale, fitDrill, repair, repairQuote, sellCraft, upgrade, REPAIR_OUTFITTER, REPAIR_YARD } from './yard';

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');

describe('T1 and T12: nine port towns', () => {
  it('has every port under its id, on a world the chart knows', () => {
    expect(Object.keys(towns)).toEqual([...townIds]);
    for (const id of townIds) {
      expect(towns[id].id).toBe(id);
      expect(charted(towns[id].world), id).toBe(true);
      expect(townOn(towns[id].world)?.id).toBe(id);
    }
    expect(townOn('jupiter')).toBeUndefined();
    // Every id is one of the world's own ports, on the same body.
    for (const id of townIds) expect(portOf(id).bodyId, id).toBe(towns[id].world);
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
    // Three claims offices: the registrar at Occator, his colleague for the deep belt, and a table that checks no paper.
    expect(townIds.filter((id) => towns[id].places.includes('claims'))).toEqual(['occator', 'rheasilvia', 'pallas-freehold']);
    for (const id of townIds) expect(!!towns[id].cabinet, id).toBe(towns[id].places.includes('claims'));
    expect(towns.rheasilvia.cabinet).toEqual({ rings: ['deep'] });
    expect(towns['pallas-freehold'].cabinet).toEqual({ unchecked: true });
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
    expect(kinds('highport')).toEqual(['wren', 'lark', 'harvester']);
    expect(kinds('shackleton')).toEqual(['wren', 'lark', 'harvester']);
    expect(kinds('phobos-yard')).toEqual(['wren', 'lark', 'harvester']);
    expect(kinds('occator')).toEqual([]);
    const known = { ...game, tally: { ...game.tally, meetings: 3 } };
    expect(kinds('phobos-yard', known)).toEqual(['wren', 'lark', 'harvester', 'fighter']);
    expect(kinds('highport', known)).toEqual(['wren', 'lark', 'harvester']);
    // Shackleton builds them: a tenth off.
    expect(craftOn('shackleton', game).map((c) => c.price)).toEqual([1_260, 1_440, 3_420]);
  });
  it('buys a craft for an empty cradle only, and sells one back for half', () => {
    const full = { ...lying('highport'), purse: 20_000 };
    expect('no' in buyCraft(full, 'highport', 'wren')).toBe(true);
    const game = ok(sellCraft(full, 'highport', 1));
    expect(game.purse - full.purse).toBe(800);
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
    expect(two.purse - drilled.purse).toBe(500);
    const quote = craftSale(drilled, 'highport', 1);
    expect(quote).toEqual({ price: 950, hold: undefined });
    expect(ok(sellCraft(drilled, 'highport', 1)).purse - drilled.purse).toBe(quote.price);
  });
  it('T12: a repair dock mends a hull and fits a drill pack, fits no tier and sells no craft. Two ports have no dock at all', () => {
    const docks = furtherTownIds.filter((id) => towns[id].places.includes('yard'));
    expect(docks).toEqual(['terminator', 'rheasilvia', 'pallas-freehold']);
    for (const id of furtherTownIds) {
      expect(towns[id].yard, id).toBe(0);
      expect(offered(id), id).toEqual([]);
      expect(craftOn(id, newGame(1))).toEqual([]);
      const game = { ...lying(id), purse: 9_000 };
      expect(refusal(upgrade(game, id, 'hold'))).toContain('A dock mends a hull and fits a drill pack. That is a job for a yard.');
      expect(refusal(buyCraft(game, id, 'wren'))).toBe(towns[id].name + ' does not sell one.');
      expect(refusal(sellCraft(game, id, 0))).toBe('Nobody at ' + towns[id].name + ' deals in craft.');
      if (docks.includes(id)) expect(ok(fitDrill(game, id, 0)).craft[0].pack).toBe('drill');
      else expect(refusal(fitDrill(game, id, 0))).toBe('Nobody at ' + towns[id].name + ' fits one.');
    }
  });
  it('T12: holds a hull at 10 points only where somebody can mend it, so she is never stuck at a port with no dock', () => {
    for (const id of townIds) {
      const game = { ...ok(payBerth(lying(id))), hull: LIMP_HULL };
      if (towns[id].places.includes('yard')) expect(castOffHold(game), id).toMatch(/A yard must see her/);
      else expect(castOffHold(game), id).toBeUndefined();
    }
  });
  it('mends a hull for less than a raider asks: 20 points under the smallest toll at every port', () => {
    expect(20 * REPAIR_YARD).toBeLessThan(MIN_TOLL);
    expect(20 * REPAIR_OUTFITTER).toBeLessThan(MIN_TOLL);
    for (const id of townIds) {
      const game = { ...lying(id), hull: 30 };
      const q = repairQuote(game, id, 20);
      expect(q.points).toBe(20);
      expect(q.cost, id).toBeLessThan(MIN_TOLL);
      // Three ports have nobody who mends a hull: the Aerostat, Psyche Deep and Pluto.
      if (!towns[id].places.includes('yard')) {
        expect(['ishtar', 'psyche-deep', 'pluto']).toContain(id);
        expect(refusal(repair(game, id, 20))).toBe('Nobody at ' + towns[id].name + ' mends a hull.');
        continue;
      }
      expect(q.rate).toBe(towns[id].yard >= 2 ? REPAIR_YARD : REPAIR_OUTFITTER);
      const mended = ok(repair(game, id, 20));
      expect(mended.hull).toBe(50);
      expect(game.purse - mended.purse).toBe(q.cost);
    }
  });
});
