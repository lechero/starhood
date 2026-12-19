// Phase 7: the fleet's ships fly safe work on their own: consignments along
// their trade routes, and harbour charters while they sit idle.
import { describe, expect, it } from 'vitest';

import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Career, newCareer } from './career';
import {
  type FleetShip,
  HIRE_RATE,
  MAX_JOBS,
  cannotSend,
  cannotTake,
  captainJobs,
  emptyBook,
  etaAlong,
  fleetBoard,
} from './contracts';
import { ContractDesk, fleetShips } from './desk';
import { type Hull, hullPrice } from './fleet';
import type { PortId } from './ports';
import type { TradeSave } from './trading';

const START = Date.parse('2026-12-10T00:00:00Z');
const fresh = () => newCareer(START, 'fleet-work-test');
const JD = fresh().clock.jd;
const EPOCH = JD - 30;

type Trip = { from: PortId; to: PortId; left: number; arrival: number } | null;
type Route = { stops: PortId[]; index: number; paused?: boolean } | null;

/** The captain docked at Highport, and one more ship of the fleet where and as we say. */
function withShip(jd: number, hull: Hull, at: PortId | null, trip: Trip, route: Route): Career {
  const c = fresh();
  const service = route
    ? {
        stops: route.stops.map((port) => ({ port, load: 'auto' })),
        limit: 40,
        reserve: 0,
        drive: 1,
        index: route.index,
        paused: !!route.paused,
        next: (jd - EPOCH) * DAY,
        reason: '',
      }
    : null;
  return {
    ...c,
    clock: { ...c.clock, jd },
    ships: [
      { ...c.ships[0], dockedAt: 'highport' },
      { ...c.ships[0], id: 'ship-2', name: 'Ironbark', class: hull, dockedAt: at },
    ],
    trade: {
      epoch: EPOCH,
      fleet: [
        { trip: null, service: null },
        {
          trip: trip ? { ...trip, drive: 1, at: (trip.left - EPOCH) * DAY, arrival: (trip.arrival - EPOCH) * DAY } : null,
          service,
        },
      ],
    } as unknown as TradeSave,
  };
}

describe("the fleet's board", () => {
  it('posts a consignment for every other port with a berth, and one harbour charter', () => {
    const offers = fleetBoard('highport', JD);
    const consign = offers.filter((o) => o.kind === 'consign');
    expect(consign.map((o) => o.to)).not.toContain('highport');
    expect(consign.map((o) => o.to)).not.toContain('pallas-freehold');
    expect(new Set(consign.map((o) => o.to)).size).toBe(consign.length);
    expect(consign.length).toBeGreaterThanOrEqual(6);
    const hire = offers.filter((o) => o.kind === 'hire');
    expect(hire).toHaveLength(1);
    expect(hire[0].pay).toBe(Math.round((hire[0].days * hullPrice(hire[0].leadHull as never) * HIRE_RATE) / 50) * 50);
    expect(fleetBoard('highport', JD)).toEqual(offers);
    expect(fleetBoard('pallas-freehold', JD)).toEqual([]);
    expect(fleetBoard('psyche-deep', JD)).toEqual([]);
  });

  it('is not for the captain', () => {
    const offer = fleetBoard('highport', JD)[0];
    expect(cannotTake(offer, emptyBook(), fresh().standing, 'highport', JD)).toMatch(/ships of your fleet/);
  });
});

describe('a ship on its route', () => {
  const ship = (route: Route, at: PortId | null = 'highport'): FleetShip =>
    fleetShips(withShip(JD, 'Hauler', at, null, route))[0];

  it('reaches the stops along its route in order, and never a port off it', () => {
    const s = ship({ stops: ['highport', 'phobos-yard', 'shackleton'], index: 0 });
    const phobos = etaAlong(s, 'phobos-yard', JD)!;
    const moon = etaAlong(s, 'shackleton', JD)!;
    expect(phobos).toBeGreaterThan(JD);
    expect(moon).toBeGreaterThan(phobos);
    expect(etaAlong(s, 'occator', JD)).toBeNull();
    expect(etaAlong(ship({ stops: ['highport', 'phobos-yard'], index: 0, paused: true }), 'phobos-yard', JD)).toBeNull();
  });

  it('takes only consignments its route delivers in time', () => {
    const s = ship({ stops: ['highport', 'shackleton'], index: 0 });
    const board = fleetBoard('highport', JD);
    const moon = board.find((o) => o.kind === 'consign' && o.to === 'shackleton')!;
    const mars = board.find((o) => o.kind === 'consign' && o.to === 'phobos-yard')!;
    const standing = fresh().standing;
    expect(cannotSend(moon, emptyBook(), standing, s, JD)).toBe('');
    expect(cannotSend(mars, emptyBook(), standing, s, JD)).toMatch(/does not call at Phobos/);
    expect(cannotSend(moon, emptyBook(), standing, ship(null), JD)).toMatch(/no route running/);
    expect(cannotSend(moon, emptyBook(), standing, ship({ stops: ['highport', 'shackleton'], index: 0 }, 'shackleton'), JD)).toMatch(
      /not at Highport/,
    );
  });
});

describe('fleet work on the books', () => {
  it('pays a consignment when the ship brings it in, and leaves the captain’s jobs alone', () => {
    const route: Route = { stops: ['highport', 'shackleton'], index: 0 };
    const career = withShip(JD, 'Hauler', 'highport', null, route);
    const offer = fleetBoard('highport', JD).find((o) => o.kind === 'consign' && o.to === 'shackleton')!;
    const desk = new ContractDesk(career);
    desk.settle(career);
    const signed = desk.command(career, { kind: 'contract', action: 'accept', id: offer.id, ship: 'ship-2' });
    expect(signed.message).toMatch(/^Ironbark signed/);
    expect(signed.career.contracts!.jobs[0]).toMatchObject({ ship: 'ship-2', started: null });
    expect(captainJobs(signed.career.contracts)).toHaveLength(0);
    const captainOffer = desk.board('highport', JD).find((o) => o.kind === 'courier')!;
    expect(cannotTake(captainOffer, signed.career.contracts!, career.standing, 'highport', JD)).not.toMatch(
      new RegExp(`${MAX_JOBS} jobs`),
    );

    const flying = { ...signed.career, ...withShip(JD + 0.5, 'Hauler', null, { from: 'highport', to: 'shackleton', left: JD + 0.2, arrival: JD + 3 }, route), contracts: signed.career.contracts, credits: signed.career.credits, log: signed.career.log };
    const away = desk.settle(flying).career;
    expect(away.contracts!.jobs).toHaveLength(1);
    const there = { ...away, ...withShip(JD + 3.2, 'Hauler', 'shackleton', null, { stops: ['highport', 'shackleton'], index: 1 }), contracts: away.contracts, credits: away.credits, log: away.log };
    const done = desk.settle(there).career;
    expect(done.contracts!.jobs).toHaveLength(0);
    expect(done.contracts!.results.at(-1)).toMatchObject({ outcome: 'completed', kind: 'consign' });
    expect(done.credits).toBe(career.credits + offer.pay);
    expect(done.log.at(-1)!.text).toMatch(/Ironbark delivered a consignment to Shackleton/);
  });

  it('pays a harbour charter at its end, and breaks it if the ship leaves', () => {
    const hire = fleetBoard('highport', JD).find((o) => o.kind === 'hire')!;
    const hull = hire.leadHull as Hull;
    const career = withShip(JD, hull, 'highport', null, null);
    const desk = new ContractDesk(career);
    const signed = desk.command(career, { kind: 'contract', action: 'accept', id: hire.id, ship: 'ship-2' });
    expect(signed.message).toMatch(/^Ironbark signed/);
    expect(signed.career.contracts!.jobs[0].started).toBe(JD);

    const later = (jd: number, at: PortId | null, trip: Trip) => ({
      ...signed.career,
      ...withShip(jd, hull, at, trip, null),
      contracts: signed.career.contracts,
      credits: signed.career.credits,
      log: signed.career.log,
      standing: signed.career.standing,
    });
    const paid = new ContractDesk(career).settle(later(JD + hire.days + 0.1, 'highport', null)).career;
    expect(paid.contracts!.results.at(-1)).toMatchObject({ outcome: 'completed', kind: 'hire' });
    expect(paid.credits).toBe(career.credits + hire.pay);

    const gone = new ContractDesk(career).settle(
      later(JD + 2, null, { from: 'highport', to: 'shackleton', left: JD + 1.5, arrival: JD + 5 }),
    ).career;
    expect(gone.contracts!.results.at(-1)).toMatchObject({ outcome: 'abandoned', kind: 'hire' });
    expect(gone.standing[hire.client]).toBeLessThan(career.standing[hire.client]);
  });

  it('will not hire out a ship of the wrong hull, or one running a route', () => {
    const hire = fleetBoard('highport', JD).find((o) => o.kind === 'hire')!;
    const other: Hull = hire.leadHull === 'Hauler' ? 'Tanker' : 'Hauler';
    const standing = fresh().standing;
    const wrong = fleetShips(withShip(JD, other, 'highport', null, null))[0];
    expect(cannotSend(hire, emptyBook(), standing, wrong, JD)).toMatch(/wants a/);
    const busy = fleetShips(withShip(JD, hire.leadHull as Hull, 'highport', null, { stops: ['highport', 'shackleton'], index: 0 }))[0];
    expect(cannotSend(hire, emptyBook(), standing, busy, JD)).toMatch(/Pause it first/);
  });
});
