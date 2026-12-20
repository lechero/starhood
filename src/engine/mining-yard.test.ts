import { expect, it } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { mines } from '../lib/flight/ship-belt';
import { facilitiesFor } from './facilities';
import { miningBerth, shiftAt, shiftSeconds } from './mining-shift';
import { makeMiningYard } from './mining-yard';
import { stationScale } from './orbital-station';

it.each(mines)('preserves the $id claim and keeps three industrial support sites off the transfer ring', (site) => {
  const ports = facilitiesFor(site.id);
  expect(ports).toHaveLength(11);
  expect(ports.filter((p) => miningBerth(p)?.kind === 'Claim')).toEqual([ports[site.slot]]);
  expect(ports.slice(8).map((p) => miningBerth(p)?.kind)).toEqual(['Refinery', 'Freight pier', 'Survey post']);
  expect(ports[site.slot].name).toBe(site.name + ' ' + String(site.slot + 1).padStart(2, '0'));
  expect(miningBerth(facilitiesFor('earth')[0])).toBeUndefined();
});

it.each(mines)('keeps $id machinery outside the capture lane with finite, bounded geometry', (site) => {
  const ports = facilitiesFor(site.id);
  for (const i of [site.slot, 8, 9, 10]) {
    const port = ports[i],
      yard = makeMiningYard(miningBerth(port)!, stationScale(port));
    let triangles = 0;
    yard.root.traverse((o) => {
      if (o instanceof Mesh) {
        const g = o.geometry;
        triangles += (g.index ?? g.attributes.position).count / 3;
        for (const a of Object.values(g.attributes))
          if (!(a as { array: Float32Array }).array.every(Number.isFinite)) throw Error('Nonfinite ' + o.name);
      }
    });
    expect(triangles).toBeLessThan(25000);
    for (const time of [0, 6, 9, 13, 16, 24, 30]) {
      yard.update(time);
      const box = new Box3().setFromObject(yard.root);
      expect(box.min.y).toBeGreaterThan(700);
    }
    expect(yard.root.getObjectByName('Processor')?.isObject3D).toBe(i === site.slot ? true : undefined);
    yard.dispose();
  }
});

it('lifts the forward bin into the hopper and resets every vessel after one shift', () => {
  const port = facilitiesFor('vesta')[6];
  const yard = makeMiningYard(miningBerth(port)!, stationScale(port));
  const position = (name: string) => yard.root.getObjectByName(name)!.position.clone();
  const snapshot = (t: number) => {
    yard.update(t);
    return ['Kestrel', 'Mammoth', 'Mite', 'Gantry', 'Transfer bin'].map(position);
  };
  const start = snapshot(0),
    docked = snapshot(10),
    raised = snapshot(12),
    unload = snapshot(13.5);
  expect(docked[1]).toEqual(raised[1]);
  expect(raised[4].z - docked[4].z).toBeCloseTo(31);
  expect(unload[4].y).toBe(379);
  expect(unload[4].x).toBe(unload[3].x);
  expect(snapshot(10)).toEqual(docked);
  expect(snapshot(shiftSeconds)).toEqual(start);
  for (let i = 0; i < 300; i++) {
    yard.update(i / 10);
    const hauler = position('Mammoth');
    if (Math.abs(hauler.x + 88) < 32) expect(hauler.y).toBeGreaterThan(460);
    for (const p of Object.values(yard.focus)) expect(p.distanceTo(new Vector3())).toBeGreaterThan(0);
  }
  expect(shiftAt(3).cutterPower).toBe(1);
  expect(shiftAt(7).cutterPower).toBe(0);
  yard.dispose();
});
