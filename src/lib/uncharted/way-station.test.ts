import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beltReaches } from '../flight/belt-reaches';
import { lagrangePoints } from '../flight/lagrange';
import { fuelMoney, mooredAt, ratesAt, spotName, wayOn, wayStation, wayStations } from './anchorages';
import { castOffHold, courseHold, massOf, newGame, tick } from './game';
import { hullRows, shelfRows, useRows, wayRows } from './guide';
import { expensesAt } from './jobs';
import { unchartedGame } from './profile';
import { towns, USUAL_JD } from './towns';
import { DAY, type Game } from './types';
import { sheet } from './upgrades';
import {
  buyStopFuel,
  buyStopStores,
  lastFill,
  leaving,
  refitAtStop,
  repairAtStop,
  stopFuel,
  stopRefits,
  stopStores,
  takeLastFill,
} from './way-station';
import { openGame } from './save';

const halfway = wayStation('earth-moon-l1')!;
const yards = wayStation('earth-moon-l5')!;
const camp = wayStation('sun-jupiter-l4')!;
const start = (patch: Partial<Game> = {}): Game => ({
  ...newGame(7, USUAL_JD),
  purse: 6000,
  provisions: 300,
  fuel: 8000,
  story: null,
  ...patch,
});
const facts = (elapsed: number, world: string, phase: string, fuel = 8000) => ({ elapsed, world, phase, fuel, au: 1 });
/** Flown to a point: under way for a day, then at a buoy. */
function moored(world: string, patch: Partial<Game> = {}) {
  const at = tick(start(patch), facts(0, 'earth', 'parked', patch.fuel));
  const away = tick(
    { ...at, call: at.call && { ...at.call, berthPaid: true } },
    facts(3600, 'earth', 'coasting', patch.fuel),
  );
  return tick(away, facts(DAY, world, 'arrived', patch.fuel));
}
const done = <T extends object>(did: T) => {
  expect(did).not.toHaveProperty('no');
  return (did as unknown as { game: Game }).game;
};

it('has a way station at every balance point, with a name and a port to go on to', () => {
  expect(wayStations.map((s) => s.id).sort()).toEqual([...lagrangePoints, ...beltReaches.filter((r) => r.camp)].map((p) => p.id).sort());
  for (const stop of wayStations) {
    expect(stop.fuelPerTonne).toBeGreaterThan(0);
    expect(stop.ports.length).toBeGreaterThan(0);
    expect(spotName(stop.id)).toBe(stop.name);
    expect(stop.yard > 0 ? stop.repair : 1).toBeTruthy();
  }
  expect(spotName('jupiter')).toBe('Jupiter');
  // The point of a filling station: cheaper than both ports it lies between.
  expect(halfway.fuelPerTonne).toBeLessThan(Math.min(towns.highport.fuelPerTonne, towns.shackleton.fuelPerTonne));
});

it('can be left again from everywhere, whatever the year', () => {
  const game = start();
  for (const stop of wayStations)
    for (let year = 0; year < 12; year += 0.5) {
      const on = wayOn(game, stop, massOf(game), USUAL_JD + 365.25 * year);
      expect(on, stop.name + ' after ' + year + ' years').toBeDefined();
      expect(on!.fuelKg).toBeLessThanOrEqual(sheet(game).tankKg);
      // A little past her stores in the worst year. She may sail on all the same.
      expect(on!.days).toBeLessThan(sheet(game).provisionsDays + 40);
    }
  const long = { from: 'sun-jupiter-l4', to: 'venus', seconds: 130 * DAY, fuelKg: 7000 };
  const camped = moored('sun-jupiter-l4');
  expect(courseHold(camped, long)).toBeUndefined();
  expect(courseHold(camped, { ...long, to: 'sun-jupiter-l5' })).toContain('she carries food for 120');
});

describe('a call at a buoy', () => {
  it('moors her without a fee, pays the crew and lets her go', () => {
    const game = moored('earth-moon-l1');
    expect(mooredAt(game)?.name).toBe('Halfway');
    expect(game.call).toBeUndefined();
    expect(game.ledger.filter((row) => row.kind === 'Berth')).toHaveLength(0);
    expect(Math.round(game.owed)).toBe(0);
    expect(game.log.some((note) => note.text.includes('Moored at Halfway'))).toBe(true);
    expect(castOffHold(game)).toBeUndefined();
    const left = tick(game, facts(DAY + 3600, 'earth', 'coasting'));
    expect(left.log.some((note) => note.text === 'Cast off from Halfway.')).toBe(true);
    // The save keeps her where she lies.
    expect(mooredAt(openGame(JSON.parse(JSON.stringify(game))))?.id).toBe('earth-moon-l1');
  });

  it('never strands a crew that is owed more than the purse holds', () => {
    const game = { ...moored('earth-moon-l1'), purse: 0, owed: 900 };
    expect(castOffHold(game)).toBeUndefined();
    // In a town the crew stays put until it is paid.
    expect(castOffHold({ ...game, world: 'earth' })).toContain('owed');
  });

  it('keeps the fuel money back from the wages', () => {
    const away = tick(start({ fuel: 500, inPort: false, world: 'mars' }), facts(3600, 'mars', 'coasting', 500));
    const game = tick({ ...away, purse: 700, owed: 2000 }, facts(DAY, 'sun-jupiter-l4', 'arrived', 500));
    const { kept } = leaving(game, camp, 500);
    expect(kept).toBeGreaterThan(0);
    expect(game.purse).toBeGreaterThanOrEqual(Math.min(700, kept));
  });
});

describe('the counter', () => {
  it('sells fuel by the tonne for what it says', () => {
    const game = moored('earth-moon-l1');
    const quote = stopFuel(game, halfway, 8000);
    expect(quote).toMatchObject({ kg: 4000, cost: 4 * halfway.fuelPerTonne });
    const paid = done(buyStopFuel(game, halfway, quote.kg));
    expect(paid.purse).toBe(game.purse - quote.cost);
    expect(paid.ledger[0]).toMatchObject({ kind: 'Fuel', text: '4.0\u00a0t of fuel at Halfway', amount: -quote.cost });
    expect(buyStopFuel(game, halfway, 0)).toHaveProperty('no');
  });

  it('sells stores, mends and refits, and never with the money for the way on', () => {
    const rich = moored('earth-moon-l5', { hull: 20 });
    expect(Math.floor(done(buyStopStores(rich, yards, 8000)).provisions)).toBe(sheet(rich).provisionsDays * 5);
    const mended = done(repairAtStop(rich, yards, 8000));
    expect(mended.hull).toBe(sheet(rich).hullPoints);
    expect(mended.purse).toBe(rich.purse - (sheet(rich).hullPoints - 20) * yards.repair!);
    expect(castOffHold(mended)).toContain('On the slip');
    expect(stopRefits(rich, yards).map((offer) => offer.line.id)).toContain('tanks');
    expect(done(refitAtStop(rich, yards, 8000, 'tanks')).upgrades.tanks).toBe(1);
    // With an empty tank what the fuel costs stays in the purse.
    const on = wayOn(rich, yards, massOf(rich), USUAL_JD);
    const poor = { ...rich, purse: fuelMoney(yards, on, 0) };
    expect(repairAtStop(poor, yards, 0)).toHaveProperty('no', expect.stringContaining('stays in the purse'));
    expect(stopStores(poor, yards, 0).units).toBe(0);
    expect(repairAtStop(rich, halfway, 8000)).toHaveProperty('no');
  });

  it('fills a ship that has run out of both for what she has', () => {
    const broke = { ...moored('sun-jupiter-l5'), purse: 40 };
    const stop = wayStation('sun-jupiter-l5')!;
    const last = lastFill(broke, stop, 0)!;
    expect(last.cost).toBe(40);
    const on = wayOn(broke, stop, massOf(broke), USUAL_JD)!;
    expect(last.kg).toBeGreaterThanOrEqual(on.fuelKg - 1);
    expect(done(takeLastFill(broke, stop, last.kg)).purse).toBe(0);
    expect(lastFill({ ...broke, purse: 9000 }, stop, 0)).toBeUndefined();
  });
});

describe('a course there', () => {
  const ask = { from: 'earth', to: 'earth-moon-l1', seconds: DAY, fuelKg: 1100 };
  it('needs no fuel for the way back, but the money for it', () => {
    const at = tick(start({ fuel: 1500 }), facts(0, 'earth', 'parked', 1500));
    const game = { ...at, call: { ...at.call!, berthPaid: true }, owed: 0 };
    expect(courseHold(game, ask)).toBeUndefined();
    expect(courseHold({ ...game, purse: 5 }, ask)).toContain('sells fuel for the way on');
    // A world with nothing to sell still asks for the way back.
    expect(courseHold(game, { ...ask, to: 'jupiter' })).toContain('No port at Jupiter');
  });
  it('is priced at the buoy when she leaves from there', () => {
    expect(ratesAt(start(), 'earth-moon-l1')).toMatchObject({ fuelPerTonne: 54, provisionsPerHeadDay: 3 });
    expect(ratesAt(start(), 'earth')).toBe(towns.highport);
    expect(ratesAt(start(), 'jupiter')).toBeUndefined();
    expect(expensesAt(ratesAt(start(), 'earth-moon-l1')!, 2, 1000, 40, 3)).toEqual({ fuel: 54, wages: 80, provisions: 18 });
  });
  it('is described in the list of destinations', () => {
    expect(unchartedGame.place!(start(), 'earth-moon-l1')).toEqual({
      note: 'Filling station · fuel 54 cr/t',
      wanted: false,
    });
  });
});

it('has its tables in the guide', () => {
  const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
  for (const row of [...wayRows(), ...shelfRows(), ...hullRows(), ...useRows()]) expect(guide, row).toContain(row);
});
