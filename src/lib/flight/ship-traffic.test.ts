import { expect, it } from 'vitest';
import { parse } from 'valibot';
import { designFor, facilitiesFor, facilityKey } from '../../engine/facilities';
import { livingSol } from '../world/system';
import { shipSite } from './ship-belt';
import { advanceMission, emptyFleet, fleetSchema, startRoute, type Fleet } from './ship-dispatch';
import { account, marketAt, openExchange, rollMarkets } from './ship-economy';
import {
  acceptJob,
  assignment,
  distressCall,
  emptyJobs,
  jobRoute,
  jobsSchema,
  posting,
  recordWork,
  settleJob,
  type Jobs,
} from './ship-jobs';
import { hubs, manifest, shiftMs, shiftsPerCall, trafficClock } from './ship-traffic';

const start = 1000;
const opening = rollMarkets(openExchange(), start);
const later = rollMarkets(opening, start + shiftsPerCall * shiftMs);

it('gives each support port its own address outside the eight transfer slots', () => {
  const keys = livingSol.bodies.filter(shipSite).flatMap((b) => facilitiesFor(b.id).map(facilityKey));
  expect(keys.length).toBe(141);
  expect(new Set(keys).size).toBe(keys.length);
  for (const hub of hubs) {
    const sites = facilitiesFor(hub.world);
    const rescue = sites.find((p) => p.slot === hub.slot)!;
    const pier = sites.find((p) => p.slot === hub.slot + 1)!;
    expect(hub.slot).toBeGreaterThanOrEqual(8);
    expect([rescue.name, designFor(rescue), pier.name, designFor(pier)]).toEqual([
      hub.rescue,
      'rescue',
      hub.pier,
      'logistics',
    ]);
  }
});

it('lands each scheduled shipment once and catches up without accumulating obsolete cargo', () => {
  const arrived = rollMarkets(opening, start + shiftMs);
  expect(trafficClock(opening, start + shiftMs / 2)).toEqual({ progress: 0.5, seconds: 60, callSeconds: 300 });
  expect(rollMarkets(arrived, start + shiftMs)).toBe(arrived);
  const offline = rollMarkets(arrived, start + 30000 * shiftMs);
  expect(offline).toEqual(rollMarkets(opening, start + 30000 * shiftMs));
  for (const { port } of hubs) {
    const { source, kg } = manifest(port, 0);
    const quote = marketAt({ ...emptyFleet(), exchange: arrived }, source, port);
    expect(quote.landed).toBe(kg);
    expect(quote.supply).toBeGreaterThanOrEqual(kg);
    expect(marketAt({ ...emptyFleet(), exchange: later }, source, port).landed).toBe(0);
    const last = manifest(port, offline.shift - 1);
    expect(marketAt({ ...emptyFleet(), exchange: offline }, last.source, port).landed).toBe(last.kg);
  }
});

// Exercise real Petrel loading, sale and return, including a save after each leg.
function sell(jobs: Jobs, fleet: Fleet, pods?: number) {
  const a = assignment(jobs)!;
  const step = a.next!;
  if (step.kind !== 'trade') throw new Error('Expected trade leg');
  const route = jobRoute(step, a.amount, fleet)!;
  fleet = startRoute(fleet, 0, { ...route, pods: pods ?? route.pods }, {}, 0);
  for (let i = 0; i < 5; i++) {
    const before = fleet.shuttles[0];
    fleet = advanceMission(fleet, 0, 100, {}, 0);
    jobs = recordWork(jobs, { kind: 'shuttle', world: step.world, before, after: fleet.shuttles[0], fleet });
  }
  return { jobs: parse(jobsSchema, jobs), fleet: parse(fleetSchema, fleet) };
}

it('raises local demand during an SOS and clears only that terminal after one payout', () => {
  const fleet = { ...emptyFleet(), exchange: opening };
  const call = distressCall('earth', opening)!;
  const before = marketAt(fleet, 'ice', 'gateway');
  expect(before.emergency).toBe(100);
  const started = acceptJob(emptyJobs(), call, 'earth', opening);
  const done = sell(started, fleet);
  const paid = settleJob(done.jobs, done.fleet)!;
  const exchange = parse(fleetSchema, paid.fleet).exchange;
  const after = marketAt(paid.fleet, 'ice', 'gateway');
  expect(after.emergency).toBe(0);
  expect(before.demand - after.demand).toBe(100);
  expect(after.bid).toBeLessThan(before.bid);
  expect(distressCall('earth', exchange)).toBeUndefined();
  expect(distressCall('moon', exchange)).toBeDefined();
  expect(acceptJob(paid.jobs, call, 'earth', exchange)).toBe(paid.jobs);
  expect(account(paid.fleet, {}).balance).toBe(account(done.fleet, {}).balance + call.reward);
  expect(settleJob(paid.jobs, paid.fleet)).toBeUndefined();
  expect(distressCall('earth', rollMarkets(exchange, later.nextMs - 1))?.revision).toBe(1);
});

it('rejects expired or remote calls and retains an accepted rescue across partial sales and a new incident', () => {
  const idle = emptyJobs();
  const offer = distressCall('earth', opening)!;
  expect(acceptJob(idle, offer, 'earth', later)).toBe(idle);
  expect(acceptJob(idle, offer, 'moon', opening)).toBe(idle);
  const started = acceptJob(idle, offer, 'earth', opening);
  expect(() => parse(jobsSchema, { ...started, active: { ...started.active, cycle: undefined } })).toThrow();
  const first = sell(started, { ...emptyFleet(), exchange: opening }, 1);
  expect(assignment(first.jobs)).toMatchObject({ amount: 1, revision: 0 });
  const done = sell(first.jobs, { ...first.fleet, exchange: later });
  const paid = settleJob(done.jobs, done.fleet)!;
  expect(paid.fleet.exchange.rewards).toBe(offer.reward);
  expect(distressCall('earth', paid.fleet.exchange)).toEqual(distressCall('earth', later));
});

it('requires both sales and docking at the second market for a trade relay', () => {
  const jobs = emptyJobs();
  const relay = posting(jobs, { id: 'earth', slot: null }, 'charter');
  const first = sell(acceptJob(jobs, relay, 'earth'), emptyFleet());
  const arrive = (world: string) => recordWork(first.jobs, { kind: 'dock', world, fleet: first.fleet });
  expect(arrive('mars')).toBe(first.jobs);
  const docked = arrive('moon');
  expect(settleJob(docked, first.fleet)).toBeUndefined();
  expect(assignment(docked)?.next).toMatchObject({ kind: 'trade', port: 'selene' });
  const second = sell(docked, first.fleet);
  expect(settleJob(second.jobs, second.fleet)!.fleet.exchange.rewards).toBe(2800);
});
