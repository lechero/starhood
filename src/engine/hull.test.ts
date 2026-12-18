import { describe, expect, it } from 'vitest';
import { shipModel } from '../lib/flight/ship-model';
import { blueprint } from '../lib/flight/shipyard';
import { makeShip } from './hull';
import { orbitProjection, OrbitTrails } from './orbit-trails';
import { PositionLog } from '../lib/flight/history';
import { defaultLayers } from './view-layers';
import { Mesh } from 'three';

describe('vessel models', () => {
  it('uses the same mesh and engine positions for each class in orbit and the shipyard', () => {
    for (const [hull, engines] of [
      ['Frigate', 2],
      ['Destroyer', 2],
      ['Cruiser', 3],
      ['Carrier', 4],
    ] as const) {
      const design = blueprint(hull);
      const model = shipModel(design),
        craft = makeShip(design);
      expect(model.vertices.length).toBe(9 * model.colors.length);
      expect(model.vertices.every(Number.isFinite)).toBe(true);
      expect(model.engines.length).toBe(engines);
      expect(craft.plumes.children.map((jet) => jet.position.y)).toEqual(model.engines);
      expect((craft.ship.children[0] as Mesh).geometry.getAttribute('position').array).toBe(model.vertices);
    }
  });
  it('includes weapon and support modules on friendly models and omits them on contact symbols', () => {
    const a = blueprint('Frigate');
    const original = shipModel(a);
    expect(shipModel({ ...a })).toBe(original);
    expect(shipModel({ ...a, module: 'Screen' }).vertices.length).not.toBe(original.vertices.length);
    expect(shipModel({ ...a, battery: 'torpedo' }).vertices.length).not.toBe(original.vertices.length);
    expect(shipModel({ hull: 'Frigate' }).vertices.length).toBeLessThan(original.vertices.length);
  });
});

describe('3D tracks', () => {
  it('uses the measured Earth frame, keeps the moving endpoint, and emits no segment across a gap', () => {
    const log = new PositionLog();
    log.record(0, [100, 1, 1], [90, 0, 0], true);
    log.record(5, [120, 2, 2], [100, 0, 0], true);
    log.lose();
    log.record(30, [230, 3, 3], [200, 0, 0], true);
    const trails = new OrbitTrails();
    trails.start();
    const project = orbitProjection([180, 0, 0], [200, 0, 0], true);
    trails.add(log.trail, 30, defaultLayers, project, '#ffffff');
    trails.finish();
    expect(trails.lines.geometry.drawRange.count).toBe(2);
    expect(Array.from(trails.lines.geometry.getAttribute('position').array.slice(0, 6))).toEqual([30, 1, 1, 40, 2, 2]);
    trails.start();
    trails.finish();
    expect(trails.lines.visible).toBe(false);
  });
});
