import { MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { drillsFor, type DrillId } from '../../lib/fitting/drills';
import { blackShipShip, builtHulls } from '../black-ship/hulls';
import { libraryShip } from '../library';
import { drill } from './black-ship-drills';
import { salvo } from './salvo';
import { refitShip } from './voyage';

type Name = Exclude<DrillId, 'all'>;
const navio = blackShipShip('tbs-noir-navio')!;
const run = (id: Name, { frame, standard } = navio) => drill(id, frame, standard);
/** The number in front of a word of what is said. */
const says = (said: string, words: RegExp) => Number(said.match(words)![1]);

describe('drills on the range', () => {
  it('offers only what a ship has the part for', () => {
    const ids = (ship: { standard: Parameters<typeof drillsFor>[0] }) => drillsFor(ship.standard).map((d) => d.id);
    expect(ids(navio)).toEqual(['all', 'beam', 'shared', 'course', 'sleeper']);
    expect(ids(blackShipShip('tbs-beak')!)).toEqual(['all', 'shared', 'course', 'sleeper']);
    expect(ids(refitShip('vigil')!)).toEqual(['all']);
  });

  it('runs every drill of every ship, in a few seconds and the same each time', () => {
    for (const hull of builtHulls) {
      const ship = blackShipShip(hull)!;
      for (const { id } of drillsFor(ship.standard)) {
        if (id === 'all') continue;
        const { plan, said } = run(id, ship);
        expect(plan.shots.length, `${hull} ${id}`).toBeGreaterThan(0);
        expect(plan.seconds, `${hull} ${id}`).toBeGreaterThan(1);
        expect(plan.seconds, `${hull} ${id}`).toBeLessThan(20);
        const figures = [...plan.shots.flatMap((s) => [...s.from, ...s.by, ...s.to, s.start, s.flight]), ...plan.lights.flatMap((l) => [...l.at, l.start, l.fall])]; // prettier-ignore
        expect(figures.every(Number.isFinite), `${hull} ${id}`).toBe(true);
        expect(said, `${hull} ${id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(run(id, ship).said).toBe(said);
      }
    }
  });

  it('lets the cruiser that saw the beam rise, and ends the one that did not', () => {
    const { plan, said } = run('beam');
    const [near, far] = plan.prey!;
    expect(near.to[2]).toBeGreaterThan(near.from[2]);
    expect(near.gone).toBeUndefined();
    expect(far.to).toEqual(far.from);
    expect(far.gone).toBeLessThan(plan.seconds);
    expect(plan.shots.every((s) => s.to === far.from)).toBe(true);
    expect(said).toMatch(/she is gone/);
    // Her true size beside the one who fires.
    const cruiser = libraryShip('tbs-drazzan-cruiser')!.frame.length;
    expect(near.scale).toBeCloseTo(cruiser / navio.frame.length);
  });

  it('shows as many hits as it says', () => {
    const { plan, said } = run('shared');
    expect(plan.drones.filter((d) => d.hit < Infinity)).toHaveLength(says(said, /(\d+) (?:is|are) shot down/));
    for (const id of ['course', 'sleeper'] as const) {
      const { plan, said } = run(id);
      expect(plan.lights.filter((l) => l.size === 40)).toHaveLength(says(said, /(\d+) of \d+ comes? through/));
    }
  });

  it('puts more Hawks through from sleep than from afar', () => {
    const { said } = run('sleeper');
    expect(says(said, /(\d+) of \d+ comes? through/)).toBeGreaterThan(says(said, /would have been (\d+)/));
  });

  it('draws nothing for a target whose shape did not load', () => {
    const skin = new MeshBasicMaterial(),
      { plan } = run('beam');
    const guns = salvo(navio.frame, navio.standard, skin, plan);
    expect(guns.update(1, 0.001)).toBe(true);
    expect(guns.update(plan.seconds + 1, 0.001)).toBe(false);
    guns.dispose();
    skin.dispose();
  });
});
