import { expect, it } from 'vitest';
import { parse } from 'valibot';
import { facilitiesFor } from '../../engine/facilities';
import { livingSol } from '../world/system';
import { beltSite, shipSite } from './ship-belt';
import { advanceMission, emptyFleet, startRoute, type Petrel } from './ship-dispatch';
import { account, offerFor, signContract } from './ship-economy';
import {
  acceptJob,
  assignment,
  emptyJobs,
  jobKinds,
  jobRoute,
  jobsSchema,
  posting,
  recordWork,
  settleJob,
} from './ship-jobs';

const yard = { id: 'earth', slot: null };
const jobs = emptyJobs();

it('gives each station independent postings and routes Aurora to a different world', () => {
  for (const body of livingSol.bodies.filter(shipSite)) {
    const boards = new Set<string>();
    for (const port of facilitiesFor(body.id)) {
      let host = body.id;
      const offers = jobKinds.map((kind) => posting(jobs, port, kind));
      boards.add(JSON.stringify(offers.map(({ steps, reward }) => [steps, reward])));
      for (const offer of offers) {
        expect(offer.reward).toBeGreaterThan(0);
        if (offer.kind === 'charter') {
          const markets = offer.steps.flatMap((step) => (step.kind === 'trade' ? [step.port] : []));
          expect(new Set(markets).size).toBe(2);
        }
        host = body.id;
        for (const step of offer.steps) {
          if (step.kind === 'dock') {
            expect(host).not.toBe(step.world);
            host = step.world;
          }
          expect(step.world).toBe(host);
          if (step.kind === 'mine') expect(beltSite(host)).toBeDefined();
        }
      }
    }
    expect(boards.size).toBe(facilitiesFor(body.id).length);
  }
});

it('rejects remote, concurrent and stale jobs, pays once and rotates just one posting', () => {
  const offer = posting(jobs, yard, 'courier');
  expect(acceptJob(jobs, offer, 'moon')).toBe(jobs);
  expect(acceptJob(jobs, offer)).toBe(jobs);
  const started = acceptJob(jobs, offer, 'earth');
  expect(acceptJob(started, posting(jobs, yard, 'supply'), 'earth')).toBe(started);
  const fleet = emptyFleet();
  expect(settleJob(started, fleet)).toBeUndefined();
  expect(recordWork(started, { kind: 'dock', world: 'venus', fleet })).toBe(started);
  const done = recordWork(started, { kind: 'dock', world: 'moon', fleet });
  expect(assignment(done)?.next).toBeUndefined();
  const { jobs: paid, fleet: rewarded } = settleJob(done, fleet)!;
  expect(account(rewarded, {}).balance).toBe(offer.reward);
  expect(settleJob(paid, rewarded)).toBeUndefined();
  expect(acceptJob(paid, offer, 'earth')).toBe(paid);
  expect(posting(paid, yard, 'courier').revision).toBe(1);
  expect(posting(paid, yard, 'supply').revision).toBe(0);
  expect(posting(paid, { id: 'earth', slot: 0 }, 'courier').revision).toBe(0);
});

it('counts only matching completed sales across two Petrels, even with repeated ticks and old receipts', () => {
  let ledger = acceptJob(jobs, posting(jobs, yard, 'supply'), 'earth');
  let fleet = emptyFleet();
  const step = assignment(ledger)!.next!;
  if (step.kind !== 'trade') throw new Error('Expected trade');
  const route = jobRoute(step, 0, fleet)!;
  const advance = (id: Petrel, seconds = 100) => {
    const before = fleet.shuttles[id];
    fleet = advanceMission(fleet, id, seconds, {}, 0);
    ledger = recordWork(ledger, { kind: 'shuttle', world: 'earth', before, after: fleet.shuttles[id], fleet });
  };
  fleet = startRoute(fleet, 0, { ...route, port: 'ares' }, {}, 0);
  for (let i = 0; i < 5; i++) advance(0);
  expect(assignment(ledger)?.amount).toBe(0);
  for (const id of [0, 1] as const) {
    fleet = startRoute(fleet, id, { ...route, pods: 1 }, {}, 0);
    for (let i = 0; i < 3; i++) advance(id);
    advance(id, 1);
  }
  expect(assignment(ledger)?.amount).toBe(0);
  advance(0);
  advance(0);
  expect(assignment(ledger)?.amount).toBe(1);
  advance(1);
  expect(assignment(ledger)?.next).toBeUndefined();
  const baseline = account(fleet, {}).balance;
  expect(account(settleJob(ledger, fleet)!.fleet, {}).balance).toBe(baseline + 500);
});

it('keeps terminal contract progress and mission payouts distinct on the same shipment', () => {
  const fresh = emptyFleet();
  const terms = offerFor(fresh, 'gateway');
  let fleet = signContract(fresh, terms, true);
  // Gateway opens with an order for water ice from Occator.
  const mission = posting(jobs, { id: 'ceres', slot: 0 }, 'supply');
  let ledger = acceptJob(jobs, mission, 'ceres');
  const step = assignment(ledger)!.next!;
  if (step.kind !== 'trade') throw new Error('Expected trade');
  const route = jobRoute(step, 0, fleet)!;
  expect(route.source).toBe(terms.source);
  fleet = startRoute(fleet, 0, route, {}, 0);
  for (let i = 0; i < 5; i++) {
    const before = fleet.shuttles[0];
    fleet = advanceMission(fleet, 0, 100, {}, 0);
    ledger = recordWork(ledger, { kind: 'shuttle', world: 'ceres', before, after: fleet.shuttles[0], fleet });
  }
  const result = settleJob(ledger, fleet)!;
  expect(result.fleet.exchange.contracts).toEqual([{ ...terms, delivered: route.pods }]);
  expect(result.fleet.exchange.completed).toBe(0);
  expect(result.fleet.exchange.history.map((row) => row.kind)).toEqual(['Bonus', 'Sale']);
  expect(result.fleet.exchange.rewards).toBe(mission.reward);
  expect(account(result.fleet, {}).balance).toBe(fleet.shuttles[0].earned + mission.reward);
});

it('requires a real collection, inter-orbit cargo and a final sale for the lunar supply chain', () => {
  let ledger = acceptJob(jobs, posting(jobs, yard, 'circuit'), 'earth');
  let fleet = emptyFleet();
  const arrive = (world: string) => recordWork(ledger, { kind: 'dock', world, fleet });
  ledger = arrive('moon');
  for (const [world, mode] of [
    ['moon', 'collect'],
    ['earth', 'deliver'],
  ] as const) {
    const step = assignment(ledger)!.next!;
    if (step.kind !== mode) throw new Error('Expected ' + mode);
    const route = jobRoute(step, 0, fleet)!;
    expect(route.mode).toBe(mode);
    fleet = startRoute(fleet, 1, route, {}, 0);
    for (let i = 0; i < 4; i++) {
      const before = fleet.shuttles[1];
      fleet = advanceMission(fleet, 1, 100, {}, 0);
      ledger = parse(
        jobsSchema,
        recordWork(ledger, { kind: 'shuttle', world, before, after: fleet.shuttles[1], fleet }),
      );
    }
    if (mode === 'collect') {
      expect(fleet.hold.filter(Boolean)).toHaveLength(2);
      const short = recordWork(ledger, { kind: 'dock', world: 'earth', fleet: emptyFleet() });
      expect(assignment(short)?.next?.kind).toBe('collect');
      ledger = arrive('earth');
    }
  }
  expect(fleet.hold.filter(Boolean)).toHaveLength(0);
  expect(settleJob(ledger, fleet)!.fleet.exchange.rewards).toBe(5300);
});

it('counts only ore sold at the requested rig and rejects invalid saved progress', () => {
  const mining = acceptJob(jobs, posting(jobs, yard, 'mining'), 'earth');
  const started = recordWork(mining, { kind: 'dock', world: 'ceres', fleet: emptyFleet() });
  expect(recordWork(started, { kind: 'mine', world: 'vesta', kg: 250 })).toBe(started);
  const partial = recordWork(started, { kind: 'mine', world: 'ceres', kg: 75 });
  expect(assignment(partial)?.amount).toBe(75);
  const done = recordWork(partial, { kind: 'mine', world: 'ceres', kg: 25 });
  expect(settleJob(done, emptyFleet())!.fleet.exchange.rewards).toBe(4400);
  for (const change of [{ step: 3 }, { amount: 100 }, { amount: -1 }, { issuer: { id: 'pluto', slot: 8 } }]) {
    expect(() => parse(jobsSchema, { ...started, active: { ...started.active, ...change } })).toThrow();
  }
});
