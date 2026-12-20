import { it, expect } from 'vitest';
import { parse } from 'valibot';
import { bestPort, portQuote } from './ship-economy';
import { emptyFleet } from './ship-dispatch';
import { miningSchema, survey, operate, type Mining } from './ship-mining';
import {
  advanceFreight,
  emptyFreight,
  orderFreight,
  away,
  quote,
  buyers,
  capacity,
  freightSchema,
  availablePods,
  claimFor,
  durationOf,
  type Freight,
  type Order,
  type Source,
} from './ship-freight';

function complete(f: Freight, order: Order, mining: Mining = {}, elapsed = 0) {
  const start = orderFreight(f, order, mining, elapsed);
  expect(start.job).not.toBeNull();
  const end = advanceFreight(start, durationOf(order), mining, elapsed);
  return parse(freightSchema, end);
}

it.each(['tranquility', 'shackleton', 'quarry', 'ice', 'water', 'driver'] as const)(
  'compares port bids and earns only the margin on %s consignment',
  (at) => {
    const landed = complete(emptyFreight(), { kind: 'fly', to: at });
    const full = complete(landed, { kind: 'load', pods: capacity, own: false });
    expect(full.cargo?.pods).toBe(4);
    const lot = full.cargo!;
    const fleet = emptyFleet();
    const best = bestPort(fleet, lot.source);
    for (const buyer of buyers) {
      const q = quote(lot, buyer);
      expect(portQuote(fleet, lot, buyer).net).toBeLessThanOrEqual(portQuote(fleet, lot, best).net);
      expect(q.net).toBeGreaterThan(0);
      expect(q.fee).toBeGreaterThan(0);
      const port = complete(full, { kind: 'fly', to: buyer });
      const partial = complete(port, { kind: 'sell', pods: 3 });
      expect(partial.cargo?.pods).toBe(1);
      expect(partial.earned).toBe(0.75 * q.net);
      const sold = complete(partial, { kind: 'sell', pods: 1 });
      expect(sold.cargo).toBeNull();
      expect(sold.earned).toBe(q.net);
      expect(orderFreight(sold, { kind: 'sell', pods: 1 }, {}, 0)).toBe(sold);
      const home = complete(sold, { kind: 'fly', to: 'aurora' });
      expect(away(home)).toBe(false);
      expect(home.earned).toBe(q.net);
    }
  },
);

it('rejects invalid quantities, mixed lots, selling at the source, loading at a port and overlapping orders', () => {
  const f: Freight = { ...emptyFreight(), at: 'ice' };
  const load: Order = { kind: 'load', pods: 3, own: false };
  const loaded = complete(f, load);
  for (const pods of [-1, 0, 1.5, 2, 5, NaN]) expect(orderFreight(loaded, { ...load, pods }, {}, 0)).toBe(loaded);
  expect(orderFreight(loaded, { ...load, pods: 1, own: true }, {}, 0)).toBe(loaded);
  expect(orderFreight(loaded, { kind: 'sell', pods: 1 }, {}, 0)).toBe(loaded);
  const next = complete(loaded, { kind: 'fly', to: 'driver' });
  expect(orderFreight(next, { ...load, pods: 1 }, {}, 0)).toBe(next);
  const flight = orderFreight(next, { kind: 'fly', to: 'selene' }, {}, 0);
  expect(orderFreight(flight, { kind: 'fly', to: 'aurora' }, {}, 0)).toBe(flight);
  const port = advanceFreight(flight, 25, {}, 0);
  expect(orderFreight(port, load, {}, 0)).toBe(port);
  expect(orderFreight(port, { kind: 'sell', pods: 4 }, {}, 0)).toBe(port);
  expect(orderFreight(port, { kind: 'fly', to: 'selene' }, {}, 0)).toBe(port);
});

it.each(['quarry', 'ice', 'water', 'driver'] as Source[])(
  'transfers only actual rig stock at %s without duplicate sales',
  (at) => {
    const site = claimFor(at)!,
      mining: Mining = {};
    const f: Freight = { ...emptyFreight(), at };
    const load: Order = { kind: 'load', pods: 2, own: true };
    expect(orderFreight(f, load, mining, 0)).toBe(f);
    operate(mining, site, 0, 'start');
    const t = (3600 * 123.5) / site.rate;
    expect(availablePods(mining, at, t)).toBe(2);
    const running = orderFreight(f, load, mining, t);
    const lifting = advanceFreight(running, 2, mining, t);
    expect(lifting.cargo).toBeNull();
    expect(survey(mining, site, t).stored).toBeCloseTo(123.5);
    const loaded = advanceFreight(lifting, 6, mining, t);
    expect(loaded.cargo?.own).toBe(true);
    expect(survey(mining, site, t)).toMatchObject({ stored: 23.5, active: true, credits: 0 });
    operate(mining, site, t, 'sell');
    expect(survey(mining, site, t)).toMatchObject({ stored: 0.5, credits: 23 * site.bid });
    expect(parse(miningSchema, mining)).toEqual(mining);
    const port = complete(loaded, { kind: 'fly', to: 'ares' });
    const sold = complete(port, { kind: 'sell', pods: 2 });
    expect(sold.earned).toBe(quote(loaded.cargo!, 'ares').gross);
  },
);

it('holds a sale on pause and settles only once even with extra frame time', () => {
  const f: Freight = { ...emptyFreight(), at: 'gateway', cargo: { source: 'quarry', own: false, pods: 1 } };
  const selling = orderFreight(f, { kind: 'sell', pods: 1 }, {}, 0);
  const pause = { ...selling, job: { ...selling.job!, paused: true } };
  expect(advanceFreight(pause, 100, {}, 0)).toBe(pause);
  const sold = advanceFreight(selling, 100, {}, 0);
  expect(sold.earned).toBe(300);
  expect(advanceFreight(sold, 100, {}, 0)).toBe(sold);
});

it('rejects saved jobs with impossible origins, already settled times or impossible loads', () => {
  const f = emptyFreight();
  for (const order of [
    { kind: 'fly', to: 'aurora' },
    { kind: 'sell', pods: 1 },
    { kind: 'load', own: true, pods: 1 },
  ]) {
    expect(() => parse(freightSchema, { ...f, job: { order, time: 0, paused: false } })).toThrow();
  }
  expect(() =>
    parse(freightSchema, { ...f, job: { order: { kind: 'fly', to: 'ice' }, time: 25, paused: true } }),
  ).toThrow();
  expect(() => parse(freightSchema, { ...f, cargo: { source: 'driver', own: false, pods: 5 } })).toThrow();
  expect(() => parse(miningSchema, { vesta: { sold: 25, shipped: 100, extracted: 100, started: null } })).toThrow();
});
