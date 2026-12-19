import { beforeAll, describe, expect, it } from 'vitest';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { registry } from '../flight/registry';
import { sampleCourse } from '../flight/navigation';
import { newCareer, parseCareer, type Career } from './career';
import { industryReport } from './industry';
import { LivingMarket } from './market';
import { defaultRoute, hullPrice, routeIssue, type Hull } from './fleet';
import { expectedStock, marketsFor, totalPrice } from './trading';

let opening: Career;
function restore(career: Career) {
  const parsed = parseCareer(JSON.parse(JSON.stringify(career)));
  if (!parsed.ok) throw Error(parsed.error);
  return new LivingMarket(parsed.career);
}
const buy = (hull: Hull = 'Courier', name = 'Firefly') => ({
  kind: 'purchase' as const,
  port: 'shackleton' as const,
  hull,
  name,
  price: hullPrice(hull),
});
const assign = (shipId = 'ship-2', schedule = defaultRoute('shackleton', 'Courier')) => ({
  kind: 'assign' as const,
  shipId,
  schedule,
});
beforeAll(() => {
  opening = new LivingMarket(newCareer(Date.UTC(2026, 11, 19, 12), 'fleet')).advance(0).career;
}, 15000);

describe('the captain’s shipyard', () => {
  it('only sells at an occupied shipyard, charges the yard price and validates ship names and funds', () => {
    const m = restore(opening);
    for (const order of [
      { ...buy(), price: 1 },
      buy('Hauler'),
      { ...buy(), port: 'highport' as const },
      { ...buy(), port: 'occator' as const },
      buy('Courier', ' Long Odds '),
      buy('Courier', ' '),
    ]) {
      const report = m.advance(0, order);
      expect(report.career.credits).toBe(opening.credits);
      expect(report.career.ships).toHaveLength(1);
    }
    const withoutYard = structuredClone(opening);
    withoutYard.ships[0].dockedAt = 'occator';
    expect(restore(withoutYard).advance(0, { ...buy(), port: 'occator' }).career.ships).toHaveLength(1);
    const r = m.advance(0, buy());
    expect(r.career.credits).toBe(5000 - hullPrice('Courier'));
    expect(r.purchased).toBe('ship-2');
    expect(r.career.ships[1]).toMatchObject({ name: 'Firefly', class: 'Courier', dockedAt: 'shackleton' });
    expect(r.career.trade!.fleet[1].cargo).toEqual([]);
    expect(m.advance(0, buy()).career.ships).toHaveLength(2);
  });

  it('uses one ready hull, builds its replacement from local supplies and carries work across reloads', () => {
    const m = restore({ ...opening, credits: 60000 });
    const sale = m.advance(0, buy()).career;
    const second = buy('Courier', 'Firefly II');
    expect(m.advance(0, second).career.ships).toHaveLength(2);
    const dock = m.markets[1];
    const metals = dock.find((b) => b.good === 'Metals')!;
    metals.stock = 0;
    const blocked = m.advance(DAY / 4).career;
    expect(blocked.trade!.yards.find((y) => y.port === 'shackleton')?.remaining).toBe(0);
    metals.stock = 10;
    const start = m.advance(DAY / 2);
    expect(start.save).toBe(true);
    const working = start.career;
    expect(metals.stock).toBe(6);
    expect(working.trade!.yards.find((y) => y.port === 'shackleton')?.remaining).toBe(4);
    const reload = restore(working);
    expect(reload.advance(DAY, second).career.credits).toBe(sale.credits);
    const finished = reload.advance(DAY * 1.5);
    expect(finished.save).toBe(true);
    const complete = reload.advance(DAY * 1.5, second);
    expect(complete.career.ships).toHaveLength(3);
    expect(complete.career.credits).toBe(sale.credits - second.price);
  }, 20000);

  it('supports independent manual orders on larger holds and rejects inconsistent saves', () => {
    const m = restore({ ...opening, credits: 60000 });
    const r = m.advance(0, buy('Hauler'));
    expect(r.career.ships[1].fuelKg).toBe(registry.Hauler.tank * 1000);
    const paid = m.advance(0, {
      kind: 'buy',
      shipId: 'ship-2',
      port: 'shackleton',
      good: 'Propellant',
      tonnes: 27,
      total: totalPrice(m.markets[1][0], 'buy', 27),
    });
    const states = paid.career.trade!.fleet;
    expect(states[0].cargo).toEqual([]);
    expect(states[1].cargo[0].tonnes).toBe(27);
    expect(restore(paid.career).advance(0, assign()).career.trade!.fleet[1].service).toBeNull();
    const wrong = structuredClone(paid.career);
    wrong.trade!.fleet[1].cargo[0].tonnes = 41;
    expect(parseCareer(wrong).ok).toBe(false);
    wrong.trade!.fleet.reverse();
    expect(parseCareer(wrong).ok).toBe(false);
  });

  it('expands old career inventories without replacing existing stock and rejects impossible builds', () => {
    const { yards, ...trade } = structuredClone(opening.trade!);
    trade.stocks[1].length = 3;
    trade.stocks[2].length = 3;
    const migrated = parseCareer({ ...opening, version: 2, trade });
    expect(migrated.ok).toBe(true);
    if (!migrated.ok) throw Error(migrated.error);
    expect(migrated.career.trade?.yards).toEqual(yards);
    expect(migrated.career.trade?.stocks[1].slice(0, 3)).toEqual(trade.stocks[1]);
    expect(migrated.career.trade?.stocks[2]).toHaveLength(5);
    yards[0].remaining = 30;
    expect(parseCareer({ ...opening, trade: { ...opening.trade, yards } }).ok).toBe(false);
  });

  it('upgrades a version 1 flight without changing the course or losing its hold', () => {
    const m = restore(opening);
    m.advance(0, {
      kind: 'buy',
      port: 'shackleton',
      good: 'Propellant',
      tonnes: 3,
      total: totalPrice(m.markets[1][0], 'buy', 3),
    });
    const r = m.advance(1000, { kind: 'fly', from: 'shackleton', to: 'highport', drive: 1, longCoast: false });
    const { fleet, ...exchange } = r.career.trade!;
    expect(fleet[0].trip).not.toBeNull();
    const legacy = { ...r.career, version: 1, trade: { ...exchange, cargo: fleet[0].cargo, trip: fleet[0].trip } };
    const parsed = parseCareer(legacy);
    if (!parsed.ok) throw Error(parsed.error);
    expect(parsed.career.trade!.fleet[0]).toEqual(fleet[0]);
    expect(restore(parsed.career).advance(fleet[0].trip!.arrival).career.ships[0].dockedAt).toBe('highport');
  }, 15000);
});

describe('repeating routes', () => {
  it('checks every leg including the return, and waits without buying if the reserve binds', () => {
    const m = restore(opening);
    const initial = m.advance(0, buy()).career;
    const schedule = defaultRoute('shackleton', 'Courier');
    expect(routeIssue({ ...schedule, limit: 9 }, 'Courier', 3)).toBeTruthy();
    expect(
      routeIssue({ ...schedule, stops: [...schedule.stops, { port: 'shackleton', load: 'auto' }] }, 'Courier', 3),
    ).toBeTruthy();
    const invalid = structuredClone(schedule);
    invalid.stops[1].load = 'Food';
    expect(m.advance(0, assign('ship-2', invalid)).career.trade!.fleet[1].service).toBeNull();
    const waiting = m.advance(0, assign('ship-2', { ...schedule, reserve: initial.credits }));
    expect(waiting.career.credits).toBe(initial.credits);
    expect(waiting.career.trade!.stocks).toEqual(initial.trade!.stocks);
    expect(waiting.career.trade!.fleet[1].service?.reason).toMatch(/credits/);
    const after = restore(waiting.career).advance(DAY / 4);
    expect(after.career.trade!.fleet[1].trip).toBeNull();
    expect(after.career.trade!.fleet[1].service!.next).toBe(DAY / 2);
  });

  it('shares stock, credits and reservations, restores both flights and settles every arrival just once', () => {
    const m = restore({ ...opening, credits: 12000 });
    m.advance(0, buy());
    const config = { ...defaultRoute('shackleton', 'Courier'), limit: 5, reserve: 400 };
    const first = m.advance(1000, assign('ship-2', config));
    const both = m.advance(2000, assign('ship-1', config));
    const fleet = both.career.trade!.fleet;
    expect(fleet.every((s) => s.trip && s.cargo[0]?.tonnes === 5)).toBe(true);
    expect(both.career.credits).toBe(12000 - hullPrice('Courier') - fleet.reduce((n, s) => n + s.cargo[0].cost, 0));
    expect(marketsFor(both.career.trade!)).toEqual(m.markets);
    const layer = industryReport(both.career.trade!);
    expect(layer.flows.filter((f) => f.owner !== undefined).map((f) => f.tonnes)).toEqual([5, 5]);
    expect(layer.flows.length).toBe(both.career.trade!.routes.length + 2);
    const water = layer.stations.find((s) => s.id === 'shackleton')!;
    expect(water.lines[0].bin.good).toBe('Propellant');
    const fuel = layer.stations[0].deficits.find((d) => d.good === 'Propellant')!;
    expect(fuel.needed).toBe(Math.floor(fuel.target - fuel.stock - fuel.inbound));
    expect(m.markets[1][0].stock).toBe(opening.trade!.stocks[1][0] - 10);
    const back = restore(both.career),
      t = 30000;
    const replay = back.advance(t);
    const firefly = replay.changes.find((s) => s.name === 'Firefly')!;
    expect(sampleCourse(firefly.course!, t)).toEqual(sampleCourse(first.changes.at(-1)!.course!, t));
    const arrival = fleet[1].trip!.arrival;
    const quote = (id?: string) => expectedStock(replay.career.trade!, 'highport', back.markets[0][3], arrival, id);
    expect(quote() - quote('ship-2')).toBe(5);
    back.advance(t, { kind: 'pause', shipId: 'ship-2' });
    const dock = back.advance(arrival);
    const paused = dock.career.trade!.fleet[1];
    expect(paused.service?.paused).toBe(true);
    expect(paused.delivered).toBe(5);
    expect(paused.profit).toBeGreaterThan(0);
    expect(paused.cargo).toEqual([]);
    expect(dock.career.ships[1].dockedAt).toBe('highport');
    expect(back.advance(arrival).career.credits).toBe(dock.career.credits);
    expect(back.advance(arrival + DAY / 4).career.trade!.fleet[1].trip).toBeNull();
    const resumed = back.advance(arrival + DAY / 4, { kind: 'resume', shipId: 'ship-2' });
    // The replacement courier consumed two tonnes of parts, creating
    // a more profitable return load than water at this price.
    expect(resumed.career.trade!.fleet[1].cargo[0]).toMatchObject({ good: 'Machinery', tonnes: 2 });
    const end = restore(resumed.career).advance(4 * DAY);
    expect(end.career.trade!.fleet.every((s) => s.delivered >= 10)).toBe(true);
    expect(parseCareer(end.career).ok).toBe(true);
  }, 30000);

  it('flies an empty positioning leg, then loads a specified commodity for an interplanetary third stop', () => {
    const m = restore({ ...opening, credits: 60000 });
    m.advance(0, buy('Hauler'));
    const order = assign('ship-2', {
      drive: 1,
      reserve: 500,
      limit: 16,
      stops: [
        { port: 'shackleton', load: 'empty' },
        { port: 'highport', load: 'Water' },
        { port: 'phobos-yard', load: 'empty' },
      ],
    });
    const first = m.advance(0, order).career;
    expect(first.trade!.fleet[1].cargo).toEqual([]);
    expect(first.credits).toBe(60000 - hullPrice('Hauler'));
    const launch = first.trade!.fleet[1].trip!.arrival + DAY / 4;
    const second = restore(first).advance(launch).career;
    const state = second.trade!.fleet[1];
    expect(state.service?.index).toBe(1);
    expect(state.trip).toMatchObject({ from: 'highport', to: 'phobos-yard', longCoast: true });
    expect(state.cargo[0].good).toBe('Water');
    expect(state.cargo[0].tonnes).toBeLessThanOrEqual(16);
    const replay = restore(second).advance(launch);
    expect(replay.changes.at(-1)!.course!.mass!.cargoKg).toBe(state.cargo[0].tonnes * 1000);
  }, 20000);

  it('releases the inbound reservation on cancellation and keeps the cargo and ongoing flight', () => {
    const m = restore(opening);
    m.advance(0, buy());
    const r = m.advance(1000, assign());
    const inbound = m.markets[0][3].inbound;
    const cancel = m.advance(1000, { kind: 'cancel', shipId: 'ship-2' });
    expect(cancel.career.credits).toBe(r.career.credits);
    expect(m.markets[0][3].inbound).toBe(inbound - 8);
    const before = r.career.trade!.fleet[1];
    const dock = restore(cancel.career).advance(before.trip!.arrival);
    expect(dock.career.trade!.fleet[1].cargo).toEqual(before.cargo);
    expect(dock.career.trade!.fleet[1].service).toBeNull();
    expect(dock.arrivals).toContain('ship-2');
  }, 12000);
});
