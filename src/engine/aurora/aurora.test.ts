import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, ShaderMaterial, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { makeDrill } from './drill';
import { eagleGeometry, eaglePose, makeEagles } from './eagles';
import { explorerGeometry, explorerSymbol, muzzles, turrets } from './fittings';
import { driveOffsets, launchTubes, metresPerUnit, section, sides } from './shell';

it('keeps the Explorer silhouette and scale across the flight and chart meshes', () => {
  expect(236 * metresPerUnit).toBeCloseTo(1477);
  expect(2 * section(-66).w * metresPerUnit).toBeCloseTo(500, -1);
  expect(section(12).w).toBeLessThan(section(65).w);
  expect(driveOffsets).toHaveLength(4);
  for (const [geometry, limit] of [
    [explorerGeometry(), 45000],
    [explorerSymbol(), 2500],
    [eagleGeometry(), 650],
  ] as const) {
    const { position, normal, color, glow } = geometry.attributes;
    expect(geometry.index!.count / 3).toBeLessThan(limit);
    for (const a of [position, normal, color, glow]) {
      expect(a.count).toBe(position.count);
      expect(a.array.every(Number.isFinite)).toBe(true);
    }
    expect(geometry.index!.array.every((i) => i < position.count)).toBe(true);
  }
});

it('leaves both fighter alleys open all the way to the parking pads', () => {
  const vessel = new Mesh(explorerGeometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const probe = new Raycaster();
  for (const s of sides) {
    for (const x of [42, 51.85, 61.7, 71.55]) {
      probe.set(new Vector3(x, s * 15.4, 24), new Vector3(0, 0, -1));
      const hit = probe.intersectObject(vessel)[0];
      expect(hit.point.z).toBeCloseTo(6.78, 2);
    }
  }
});

it('launches through four distinct bow tubes and recovers onto the same pads', () => {
  for (const side of sides)
    for (const lead of [false, true]) {
      const slot = launchTubes[lead ? 0 : 1];
      const out = eaglePose(side, lead, 0.4, true);
      expect(out.x).toBeGreaterThan(slot.x);
      expect(out.y).toBeCloseTo(side * slot.y);
      for (const t of [0, 1]) {
        const a = eaglePose(side, lead, t, true),
          b = eaglePose(side, lead, t, false);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-6);
        expect(a.span).toBeCloseTo(b.span);
      }
    }
});

it('keeps each pair clear during deployment and recovery and settles immediately with reduced motion', () => {
  const wing = makeEagles(new ShaderMaterial(), new Texture());
  for (const deployed of [false, true]) {
    for (let i = 0; i < 270; i++) {
      wing.update(deployed, 1 / 60, false, 1);
      const ships = wing.wing.children.filter((m) => m.visible);
      for (const [n, a] of ships.entries())
        for (const b of ships.slice(n + 1)) {
          const clearance = 8 * (a.scale.x + b.scale.x);
          expect(a.position.distanceTo(b.position)).toBeGreaterThan(clearance);
        }
    }
    expect(wing.update(deployed, 0, false, 1)).toBe(false);
  }
  expect(wing.update(false, 0.01, true, 1)).toBe(false);
  expect(wing.wing.children.every((m) => m.position.z < 8)).toBe(true);
  expect(wing.update(true, 0.01, true, 0)).toBe(false);
  expect(wing.wing.children.filter((m) => m.visible)).toHaveLength(4);
  wing.dispose();
});

it('fires four quads in open space and keeps the station side clear when docked', () => {
  expect(turrets).toHaveLength(4);
  expect(muzzles).toHaveLength(4);
  const drill = makeDrill(new Texture());
  expect(drill.update(0.01, false, false)).toBe(false);
  drill.start();
  expect(drill.update(0.4, true, false)).toBe(true);
  const banks = drill.battery.children;
  expect(banks.filter((b) => b.visible).map((b) => b.position.y)).toEqual([-14, -14]);
  expect(drill.update(0.02, false, false)).toBe(true);
  expect(banks.every((b) => b.visible)).toBe(true);
  expect(drill.update(2, false, false)).toBe(false);
  drill.dispose();
});
