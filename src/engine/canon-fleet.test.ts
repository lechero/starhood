import { expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { auroraMetres, canonFleet, type CanonHull } from './canon-fleet';
import { canonGeometry } from './canon-hulls';

const hulls = Object.keys(canonFleet) as CanonHull[];

// Slice the mesh across the keel and return its reach out, up and down.
function slice(mesh: BufferGeometry, x: number) {
  const p = mesh.attributes.position,
    index = mesh.index!;
  let half = 0,
    crown = -Infinity,
    keel = Infinity;
  for (let i = 0; i < index.count; i += 3)
    for (let e = 0; e < 3; e++) {
      const a = index.getX(i + e),
        b = index.getX(i + ((e + 1) % 3));
      const u = p.getX(a) - x,
        v = p.getX(b) - x;
      if (u * v > 0 || u === v) continue;
      const t = u / (u - v);
      const y = p.getY(a) + (p.getY(b) - p.getY(a)) * t,
        z = p.getZ(a) + (p.getZ(b) - p.getZ(a)) * t;
      half = Math.max(half, Math.abs(y));
      crown = Math.max(crown, z);
      keel = Math.min(keel, z);
    }
  return [half, crown, keel];
}
const rms = (a: number[]) => Math.sqrt(a.reduce((n, v) => n + v * v, 0) / a.length);

it.each(hulls)('keeps the %s outline on the measured stations', (hull) => {
  const mesh = canonGeometry(hull, false);
  const off: number[][] = [[], [], []];
  // Skip the tips, where a pixel of line work decides the reading.
  canonFleet[hull].stations.slice(1, -2).forEach((station, i) => {
    const cut = slice(mesh, 200 - (i + 1) * 10 + 0.03);
    station.forEach((v, k) => off[k].push(cut[k] - v * 0.4));
  });
  // Model units, so 4 is one percent of the length.
  const [half, crown, keel] = off.map(rms);
  expect(half).toBeLessThan(4);
  expect(crown).toBeLessThan(4);
  expect(keel).toBeLessThan(4);
  mesh.dispose();
});

it.each(hulls)('builds a finite, bounded, symmetric %s in the 400 unit frame', (hull) => {
  const mesh = canonGeometry(hull);
  for (const a of Object.values(mesh.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  expect(max.x).toBeCloseTo(200, 0);
  expect(min.x).toBeCloseTo(-200, 0);
  expect(max.y + min.y).toBeCloseTo(0, 1);
  expect(mesh.index!.count / 3).toBeLessThan(30000);
  mesh.dispose();
});

it('scales each ship from the Aurora outline on its own sheet', () => {
  for (const hull of hulls) {
    const { metres, pixels, aurora, scale } = canonFleet[hull];
    expect(canonFleet[hull].stations).toHaveLength(41);
    if (!aurora) {
      expect(scale).not.toBe('drawn');
      continue;
    }
    // One pixel of reading error on either outline.
    const measured = (pixels / aurora) * auroraMetres;
    expect(Math.abs(measured - metres) / metres).toBeLessThan(1 / aurora);
  }
  // Wings folded or not, one scout has to clear Aurora's 61 m main hangar.
  const beam = 2 * Math.max(...canonFleet.scout.stations.map(([half]) => half)) * 0.001 * canonFleet.scout.metres;
  expect(beam).toBeLessThan(61 - 8);
});
