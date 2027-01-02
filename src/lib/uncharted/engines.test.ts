import { describe, expect, it } from 'vitest';
import { parseShipSave, restoreShip, saveShip } from '../flight/ship-save';
import { beltSite, flightSystem } from '../flight/ship-belt';
import { planCourse, stationAt, type Course, type Order } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { FlightSimulation } from '../flight/simulation';
import { sol } from '../../data/sol';
import { livingSol } from '../world/system';
import { engineList, engines, lit, shedOf } from './engines';
import { castOffHold, massOf, sameMass, tick } from './game';
import { engineRows } from './guide';
import { crossingSupplies, payBerth } from './harbour';
import { burnOf, leg } from './legs';
import { thermalDistance } from './raiders';
import { readGame } from './save';
import { facts, lying, ok, refusal } from './test-kit';
import { thermalProfile } from './thermal';
import { feedTorch, iceHold, icePods, setPlain, torchHold } from './torch';
import { DAY, HOUR, engineIds, type EngineId, type Game } from './types';
import { sheet } from './upgrades';
import { engineOffer, fitEngine, REHANG } from './yard';
import { readFileSync } from 'node:fs';

const jd = 2_461_423.5;
const ice = { goods: 'deuterium', pods: 2, cost: 0 } as const;
const wearing = (id: EngineId, more: Partial<Game> = {}): Game => ({
  ...lying('highport'), at: 0, fuel: 12_000, hold: [{ goods: 'basalt', pods: 22, cost: 0 }, ice],
  ...(id === 'twins' ? {} : { engines: { fitted: id, owned: ['twins', id] } }), ...more,
});
const flown = (game: Game, to = 'mars', from = 'earth'): Course => {
  const slot = beltSite(from)?.slot ?? 0;
  const order = {
    epoch: jd, state: stationAt(new Propagator(livingSol, jd), from, 0, [0, 0, 0], slot).state, origin: from, target: to, drive: 1,
    longCoast: false, fuel: 12_000, mass: massOf(game), stationSlot: slot, constantDrive: true, destinationSlot: beltSite(to)?.slot,
  } as Order;
  return planCourse(flightSystem(order), order);
};
const days = (c: Course) => (c.arrival - c.departure) / DAY;

describe('the engines on the same crossing, by the real planner', () => {
  const courses = Object.fromEntries(engineIds.map((id) => [id, flown(wearing(id))])) as Record<EngineId, Course>;
  const { twins, lantern, hotfoot, hush, torch } = courses;
  const seen = (id: EngineId) => thermalProfile(courses[id], sheet(wearing(id)).plume).visibleSeconds / HOUR;

  it('makes each of them better at one thing and worse at another', () => {
    expect(lantern.fuelUsed).toBeLessThan(twins.fuelUsed * 0.8);
    expect(days(lantern)).toBeGreaterThan(days(twins) + 1);
    expect(days(hotfoot)).toBeLessThan(days(twins) * 0.78);
    expect(hotfoot.fuelUsed).toBeGreaterThan(twins.fuelUsed * 1.1);
    expect(seen('hotfoot')).toBeGreaterThan(seen('twins') * 1.4);
    expect(seen('hush')).toBe(0);
    expect(hush.fuelUsed).toBeGreaterThan(twins.fuelUsed);
    expect(days(torch)).toBeLessThan(days(hotfoot));
    expect(torch.fuelUsed).toBeLessThan(twins.fuelUsed);
    expect(seen('torch')).toBeGreaterThan(seen('hotfoot'));
  });
  it('agrees with the estimate the boards and the harbour office use', () => {
    for (const id of engineIds) {
      const mass = massOf(wearing(id)), way = leg('earth', 'mars', jd, 1, mass.pace);
      expect(way.days, id).toBeCloseTo(days(courses[id]), 0);
      expect(burnOf(way.deltaV, mass, 12_000) / courses[id].fuelUsed, id).toBeGreaterThan(0.9);
      expect(burnOf(way.deltaV, mass, 12_000) / courses[id].fuelUsed, id).toBeLessThan(1.1);
    }
  });
  it('asks for stores and fuel for the days and the burn of her own engine', () => {
    const ask = (id: EngineId) => crossingSupplies(wearing(id), 'highport', 'occator');
    expect(ask('hotfoot').days).toBeLessThan(ask('twins').days);
    expect(ask('lantern').fuelKg).toBeLessThan(ask('twins').fuelKg);
  });
  it('leaves raiders less to go on with a cold one, and more with a hot one', () => {
    const far = flown(wearing('twins'), 'vesta', 'ceres');
    const at = (id: EngineId) => thermalDistance(far, sheet(wearing(id)).plume, far.arrival);
    expect(at('hush')).toBe(0);
    expect(at('hotfoot')).toBeGreaterThan(at('twins'));
  });
});

describe('what an engine is to the ship', () => {
  it('flies a ship that never changed engines as she always flew', () => {
    const game = lying('highport');
    expect(game.engines).toBeUndefined();
    expect('pace' in massOf(game)).toBe(false);
    expect(massOf(game)).toEqual(massOf({ ...game, engines: { fitted: 'twins', owned: ['twins'] } }));
    expect(sheet(game)).toMatchObject({ dryKg: 8_000, drives: [1, 1.5], plume: { rating: 1.5, heat: 1, cooling: 1 } });
  });
  it('turns her rating and her weight', () => {
    for (const engine of engineList) {
      const s = sheet(wearing(engine.id));
      expect(s.dryKg).toBe(8_000 + engine.mass);
      expect(s.plume.rating, engine.id).toBe(1.5 + engine.g);
    }
    expect(sheet(wearing('torch', { upgrades: { drive: 3 } })).plume.rating).toBe(3);
    expect(sameMass(massOf(wearing('twins')), massOf(wearing('hotfoot')))).toBe(false);
  });
  it('wears by the engine: half with the Lantern, twice with the Hotfoot', () => {
    const wear = (id: EngineId) => {
      const game = { ...wearing(id), inPort: false, fuel: 12_000, engineering: undefined };
      return tick(game, facts(DAY, 'earth', 'burning', 1, 4_000)).engineering!.wear.drive!;
    };
    expect(wear('lantern') / wear('twins')).toBeLessThan(0.75);
    expect(wear('hotfoot') / wear('twins')).toBeGreaterThan(1.5);
  });
});

describe('an engine at the yard', () => {
  const rich = () => ({ ...ok(payBerth(lying('highport'))), purse: 200_000 });
  it('is hung once for its price, and again for a day and a small bill', () => {
    const one = ok(fitEngine(rich(), 'highport', 'lantern'));
    expect(one).toMatchObject({ purse: 188_000, engines: { fitted: 'lantern', owned: ['twins', 'lantern'] } });
    expect(one.ledger[0]).toMatchObject({ kind: 'Refit', amount: -12_000, text: 'Engine fitted at Highport: Lantern' });
    expect(castOffHold(one)).toMatch(/On the slip: engines: 36 hours more/);
    expect(refusal(fitEngine(one, 'highport', 'lantern'))).toBe('On her mounts now.');
    const back = ok(fitEngine(one, 'highport', 'twins'));
    expect(back).toMatchObject({ purse: 188_000 - REHANG.price, engines: { fitted: 'twins', owned: ['twins', 'lantern'] } });
    expect(engineOffer(back, { yard: 2 }, 'lantern')).toMatchObject({ owned: true, price: REHANG.price, hold: undefined });
  });
  it('is a job for a yard, and the last two for a big one', () => {
    const game = rich();
    expect(engineOffer(game, { yard: 1 }, 'lantern').hold).toMatch(/job for a yard/);
    expect(engineOffer(game, { yard: 2 }, 'hush').hold).toMatch(/Highport or Phobos Yard/);
    expect(engineOffer(game, { yard: 3 }, 'hush').hold).toBeUndefined();
    expect(refusal(fitEngine({ ...game, purse: 100 }, 'highport', 'lantern'))).toContain('short');
  });
  it('sells the Torch to a house with heavy ice in the hold, and takes the pod', () => {
    const game = rich(), house = { ...game, company: { name: 'X', founded: 0, account: 0, lines: [], books: [] } as unknown as Game['company'] };
    expect(engineOffer(game, { yard: 3 }, 'torch').hold).toMatch(/“A house”.*We are not in it/);
    expect(engineOffer({ ...house, purse: 10_000 }, { yard: 3 }, 'torch').hold).toMatch(/We are “One rock”/);
    expect(engineOffer(house, { yard: 3 }, 'torch').hold).toMatch(/1 heavy ice .*We have 0/);
    const fitted = ok(fitEngine({ ...house, hold: [ice] }, 'highport', 'torch'));
    expect(fitted.hold).toEqual([{ goods: 'deuterium', pods: 1, cost: 0 }]);
    expect(lit(fitted)).toBe(true);
  });
});

describe('the Torch and its heavy ice', () => {
  it('takes a pod for every 16 t of fuel, and asks before she goes', () => {
    const game = wearing('torch');
    expect([0, 8_000, 16_000, 16_001].map((kg) => icePods(game, kg))).toEqual([0, 1, 1, 2]);
    expect(iceHold(game, 20_000)).toBeUndefined();
    expect(iceHold(game, 40_000)).toMatch(/wants 3 pods of heavy ice.*we have 2/);
    const once = feedTorch(game, 8_000);
    expect(once.hold.find((lot) => lot.goods === 'deuterium')!.pods).toBe(1);
    expect(shedOf(once).burnt).toBe(8_000);
    // The pod that is in the burner is paid for.
    expect(icePods(once, 8_000)).toBe(0);
    let slow = game;
    for (let i = 0; i < 80; i++) slow = feedTorch(slow, 100);
    expect(slow).toEqual(once);
  });
  it('runs plain without it, or when it is told to, and flies like an old engine', () => {
    const bare = wearing('torch', { hold: [] }), told = setPlain(wearing('torch'), true);
    for (const game of [bare, told]) {
      expect(lit(game)).toBe(false);
      expect(iceHold(game, 20_000)).toBeUndefined();
      expect(feedTorch(game, 8_000)).toBe(game);
      expect('pace' in massOf(game)).toBe(false);
    }
    expect(massOf(setPlain(told, false)).pace).toBe(engines.torch.pace);
    expect(torchHold({ ...told, inPort: false })).toMatch(/laid/);
    expect(torchHold(wearing('twins'))).toMatch(/every harbour sells/);
  });
  it('makes the next course pay for what the last pod could not', () => {
    const game = feedTorch(wearing('torch', { hold: [{ ...ice, pods: 1 }] }), 17_000);
    expect(icePods(game, 100)).toBe(1);
    expect(iceHold(game, 100)).toMatch(/we have 0/);
  });
});

describe('saves', () => {
  it('reads one from before the engines, and keeps them in one from after', () => {
    for (const game of [lying('highport'), wearing('hotfoot'), feedTorch(wearing('torch', { upgrades: { tanks: 4 } }), 5_000)])
      expect(readGame(JSON.parse(JSON.stringify(game)))).toEqual(JSON.parse(JSON.stringify(game)));
    expect(readGame(JSON.parse(JSON.stringify(wearing('hush', { engines: { fitted: 'hush', owned: ['twins'] } }))))).toBeUndefined();
  });
  it('keeps the pace of a course, and a tank that holds more than Aurora’s', () => {
    const mass = { dryKg: 12_000, tankKg: 30_000, cargoKg: 1_000, trim: 2.1, pace: 1.5 };
    const ship = new FlightSimulation(sol, 'earth', jd);
    ship.weigh(() => mass, true);
    expect(ship.execute(planCourse(sol, ship.order('mars', 1)))).toBe(true);
    const read = restoreShip(parseShipSave(saveShip(ship, ship.course!, 1_000)), 1_000, () => mass);
    expect(read.course).toMatchObject({ mass, startFuel: 30_000, arrival: ship.course!.arrival });
  });
});

it('has a row in the guide for each of them', () => {
  const guide = readFileSync('docs/UNCHARTED.md', 'utf8');
  for (const row of engineRows()) expect(guide, row).toContain(row);
});
