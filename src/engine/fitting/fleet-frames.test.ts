import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { partById } from '../../lib/fitting/components';
import { faults, fits, totals } from '../../lib/fitting/hardpoints';
import { classes } from '../../lib/flight/registry';
import { capitals, craft } from '../capitals';
import { isArmed } from '../fleet-arsenal';
import { bodyOf } from './bodies';
import { frameFor, framed } from './fleet-frames';
import { drawn } from './mount';
import { refitShip, refitShips } from './voyage';

// Hulls that carry guns and have no frame yet. This list only gets shorter.
const gaps: string[] = [];
const ships = framed.map((id) => frameFor(id)!);

describe('mounts for every ship Starhood has', () => {
  it('leaves no armed hull without a frame', () => {
    const missing = [...capitals, ...craft].filter((s) => isArmed(s.hull) && !frameFor(s.hull)).map((s) => s.hull);
    expect([...new Set(missing)].sort()).toEqual(gaps);
    for (const hull of classes) expect(frameFor(hull)).toBeDefined();
  });

  it('sends every ship out with a loadout that obeys the rule', () => {
    for (const { hull, frame, standard } of ships) {
      expect(faults(frame, standard, partById), hull).toEqual([]);
      const sum = totals(frame, standard, partById);
      expect(sum.power / sum.supply, hull).toBeLessThanOrEqual(0.8);
      expect(new Set(frame.hardpoints.map((p) => p.id)).size, hull).toBe(frame.hardpoints.length);
    }
  });

  it('gives each ship her true length', () => {
    for (const { hull, frame } of ships) {
      const body = bodyOf(hull);
      if (body) expect(frame.length, hull).toBe(body.metres);
    }
  });

  it('keeps guns that came with a hull on that hull', () => {
    for (const { frame, standard } of ships)
      for (const point of frame.hardpoints)
        if (!point.builtIn && ['turret', 'fixed'].includes(point.mount)) expect(standard.fit[point.id]).toBeUndefined();
  });

  it('puts every free mount on the plating', () => {
    for (const { hull, frame } of ships) {
      const points = frame.hardpoints.filter(drawn);
      if (!points.length) continue;
      const target = new Mesh(bodyOf(hull)!.mesh, new MeshBasicMaterial({ side: DoubleSide }));
      const ray = new Raycaster();
      for (const point of points) {
        const up = new Vector3(...point.up);
        ray.set(new Vector3(...point.at).addScaledVector(up, 6), up.clone().negate());
        const hit = ray.intersectObject(target)[0];
        expect(hit, `${hull} ${point.id} hangs over nothing`).toBeDefined();
        expect(Math.abs(hit.distance - 6), `${hull} ${point.id}`).toBeLessThan(2.5);
      }
    }
  });

  it('takes the same chain gun on ships of different flags', () => {
    const gun = partById('chain-gun')!;
    for (const [id, mount] of [
      ['aurora', 'keel'],
      ['vigil', 'deck'],
      ['defender', 'foredeck-port'],
      ['Courier', 'ring'],
      ['jung-frigate', 'keel-port'],
    ]) {
      const { frame, standard } = frameFor(id)!;
      expect(fits(frame, standard, mount, gun, partById), id).toBe('');
    }
    const mega = partById('mac-mega')!;
    const { frame, standard } = frameFor('vigil')!;
    expect(fits(frame, standard, 'keel', mega, partById)).toBe('Too big: this is size XL and the mount takes up to M.');
  });

  it('lets a captain refit Aurora and the ships under her flag', () => {
    expect(refitShips).toEqual(['aurora', 'vigil', 'wayfarer', 'defender', 'intrepid', 'scout', 'ev-01', 'simurgh']);
    for (const id of refitShips) expect(refitShip(id)!.frame.hardpoints.some((p) => !p.builtIn && drawn(p))).toBe(true);
    expect(refitShip('avendahl')).toBeUndefined();
  });
});
