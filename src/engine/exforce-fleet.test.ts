import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { capitals, squadrons, fleetRuns } from './capitals';
import { exforceFleet, exforceShip, type ExforceShip } from './exforce-fleet';
import { hullFiles, loadHull } from './exforce/load';
import { muzzlesOf } from './exforce/model';

// Machines with no front, and one ship rebuilt from wrecks.
const crooked = new Set(['elder-sentinel', 'elder-guardian', 'dutchman-3', 'sure-thing']);
// Triangles: small craft that ships carry by the dozen, then warships, of which
// a star carrier holds a score, then the giants that fill the screen alone.
const giants = new Set([
  'dutchman-1', 'jeraptha-star-carrier', 'sure-thing', 'bosphuraq-star-carrier', 'rindhalu-star-carrier',
  'valkyrie', 'elder-sentinel',
]);
const budget = (ship: ExforceShip) =>
  // The Jeraptha star carrier alone has 27 bays, each with a leg and a saddle.
  ship.category === 'Small craft' ? 14000 : ship.id === 'jeraptha-star-carrier' ? 210000 : giants.has(ship.id) ? 150000 : ship.metres < 300 ? 45000 : 60000;

const sound = (mesh: BufferGeometry) => {
  const { position, normal, color, glow } = mesh.attributes;
  for (const a of [position, normal, color, glow]) {
    expect(a.count).toBe(position.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
  }
  expect(mesh.index!.array.every((i) => i < position.count)).toBe(true);
  mesh.computeBoundingBox();
  return mesh.boundingBox!;
};

it('has one row and one model file for every ship', () => {
  expect(new Set(exforceFleet.map((s) => s.id)).size).toBe(exforceFleet.length);
  expect(exforceFleet.map((s) => s.hull).sort()).toEqual([...hullFiles].sort());
});

it('keeps these ships out of the live fleet', () => {
  const live = new Set([...capitals, ...squadrons, ...fleetRuns].flatMap((s) => [s.hull as string, s.name]));
  for (const ship of exforceFleet) expect(live.has(ship.hull) || live.has(ship.name)).toBe(false);
});

describe.each(exforceFleet.map((ship) => [ship.id, ship] as const))('%s', (id, ship) => {
  it('is a finite, lit hull of 400 units that keeps to its budget', async () => {
    const model = await loadHull(ship.hull);
    const mesh = model.geometry();
    const { min, max } = sound(mesh);
    expect(max.x).toBeCloseTo(200, 0);
    expect(min.x).toBeCloseTo(-200, 0);
    if (!crooked.has(id)) expect(Math.abs(max.y + min.y)).toBeLessThan(0.6);
    if (ship.species !== 'elder') expect(mesh.attributes.glow.array.some((v) => v > 1)).toBe(true);
    const triangles = mesh.index!.count / 3;
    expect(triangles).toBeGreaterThan(ship.category === 'Small craft' ? 1500 : 3000);
    expect(triangles).toBeLessThan(budget(ship));
    // The halos stand in the drives, not beside them.
    for (const [y, z, size, x = -200] of model.drives) {
      expect(y).toBeGreaterThanOrEqual(crooked.has(id) ? min.y : 0);
      expect(y).toBeLessThan(max.y);
      expect(z).toBeGreaterThan(min.z);
      expect(z).toBeLessThan(max.z);
      expect(x).toBeGreaterThan(min.x - 4);
      expect(size).toBeGreaterThan(4);
    }
    // A ship that fires has bores to fire from, in pairs across the keel.
    const muzzles = muzzlesOf(mesh);
    expect(muzzles.length > 0).toBe(!!model.guns);
    if (!crooked.has(id))
      for (const [x, y, z] of muzzles)
        expect(muzzles.some((m) => Math.hypot(m[0] - x, m[1] + y, m[2] - z) < 0.5)).toBe(true);
    for (const { label, pose } of model.close) {
      expect(label.length).toBeGreaterThan(2);
      expect(pose).toHaveLength(6);
      expect(pose[5]).toBeGreaterThan(20);
    }
    mesh.dispose();
  });

  it('builds every state it offers', async () => {
    const model = await loadHull(ship.hull);
    const states = model.states ?? [];
    expect(new Set(states.map((s) => s.id)).size).toBe(states.length);
    for (const state of states) {
      if (state.geometry) {
        const mesh = state.geometry();
        sound(mesh);
        expect(mesh.index!.count / 3).toBeLessThan(budget(ship) * 1.5);
        mesh.dispose();
      }
      for (const part of [...(model.moving ?? []), ...(state.moving ?? [])]) {
        const mesh = part.geometry();
        sound(mesh);
        mesh.dispose();
      }
      for (const { ship: other } of state.cargo ?? []) expect(exforceShip(other), other).toBeDefined();
    }
  });
});

it('keeps each fleet in order of size', () => {
  const metres = (id: string) => exforceShip(id)!.metres;
  const ladders = [
    ['kristang-frigate', 'kristang-glory', 'kristang-destroyer', 'kristang-light-cruiser', 'kristang-heavy-cruiser', 'kristang-battlecruiser', 'kristang-battleship'],
    ['ruhar-frigate', 'ruhar-destroyer', 'ruhar-light-cruiser', 'ruhar-heavy-cruiser', 'ruhar-battlecruiser', 'ruhar-battleship', 'ruhar-assault-carrier'],
    ['jeraptha-frigate', 'jeraptha-destroyer', 'jeraptha-light-cruiser', 'jeraptha-heavy-cruiser', 'jeraptha-battlecruiser', 'jeraptha-fast-battleship', 'sure-thing', 'jeraptha-star-carrier'],
    ['maxolhx-destroyer', 'maxolhx-patrol-cruiser', 'maxolhx-light-cruiser', 'maxolhx-heavy-cruiser', 'maxolhx-extinction', 'maxolhx-vengeance', 'maxolhx-fast-battleship', 'maxolhx-battleship'],
    ['rindhalu-cruiser', 'rindhalu-fast-battleship', 'rindhalu-battleship'],
  ];
  for (const ladder of ladders) expect(ladder.map(metres)).toEqual(ladder.map(metres).sort((a, b) => a - b));
  // Five times the mass of the Vortan at the same shape is 1.71 times her length.
  expect(metres('rindhalu-fast-battleship') / metres('maxolhx-patrol-cruiser')).toBeCloseTo(5 ** (1 / 3), 1);
});
