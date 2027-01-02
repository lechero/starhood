import type { BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { falconGeometry } from './aurora/falcon';
import { rounds } from './aurora/ordnance-flight';
import { canonFleet } from './canon-fleet';
import { modelMetres } from './capitals';
import { isArmed } from './fleet-arsenal';
import { jungCraft, jungFleet, jungMetres, jungShips } from './jung-fleet';
import { jungGeometry, jungMuzzles } from './jung/hulls';
import { slice } from './station-slice';

const hulls = [...jungShips, ...jungCraft];

it.each(hulls)('builds a finite, lit, symmetric %s in the 400 unit frame', (hull) => {
  const mesh = jungGeometry(hull);
  const { position, normal, color, glow } = mesh.attributes;
  for (const a of [position, normal, color, glow]) {
    expect(a.count).toBe(position.count);
    expect(a.array.every(Number.isFinite)).toBe(true);
  }
  expect(mesh.index!.array.every((i) => i < position.count)).toBe(true);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  expect(max.x).toBeCloseTo(200, 0);
  expect(min.x).toBeCloseTo(-200, 0);
  expect(max.y + min.y).toBeCloseTo(0, 1);
  // Drives and lamps glow. The detail stays inside the budget of a fleet model.
  expect(glow.array.some((v) => v > 1)).toBe(true);
  const triangles = mesh.index!.count / 3;
  expect(triangles).toBeGreaterThan(8000);
  // The station is two troopships and a frame.
  expect(triangles).toBeLessThan(hull === 'jung-station' ? 120000 : 80000);
  mesh.dispose();
});

it.each(jungShips)('keeps the chart outline and drive halos of the %s on its hull', (hull) => {
  const mesh = jungGeometry(hull);
  const { outline, drives, lips } = jungFleet[hull];
  expect(outline).toHaveLength(11);
  // Model units, so 4 is one percent of the length. The tips are skipped.
  outline.slice(1, -1).forEach((station, i) => {
    const cut = slice(mesh, 200 - (i + 1) * 40 + 0.03);
    station.forEach((v, k) => expect(Math.abs(cut[k] - v * 0.4)).toBeLessThan(4));
  });
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  expect(drives.length).toBeGreaterThan(0);
  for (const [y, z, size, x = lips] of drives) {
    expect(x).toBeLessThan(-150);
    expect(x).toBeGreaterThan(min.x - 2);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(max.y);
    expect(z).toBeGreaterThan(min.z);
    expect(z).toBeLessThan(max.z);
    expect(size).toBeGreaterThan(8);
  }
  mesh.dispose();
});

it('arms every Jung hull but the comm drone with mirrored muzzles', () => {
  for (const hull of hulls) {
    const muzzles = jungMuzzles(hull);
    if (!isArmed(hull)) {
      expect(muzzles).toHaveLength(0);
      continue;
    }
    expect(muzzles.length).toBeGreaterThanOrEqual(2);
    for (const [x, y, z] of muzzles) {
      expect(x).toBeGreaterThan(0);
      expect(muzzles.some((m) => Math.hypot(m[0] - x, m[1] + y, m[2] - z) < 1e-6)).toBe(true);
    }
  }
});

it('keeps the size ladder the books imply', () => {
  // The warships are listed from the heaviest down. The support ships follow.
  const support: string[] = [
    'jung-troopship',
    'jung-station',
    'jung-engineer',
    'jung-miner',
    'jung-tanker',
    'jung-tug',
  ];
  const lengths = jungShips.filter((hull) => !support.includes(hull)).map((hull) => jungMetres[hull]);
  expect(lengths).toEqual([...lengths].sort((a, b) => b - a));
  // A gunboat is smaller than a frigate and larger than a scout ship.
  expect(jungMetres['jung-gunboat']).toBeGreaterThan(canonFleet.scout.metres);
  // The author ranks small craft by floor space: a comm drone takes less than
  // a Falcon and more than a missile. Ours is longer than both.
  const floor = (mesh: BufferGeometry, metres: number) => {
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox!;
    return (metres ** 2 * (max.y - min.y)) / (max.x - min.x);
  };
  expect(floor(jungGeometry('jung-drone'), jungMetres['jung-drone'])).toBeLessThan(
    floor(falconGeometry(0.4), modelMetres.falcon),
  );
  expect(jungMetres['jung-drone']).toBeGreaterThan(rounds.Missiles.length);
  expect(jungMetres['jung-bomber']).toBeGreaterThan(modelMetres.falcon);
});
