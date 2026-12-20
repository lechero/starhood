import { it, expect } from 'vitest';
import { parse } from 'valibot';
import { away, capacity, claimFor, emptyFreight, holdCapacity, isTransfer, type TradeRoute } from './ship-freight';
import {
  advanceMission,
  dispatch,
  emptyFleet,
  fleetSchema,
  freeSlots,
  inventory,
  petrels,
  replaceShuttle,
  startRoute,
  type Fleet,
  type Petrel,
} from './ship-dispatch';
import { routeEstimate } from './ship-economy';
import { survey, type Mining } from './ship-mining';

const ice = { source: 'ice', own: false } as const;
const cargo = { ...ice, pods: capacity };
const route: TradeRoute = { ...cargo, mode: 'collect', port: 'ares', runs: 1 };
const finish = (fleet: Fleet, id: Petrel) => parse(fleetSchema, advanceMission(fleet, id, 100, {}, 0));

it('loads two holds at once, restores in the middle and delivers the cargo with the other Petrel', () => {
  let fleet = startRoute(emptyFleet(), 0, route, {}, 0);
  fleet = startRoute(fleet, 1, { ...route, source: 'driver' }, {}, 0);
  expect(freeSlots(fleet)).toBe(holdCapacity - 8);
  for (let i = 0; i < 3; i++) for (const id of petrels) fleet = finish(fleet, id);
  const slots = fleet.shuttles.flatMap((f) => (isTransfer(f.job?.order) ? f.job.order.slots : []));
  expect(new Set(slots).size).toBe(8);
  fleet = advanceMission(fleet, 1, 7, {}, 0);
  expect(fleet.hold.filter(Boolean)).toHaveLength(0);
  fleet = parse(fleetSchema, JSON.parse(JSON.stringify(fleet)));
  expect(fleet.shuttles[1].job?.time).toBe(7);
  for (const id of petrels) fleet = finish(fleet, id);
  expect(inventory(fleet)).toMatchObject([
    { ...cargo, available: 4 },
    { source: 'driver', available: 4 },
  ]);
  fleet = startRoute(fleet, 1, { ...route, mode: 'deliver' }, {}, 0);
  expect(inventory(fleet)[0].available).toBe(0);
  expect(dispatch(fleet, 0, { ...cargo, kind: 'withdraw' }, {}, 0)).toBe(fleet);
  for (let i = 0; i < 4; i++) fleet = finish(fleet, 1);
  expect(fleet.shuttles.some(away)).toBe(false);
  expect(fleet.shuttles[1].earned).toBe(1800);
  expect(inventory(fleet)).toEqual([{ source: 'driver', own: false, pods: 4, available: 4 }]);
});

it('executes a bounded trade route while its sister waits for landing clearance', () => {
  let fleet = startRoute(emptyFleet(), 0, { ...route, mode: 'trade', runs: 3 }, {}, 0);
  fleet = startRoute(fleet, 1, route, {}, 0);
  fleet.shuttles[1].job!.manual = true;
  fleet = finish(fleet, 1);
  expect(fleet.shuttles[1].job?.paused).toBe(true);
  const held = fleet.shuttles[1];
  for (let i = 0; i < 16; i++) for (const id of petrels) fleet = finish(fleet, id);
  expect(fleet.shuttles[0]).toMatchObject({
    at: 'aurora',
    job: null,
    cargo: null,
    earned: routeEstimate(emptyFleet(), cargo, 'ares', 3),
  });
  expect(fleet.shuttles[1]).toEqual(held);
  expect(startRoute(fleet, 0, { ...route, runs: 0 }, {}, 0)).toBe(fleet);
});

it('reserves the last sockets on dispatch and releases them on recall', () => {
  let fleet = emptyFleet();
  fleet.hold.fill(ice, 0, holdCapacity - 4);
  fleet = startRoute(fleet, 0, route, {}, 0);
  expect(startRoute(fleet, 1, route, {}, 0)).toBe(fleet);
  fleet = finish(fleet, 0);
  const recalled = replaceShuttle(fleet, 0, { ...fleet.shuttles[0], route: undefined, recall: true });
  fleet = finish(finish(recalled, 0), 0);
  expect(fleet.shuttles[0]).toMatchObject({ at: 'aurora', job: null, cargo });
  expect(freeSlots(fleet)).toBe(4);
  fleet = dispatch(fleet, 0, { kind: 'stow', ...cargo }, {}, 0);
  expect(startRoute(fleet, 1, route, {}, 0)).toBe(fleet);
  expect(freeSlots(finish(fleet, 0))).toBe(0);
});

it('keeps mined stock separate from consigned goods even on a partial transfer', () => {
  const mine = claimFor('ice')!;
  const mining: Mining = { [mine.id]: { extracted: 180.6, sold: 0, started: null } };
  let fleet = emptyFleet();
  for (const f of fleet.shuttles) f.at = 'ice';
  fleet = dispatch(fleet, 0, { kind: 'load', own: true, pods: 2 }, mining, 0);
  expect(dispatch(fleet, 1, { kind: 'load', own: true, pods: 2 }, mining, 0)).toBe(fleet);
  fleet = dispatch(fleet, 1, { kind: 'load', own: true, pods: 1 }, mining, 0);
  for (const id of petrels) fleet = advanceMission(fleet, id, 10, mining, 0);
  expect(survey(mining, mine, 0).stored).toBeCloseTo(30.6);
  fleet = finish(dispatch(fleet, 0, { kind: 'fly', to: 'aurora' }, mining, 0), 0);
  const own = { ...ice, own: true, pods: 1 };
  fleet = finish(dispatch(fleet, 0, { kind: 'stow', ...own }, mining, 0), 0);
  fleet.hold[5] = ice;
  expect(fleet.shuttles[0].cargo).toEqual(own);
  expect(dispatch(fleet, 0, { kind: 'withdraw', ...ice, pods: 1 }, mining, 0)).toBe(fleet);
  fleet = finish(dispatch(fleet, 0, { kind: 'withdraw', ...own }, mining, 0), 0);
  expect(inventory(fleet)).toEqual([{ ...ice, pods: 1, available: 1 }]);
  expect(fleet.shuttles[0].cargo).toEqual({ ...own, pods: 2 });
});

it('rejects duplicate, out-of-bounds, mismatched and overbooked slots on reload', () => {
  const fleet = emptyFleet();
  fleet.hold[0] = ice;
  const single = dispatch(fleet, 0, { kind: 'withdraw', ...ice, pods: 1 }, {}, 0);
  expect(() => parse(fleetSchema, { ...single, shuttles: [single.shuttles[0], single.shuttles[0]] })).toThrow();
  const order = single.shuttles[0].job!.order;
  if (!isTransfer(order)) throw Error('Expected transfer');
  order.source = 'driver';
  expect(() => parse(fleetSchema, single)).toThrow();
  order.source = 'ice';
  order.slots = [holdCapacity];
  expect(() => parse(fleetSchema, single)).toThrow();
  order.pods = 2;
  order.slots = [0, 0];
  expect(() => parse(fleetSchema, single)).toThrow();
  expect(() => parse(fleetSchema, { ...single, shuttles: [emptyFreight(), emptyFreight()], hold: [] })).toThrow();
});
