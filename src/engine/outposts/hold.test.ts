import { expect, it } from 'vitest';
import { dispatch, emptyFleet, petrels, advanceMission } from '../../lib/flight/ship-dispatch';
import { durationOf } from '../../lib/flight/ship-freight';
import { deckLoad, readyToDepart, securedFlights } from '../aurora/sortie';
import { cargoBay, liftPose } from './hold';
import { berth, gearHeight } from './route';
import { sites } from './catalog';
import { disposeModel } from './parts';

it('gives both Petrels separate aprons at every stop and accounts for either one being away', () => {
  for (const site of sites) expect(Math.abs(berth(site.id, 0).y - berth(site.id, 1).y)).toBeGreaterThan(70);
  // Aboard they share the one apron, 74 m wide, in front of the two side locks.
  expect(Math.abs(berth('aurora', 0).y - berth('aurora', 1).y)).toBeGreaterThan(40);
  const alone = { ...securedFlights, secondAway: true };
  expect(deckLoad(alone)).toMatchObject({ leadPetrel: true, petrels: 1 });
  expect(readyToDepart(alone)).toBe(false);
  expect(deckLoad({ ...alone, petrelAway: true }).petrels).toBe(0);
});

it('carries each pod between its berth and a real socket with a continuous lifter path', () => {
  let fleet = emptyFleet();
  const lot = { source: 'ice' as const, own: false, pods: 4 };
  const bay = cargoBay();
  for (const id of petrels) {
    fleet.shuttles[id].cargo = lot;
    fleet = dispatch(fleet, id, { kind: 'stow', ...lot }, {}, 0);
  }
  for (const id of petrels) {
    const f = fleet.shuttles[id];
    const sample = (time: number) => liftPose({ ...f, job: { ...f.job!, time } }, id)!;
    const end = durationOf(f.job!.order);
    const from = sample(0),
      to = sample(end);
    expect(from.paths.every((p) => p.pos[2] > gearHeight)).toBe(true);
    for (let j = 0; j < end * 20; j++) {
      const a = sample(j / 20),
        b = sample((j + 1) / 20);
      expect(Math.hypot(...a.hook.map((v, i) => v - b.hook[i]))).toBeLessThan(14);
      expect(a.paths.filter((p) => p.t > 0 && p.t < 3.2).length).toBeLessThanOrEqual(1);
    }
    fleet = advanceMission(fleet, id, end, {}, 0);
    fleet = dispatch(fleet, id, { kind: 'withdraw', ...lot }, {}, 0);
    const pickup = liftPose(fleet.shuttles[id], id)!;
    expect(pickup.paths.map((p) => p.pos)).toEqual(to.paths.map((p) => p.pos));
    for (const shot of [0, 1, 2])
      expect(bay.update(fleet, id, shot).target.toArray().every(Number.isFinite)).toBe(true);
  }
  disposeModel(bay.root);
});
