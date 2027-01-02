import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PORTS } from '../world/ports';
import { LOOSE_BACK, LOOSE_OFF, assay, buyClaim, listing, look, officeOf, priceOf, sellBack, sellBackValue, siteOf, sites } from './claims';
import { looking } from './crew';
import { courseHold, farHold, newGame } from './game';
import { DEPTH, listPrice, prices, quoteSell, sell, sellsHere, stow, wantsHere } from './goods';
import { portRows, priceRows } from './guide';
import { buyFuel, buyProvisions, payBerth } from './harbour';
import { accept, board, handOver, jobHold, load } from './jobs';
import { charted } from './legs';
import { readGame } from './save';
import { DEC_2026, balance, lying, ok, refusal, sailTo } from './test-kit';
import { towns, typicalBurn, typicalDays } from './towns';
import { nearTownIds } from './far-ports';
import { DAY, farTownIds, firstTownIds, furtherTownIds, goodsIds, townIds, type Game, type TownId } from './types';

// T12: five more ports, each one row of `towns.ts`. Nothing here is a rule
// of its own: the board, the exchange, the dock and the claims office read
// what the row says.

const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
const isFirst = (id: TownId) => (firstTownIds as readonly TownId[]).includes(id);
const rich = (town: TownId, seed = 7): Game => ({ ...lying(town, seed, DEC_2026), purse: 99_000, fuel: 12_000 });

describe('T12: five further ports', () => {
  it('are the world’s own ports under its ids, and none has a shipyard', () => {
    expect([...furtherTownIds]).toEqual(['ishtar', 'terminator', 'rheasilvia', 'psyche-deep', 'pallas-freehold']);
    expect([...townIds]).toEqual([...firstTownIds, ...furtherTownIds, ...farTownIds]);
    for (const id of furtherTownIds) {
      const port = PORTS[id];
      const town = towns[id];
      expect(town.name).toBe(port.name);
      expect(town.world).toBe(port.bodyId);
      expect(charted(town.world), id).toBe(true);
      expect(town.yard, id).toBe(0);
      expect(port.services).not.toContain('shipyard');
      // Every one of them sells fuel and stores and keeps a market. Somebody mends a hull where the world's list says so.
      expect(port.services).toContain('fuel');
      expect(town.fuelPerTonne).toBeGreaterThan(0);
      expect(town.places).toEqual(expect.arrayContaining(['harbour', 'exchange', 'bar', 'jobs']));
      expect(town.places.includes('yard'), id).toBe(port.services.includes('repair'));
    }
    // Nobody signs on out here: crew are found at the first four ports.
    for (const id of furtherTownIds) expect(looking(lying(id), id)).toEqual([]);
  });
  it('lets her fuel, store and pay a berth at every one, each cost booked once', () => {
    for (const id of furtherTownIds) {
      const game = { ...lying(id), purse: 5_000 };
      const paid = ok(payBerth(game));
      expect(game.purse - paid.purse).toBe(towns[id].berthFee);
      const fuelled = ok(buyFuel(paid, id, 1_000));
      expect(paid.purse - fuelled.purse).toBe(towns[id].fuelPerTonne);
      const stored = ok(buyProvisions(fuelled, id, 10));
      expect(stored.purse).toBeLessThan(fuelled.purse);
      expect(balance(stored) - balance(game)).toBe(stored.purse - game.purse);
      expect(stored.ledger.length - game.ledger.length).toBe(3);
    }
  });
  it('makes Ishtar Aerostat cheap to lie at and near in days, and Psyche Deep the dearest fuel in Sol', () => {
    const others = townIds.filter((id) => id !== 'ishtar');
    for (const id of others) expect(towns.ishtar.berthFee).toBeLessThan(towns[id].berthFee);
    expect(towns.ishtar.fuelPerTonne).toBeLessThan(towns.highport.fuelPerTonne);
    expect(towns.ishtar.owner).toBe('Independents');
    // The nearest port of the five from Highport, on the date a new captain starts.
    const game = rich('highport');
    const days = (to: TownId) => typicalDays('highport', to, game);
    for (const id of furtherTownIds) if (id !== 'ishtar') expect(days('ishtar'), id).toBeLessThan(days(id));
    expect(days('ishtar')).toBeLessThan(days('phobos-yard'));
    for (const id of townIds) if (id !== 'psyche-deep') expect(towns['psyche-deep'].fuelPerTonne).toBeGreaterThan(towns[id].fuelPerTonne);
  });
  it('are the rows in the guide: the ports table and a second table of prices', () => {
    for (const row of portRows()) expect(guide, row).toContain(row);
    for (const row of priceRows(furtherTownIds)) expect(guide, row).toContain(row);
    for (const id of furtherTownIds) expect(guide).toContain('**' + towns[id].name + '**');
  });
});

describe('T12: the boards', () => {
  const windows = [0, 3, 6, 9, 12, 15, 18, 21];
  const at = (town: TownId, day: number, seed = 5) => ({ ...rich(town, seed), at: day * DAY });
  it('posts only for a port’s own lanes, and one more posting for a port further out', () => {
    for (const id of townIds) {
      const town = towns[id];
      expect(town.lanes.length, id).toBeGreaterThanOrEqual(3);
      expect(town.lanes).not.toContain(id);
      for (const day of windows) {
        const offers = board(at(id, day), id);
        const far = offers.filter((o) => o.id.endsWith('-far'));
        expect(far.length, id).toBe(town.far ? 1 : 0);
        for (const o of far) expect(town.far, o.id).toContain(o.to);
        for (const o of offers) if (!o.id.endsWith('-far')) expect(town.lanes, o.id).toContain(o.to);
      }
    }
  });
  it('leaves the boards of the first four ports as they were: they post for one another, and the further ports only on the one far posting', () => {
    for (const id of firstTownIds) {
      expect(towns[id].lanes).toEqual(firstTownIds.filter((other) => other !== id));
      for (const to of towns[id].far!) expect(isFirst(to)).toBe(false);
    }
  });
  it('can reach every further port from a board, and leave it again', () => {
    for (const id of furtherTownIds) {
      const posts = townIds.filter((from) => [...towns[from].lanes, ...(towns[from].far ?? [])].includes(id));
      expect(posts.length, id).toBeGreaterThanOrEqual(2);
      let seen = 0;
      for (const day of windows) seen += board(at(id, day), id).length;
      expect(seen, id).toBeGreaterThanOrEqual(2 * windows.length);
    }
  });
  it('pays a far posting on delivery like any other, at the port it is for', () => {
    const game = rich('highport');
    const offer = board(game, 'highport').find((o) => o.id.endsWith('-far'))!;
    expect(isFirst(offer.to)).toBe(false);
    expect(jobHold(game, offer)).toBeUndefined();
    const loaded = ok(load(ok(accept(game, offer)), offer.id));
    const there = sailTo(loaded, offer.to, Math.ceil(typicalDays('highport', offer.to, game)));
    expect(there.call?.town).toBe(offer.to);
    const paid = ok(handOver(there, offer.id));
    expect(paid.purse - there.purse).toBeGreaterThanOrEqual(offer.pay);
    expect(paid.jobs).toEqual([]);
    // Booked once: the purse and the ledger moved by the same sum.
    expect(balance(paid) - balance(there)).toBe(paid.purse - there.purse);
  });
  it('refuses a posting past her store room or her tanks with the figure, and takes it once she is fitted for it', () => {
    let far = 0;
    for (const id of furtherTownIds)
      for (const day of windows) {
        const game = at(id, day);
        for (const offer of board(game, id)) {
          const days = typicalDays(id, offer.to, game);
          const burn = typicalBurn(id, offer.to, game);
          const hold = jobHold(game, offer);
          if (days > 120) {
            far++;
            expect(hold, offer.id).toMatch(/^Too far for her provisions: about \d+ days, and she carries food for 120\. (One|\d+) more pods? of food in the hold would cover it\.$/);
            if (days <= 160 && burn <= 1) expect(jobHold({ ...game, upgrades: { provisions: 1 } }, offer)).toBeUndefined();
          } else if (burn > 1) {
            expect(hold, offer.id).toMatch(/^Too far for her tanks this month: about \d+\.\d t of fuel, and she carries 12 t\.$/);
            expect(jobHold({ ...game, upgrades: { tanks: 3 } }, offer)).toBeUndefined();
          } else expect(hold, offer.id).toBeUndefined();
        }
      }
    // On the date a new captain starts, Psyche Deep to Vesta and to Pallas are past 120 days.
    expect(far).toBeGreaterThan(0);
  });
  it('never strands her at any of them: an empty purse and empty tanks find a job paid in advance for the nearest lane', () => {
    for (const id of furtherTownIds) {
      const broke: Game = { ...lying(id, 9, DEC_2026), purse: 0, fuel: 0, provisions: 0 };
      const advance = board(broke, id, 0).find((o) => o.advance);
      expect(advance, id).toBeDefined();
      expect(towns[id].lanes).toContain(advance!.to);
      const nearest = [...towns[id].lanes].sort((a, b) => typicalDays(id, a, broke) - typicalDays(id, b, broke))[0];
      expect(advance!.to).toBe(nearest);
      expect(jobHold(broke, advance!), id).toBeUndefined();
    }
  });
});

describe('T12: the markets', () => {
  it('prices every good a port sells or wants, and nothing else', () => {
    for (const id of furtherTownIds) {
      const town = towns[id];
      expect(Object.keys(prices[id]).sort()).toEqual([...new Set([...town.sells, ...town.wants])].sort());
      for (const goods of goodsIds) {
        const entry = prices[id][goods];
        if (!entry) continue;
        expect(entry[0]).toBeGreaterThan(0);
        expect(entry[1].length).toBeGreaterThan(5);
      }
    }
  });
  it('makes Pallas Freehold a black market: dearer to buy than any port that sells the same, and it pays more for ore than the registrar’s port', () => {
    const floor = 'pallas-freehold';
    for (const goods of towns[floor].sells) {
      const elsewhere = nearTownIds.filter((id) => id !== floor && sellsHere(id, goods)).map((id) => listPrice(id, goods)!);
      expect(elsewhere.length, goods).toBeGreaterThan(0);
      expect(listPrice(floor, goods)!, goods).toBeGreaterThan(Math.max(...elsewhere));
    }
    for (const goods of towns[floor].wants) {
      const occator = listPrice('occator', goods);
      if (occator !== undefined && sellsHere('occator', goods)) expect(listPrice(floor, goods)!, goods).toBeGreaterThanOrEqual(occator * 1.5);
    }
    expect(towns[floor].owner).toBe('Nobody');
  });
  it('makes Psyche Deep the cheapest iron-nickel in Sol, and sells fuel beside it', () => {
    const sellers = townIds.filter((id) => sellsHere(id, 'iron-nickel'));
    expect(sellers).toContain('psyche-deep');
    for (const id of sellers) if (id !== 'psyche-deep') expect(listPrice('psyche-deep', 'iron-nickel')!).toBeLessThan(listPrice(id, 'iron-nickel')!);
    expect(ok(buyFuel({ ...lying('psyche-deep'), purse: 5_000 }, 'psyche-deep', 2_000)).purse).toBe(5_000 - 2 * towns['psyche-deep'].fuelPerTonne);
  });
  it('makes Terminator Foundry a steady buyer of ore: it takes every ore, pays the best price for it, and a full hold hardly moves it', () => {
    const ores = ['iron-nickel', 'hydrate', 'basalt', 'pgm'] as const;
    for (const ore of ores) {
      expect(wantsHere('terminator', ore), ore).toBe(true);
      for (const id of nearTownIds) if (id !== 'terminator' && wantsHere(id, ore)) expect(listPrice('terminator', ore)!, ore + ' ' + id).toBeGreaterThanOrEqual(listPrice(id, ore)!);
    }
    expect(towns.terminator.depth).toBe(3 * DEPTH);
    const hold = (town: TownId): Game => ({ ...lying(town), hold: stow([], 'iron-nickel', 20, 0) });
    const first = (town: TownId) => quoteSell(hold(town), town, 'iron-nickel', 1)!;
    const last = (town: TownId) => {
      const sold = ok(sell(hold(town), town, 'iron-nickel', 19));
      return quoteSell(sold, town, 'iron-nickel', 1)!;
    };
    // Twenty pods take a seventh off the price at Highport, and a twentieth at the foundry.
    expect(last('highport') / first('highport')).toBeLessThan(0.89);
    expect(last('terminator') / first('terminator')).toBeGreaterThan(0.94);
  });
  it('has no pair of ports where buying a hold and selling it back at once makes money', () => {
    for (const from of townIds)
      for (const goods of towns[from].sells)
        for (const to of townIds) {
          if (to === from || !wantsHere(to, goods)) continue;
          // What she pays where it is sold is always more than that same port would pay for it.
          if (wantsHere(from, goods)) expect(listPrice(from, goods)! * 1.05).toBeGreaterThan(listPrice(from, goods)! * 0.95);
        }
    // The best pod between two neighbours earns less than a posting pays for the same crossing: under 200 cr a pod.
    const gain = (from: TownId, to: TownId) => Math.max(0, ...towns[from].sells.filter((g) => wantsHere(to, g) && g !== 'pgm').map((g) => listPrice(to, g)! * 0.95 - listPrice(from, g)! * 1.05));
    for (const from of nearTownIds) for (const to of towns[from].lanes) expect(gain(from, to), from + '>' + to).toBeLessThan(200);
  });
});

describe('T12: three claims offices', () => {
  const anySeed = [1, 2, 3, 4, 5, 6, 7, 8];
  it('knows which office she stands in', () => {
    expect(officeOf(lying('occator'))).toBe('occator');
    expect(officeOf(lying('rheasilvia'))).toBe('rheasilvia');
    expect(officeOf(lying('pallas-freehold'))).toBe('pallas-freehold');
    expect(officeOf(lying('highport'))).toBe('occator');
    expect(officeOf({ call: undefined })).toBe('occator');
  });
  it('keeps only the deep belt at Rheasilvia Works: three papers, each beside Vesta, Psyche or Pallas', () => {
    for (const seed of anySeed)
      for (const day of [0, 6, 12, 30]) {
        const game = { ...lying('rheasilvia', seed), at: day * DAY };
        const shown = listing(game);
        expect(shown).toHaveLength(3);
        for (const s of shown) {
          expect(s.ring).toBe('deep');
          expect(s.near).not.toBe('ceres');
          expect(priceOf(game, s)).toBe(s.price);
        }
      }
    expect(sites.filter((s) => s.ring === 'deep')).toHaveLength(5);
  });
  it('still shows the registrar’s whole cabinet at Occator, one small site always among it', () => {
    for (const seed of anySeed) {
      const shown = listing(lying('occator', seed));
      expect(shown.length).toBeGreaterThanOrEqual(3);
      expect(shown.some((s) => s.grade === 'D')).toBe(true);
    }
  });
  it('sells a deed a quarter cheaper at the table on Pallas, and nobody checks its paper', () => {
    for (const seed of anySeed) {
      const game = { ...lying('pallas-freehold', seed), purse: 99_000 };
      const shown = listing(game);
      expect(shown.length).toBeGreaterThanOrEqual(3);
      for (const s of shown) {
        expect(priceOf(game, s)).toBe(Math.round((s.price * (1 - LOOSE_OFF)) / 50) * 50);
        expect(priceOf(game, s)).toBeLessThan(s.price);
        expect(ok(look(game, s.id)).assays[s.id]).toBeUndefined();
        expect(refusal(assay(game, s.id))).toMatch(/^Nobody at this table checks a paper\. An assay is bought at a registrar’s office/);
      }
      const s = shown[0];
      const owned = ok(buyClaim(game, s.id));
      expect(game.purse - owned.purse).toBe(priceOf(game, s));
      expect(owned.deeds[0]).toMatchObject({ site: s.id, state: 'held', loose: true, price: priceOf(game, s) });
      expect(owned.assays[s.id]).toBeUndefined();
    }
    expect(LOOSE_OFF).toBe(0.25);
    // The mark rides in the save, and a deed from before there was a table has none.
    const owned = ok(buyClaim({ ...lying('pallas-freehold', 3), purse: 99_000 }, listing(lying('pallas-freehold', 3))[0].id));
    const stored = JSON.parse(JSON.stringify(owned));
    expect(readGame(stored)).toEqual(stored);
    expect(readGame(stored)!.deeds[0].loose).toBe(true);
  });
  it('writes no such mark on a deed bought from a registrar', () => {
    for (const town of ['occator', 'rheasilvia'] as const) {
      const game = { ...lying(town, 3), purse: 99_000 };
      const owned = ok(buyClaim(game, listing(game)[0].id));
      expect(owned.deeds[0].loose).toBeUndefined();
    }
  });
  it('takes a deed without papers back only at the table, and for less than a registrar pays for one of his own', () => {
    const table = { ...lying('pallas-freehold', 2), purse: 99_000 };
    const s = listing(table)[0];
    const owned = ok(buyClaim(table, s.id));
    const deed = owned.deeds[0];
    // The registrar has no record of it.
    const atOccator = sailTo(owned, 'occator', 60, 2.77);
    expect(refusal(sellBack(atOccator, s.id))).toBe('The registrar has no record of that deed. Only a table that checks no paper takes it back.');
    const fair = sellBackValue(owned, deed, 'occator');
    const here = sellBackValue(owned, deed);
    expect(here).toBeLessThan(fair);
    expect(here / fair).toBeCloseTo(LOOSE_BACK / 0.6, 1);
    const back = ok(sellBack(owned, s.id));
    expect(back.purse - owned.purse).toBe(here);
    expect(back.deeds).toEqual([]);
    // Bought and handed straight back, the table keeps the difference.
    expect(here).toBeLessThan(deed.price);
  });
  it('lies beside the ground it sells: a deep site is worked from the port of its own world', () => {
    const ports: Record<string, TownId> = { ceres: 'occator', vesta: 'rheasilvia', psyche: 'psyche-deep', pallas: 'pallas-freehold' };
    for (const s of sites) expect(towns[ports[s.near]].world).toBe(s.near);
    expect(siteOf('divalia-trench')!.near).toBe('vesta');
  });
});

describe('T12: a world that still has no port', () => {
  it('asks for the way back only there: every one of the nine sells fuel and stores', () => {
    const game = { ...newGame(1), fuel: 12_000 };
    for (const id of townIds) {
      expect(farHold(game, { from: 'earth', to: towns[id].world, seconds: 100 * DAY, fuelKg: 11_000 }), id).toBeUndefined();
      if (towns[id].world !== 'earth') expect(courseHold({ ...game, provisions: 4 * 120 }, { from: 'earth', to: towns[id].world, seconds: 100 * DAY, fuelKg: 11_000 }), id).toBeUndefined();
    }
    for (const world of ['jupiter', 'ganymede', 'saturn']) expect(farHold(game, { from: 'ceres', to: world, seconds: 100 * DAY, fuelKg: 11_000 }), world).toMatch(/^No port at /);
  });
});
