import { it, expect } from 'vitest';
import {
  advanceFreight,
  emptyFreight,
  orderFreight,
  legSeconds,
  awaitingClearance,
  clearanceTime,
  type Freight,
} from '../../lib/flight/ship-freight';
import { deckLoad, readyToDepart, securedFlights } from '../aurora/sortie';
import { sites } from './catalog';
import { podPosition, routePose, gearHeight } from './route';

it.each(sites)('clears the departure deck and brings the gear down at $name', (site) => {
  const f = orderFreight(emptyFreight(), { kind: 'fly', to: site.id }, {}, 0);
  const pose = (time: number) => routePose({ ...f, job: { ...f.job!, time } });
  expect(pose(0)).toMatchObject({ at: 'aurora', altitude: 0, gear: 1, x: 0, thrust: 0 });
  for (let i = 0; i < legSeconds * 10; i++) {
    const p = pose(i / 10);
    if (Math.abs(p.x) > 20 && p.altitude < 25) throw Error('Insufficient clearance');
    if (p.altitude < 2) expect(p.gear).toBe(1);
    if (p.cruise) expect(p.gear).toBe(0);
  }
  expect(pose(legSeconds)).toMatchObject({ at: site.id, gear: 1, altitude: 0, thrust: 0 });
});

it('holds for clearance even at high playback speed, then touches down exactly once', () => {
  const f = orderFreight(emptyFreight(), { kind: 'fly', to: 'quarry' }, {}, 0);
  f.job!.manual = true;
  const hold = advanceFreight(f, 40, {}, 0);
  expect(awaitingClearance(hold)).toBe(true);
  expect(hold.job!.time).toBe(clearanceTime);
  expect(routePose(hold).altitude).toBeGreaterThan(30);
  expect(advanceFreight(hold, 10, {}, 0)).toBe(hold);
  const landed = advanceFreight({ ...hold, job: { ...hold.job!, paused: false } }, 10, {}, 0);
  expect(landed.at).toBe('quarry');
  expect(landed.job).toBeNull();
});

it('moves one pod at a time above the fuselage in both directions', () => {
  const f: Freight = { ...emptyFreight(), at: 'quarry' };
  const load = orderFreight(f, { kind: 'load', own: false, pods: 4 }, {}, 0);
  const sell = orderFreight(
    { ...f, at: 'gateway', cargo: { source: 'quarry', own: false, pods: 4 } },
    { kind: 'sell', pods: 4 },
    {},
    0,
  );
  for (let i = 0; i < 130; i++) {
    const positions = (order: Freight, t: number) =>
      [0, 1, 2, 3].map((n) => podPosition({ ...order, job: { ...order.job!, time: t } }, n));
    const a = positions(load, i / 10),
      b = positions(sell, 13 - i / 10);
    expect(a.filter((p) => p.active).length).toBeLessThanOrEqual(1);
    for (let j = 0; j < a.length; j++) {
      expect(a[j].z).toBeCloseTo(b[j].z);
      expect(a[j].y).toBeCloseTo(b[j].y);
      if (a[j].y > 0 && a[j].y < 37) expect(a[j].z).toBeGreaterThan(gearHeight + 10);
    }
  }
});

it('reserves only the lead Petrel and blocks main drive departure', () => {
  const away = { ...securedFlights, petrelAway: true };
  expect(deckLoad(away)).toMatchObject({ petrels: 1, leadPetrel: false });
  expect(readyToDepart(away)).toBe(false);
  expect(readyToDepart({ ...securedFlights, pods: 3 })).toBe(true);
});
