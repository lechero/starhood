import { Box3, Mesh, ShaderMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { approachMetres, enclosed, merchantArms } from '../../lib/flight/ship-docking';
import { dockPose, dockingOptions } from '../docking';
import { stationGeometry } from '../orbital-station';
import { orbitalPort } from '../ship-ports';
import { facilityKey } from '../../lib/flight/ship-stations';
import { windfallHull } from './windfall';
import { showPier } from './windfall-look';

const highport = orbitalPort('earth', null);
const pier = windfallHull.pier!;

it('connects each small ship rail to the retracted station booms at every station scale', () => {
  const material = new ShaderMaterial();
  const berths = pier.make(material);
  const [hardware] = berths.root.children;
  const vertices = (hardware as Mesh).geometry.attributes.position;
  for (const port of [highport, orbitalPort('moon', 0), orbitalPort('earth', 3), orbitalPort('vesta', 6)]) {
    const station = stationGeometry(port, false, true, .5, pier.setback);
    station.computeBoundingBox();
    expect(station.boundingBox!.min.y).toBeCloseTo(225);
    station.dispose();
    expect(dockingOptions(port, true).filter(b => !enclosed(b))).toEqual(merchantArms);
    for (const arm of merchantArms) {
      const pose = dockPose(port, arm, windfallHull.halfBeam);
      let end = Infinity;
      for (let i = 0; i < vertices.count; i++) {
        if (Math.hypot(vertices.getX(i) - pose.x, vertices.getZ(i) - pose.z) < 5)
          end = Math.min(end, vertices.getY(i));
      }
      expect(end).toBeCloseTo(pose.y + windfallHull.halfBeam);
    }
  }
  berths.dispose();
  material.dispose();
});

it('keeps working traffic and moored ships clear of every Windfall approach throughout their circuits', () => {
  const material = new ShaderMaterial();
  const berths = pier.make(material);
  const [, ships] = berths.root.children;
  const craft = ships.children.flatMap(m => m instanceof Mesh ? [m] : m.children);
  const boxes = craft.map(() => new Box3());
  for (const arm of merchantArms) {
    const { x, y, z } = dockPose(highport, arm, windfallHull.halfBeam);
    const approach = new Box3(
      new Vector3(x - 75, y - approachMetres(arm) - 34, z - 21),
      new Vector3(x + 75, y + 34, z + 23),
    );
    const at = (seconds: number) => {
      berths.update(highport, arm, seconds);
      ships.updateMatrixWorld(true);
    };
    at(0);
    const start = craft.map(boat => boat.matrixWorld.clone());
    at(1);
    const moving = craft.filter((boat, i) => !boat.matrixWorld.equals(start[i]));
    expect(moving.length).toBeGreaterThanOrEqual(10);
    expect(craft.length - moving.length).toBeGreaterThanOrEqual(3);
    for (let t = 0; t <= 210; t++) {
      at(t);
      craft.forEach((boat, i) => {
        const box = boxes[i].setFromObject(boat);
        if (box.intersectsBox(approach)) throw new Error(boat.name + ' crosses ' + arm + ' at ' + t);
        for (let j = 0; j < i; j++) {
          if (box.intersectsBox(boxes[j])) throw new Error(boat.name + ' meets ' + craft[j].name + ' at ' + t);
        }
      });
    }
    at(0);
    expect(craft.map(boat => boat.matrixWorld)).toEqual(start);
  }
  berths.update(highport);
  expect(ships.visible).toBe(false);
  berths.dispose();
  material.dispose();
});

it('shows only the ships that lie here, in their own paint', () => {
  const material = new ShaderMaterial();
  const berths = pier.make(material);
  const [, ships] = berths.root.children;
  const [trader, lighter, courier, cutter] = ships.children as Mesh[];
  const seen = () => [trader, lighter, courier, cutter].map((ship) => ship.visible);
  const usual = trader.geometry;
  showPier((station) => (station === facilityKey(highport) ? { trader: '#40c0ff', cutter: '#ff5080' } : {}));
  try {
    berths.update(highport, 'arm-a', 1);
    expect(seen()).toEqual([true, false, false, true]);
    expect(trader.geometry).not.toBe(usual);
    // The same hull in another coat: her berth and her clamps still fit.
    expect(trader.geometry.attributes.position.count).toBe(usual.attributes.position.count);
    const painted = trader.geometry;
    berths.update(orbitalPort('moon', 0), 'arm-a', 2);
    expect(seen()).toEqual([false, false, false, false]);
    berths.update(highport, 'arm-a', 3);
    expect(trader.geometry).toBe(painted);
  } finally {
    showPier(undefined);
    berths.dispose();
    material.dispose();
  }
});
