import { expect, it } from 'vitest';
import { auroraMetres, canonFleet, ev01Patch, inferredLength, onPatch, type CanonHull } from './canon-fleet';
import { canonGeometry } from './canon-hulls';
import { isArmed } from './fleet-arsenal';
import { rms, slice } from './station-slice';

const hulls = Object.keys(canonFleet) as CanonHull[];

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

it('sizes Aurora EV-01 at a third of the first Aurora and marks the length as inferred', () => {
  const { metres, scale, aurora } = canonFleet['ev-01'];
  expect(Math.abs(metres / auroraMetres - 1 / 3)).toBeLessThan(0.005);
  expect(scale).toBe('inferred');
  expect(aurora).toBeUndefined();
  expect(hulls.filter(inferredLength)).toEqual(['scout', 'battleship', 'ev-01']);
  expect(inferredLength('aurora')).toBe(false);
  // No picture shows her with a gun.
  expect(isArmed('ev-01')).toBe(false);
});

it('lays Aurora EV-01 on the outline of her patch', () => {
  const mesh = canonGeometry('ev-01');
  const { position } = mesh.attributes,
    index = mesh.index!;
  const seen = Array.from({ length: position.count }, (_, i) =>
    onPatch((200 - position.getX(i)) / 400, position.getY(i) / 400, position.getZ(i) / 400),
  );
  // The highest or lowest point of the model on one column of the picture.
  const edge = (column: number, upper: boolean) => {
    let reach = upper ? Infinity : -Infinity;
    for (let i = 0; i < index.count; i += 3)
      for (let e = 0; e < 3; e++) {
        const [ax, ay] = seen[index.getX(i + e)],
          [bx, by] = seen[index.getX(i + ((e + 1) % 3))];
        if ((ax - column) * (bx - column) > 0 || ax === bx) continue;
        const y = ay + ((column - ax) / (bx - ax)) * (by - ay);
        reach = upper ? Math.min(reach, y) : Math.max(reach, y);
      }
    return reach;
  };
  const { far, near, bow, stern } = ev01Patch;
  const off = [...far.map(([x, y]) => edge(x, true) - y), ...near.map(([x, y]) => edge(x, false) - y)];
  // She is 416 pixels long on the patch, so 2 is half of one percent.
  expect(rms(off)).toBeLessThan(2);
  expect(Math.max(...off.map(Math.abs))).toBeLessThan(4);
  const across = seen.map(([x]) => x);
  expect(Math.abs(across.reduce((a, b) => Math.min(a, b)) - bow)).toBeLessThan(2);
  expect(Math.abs(across.reduce((a, b) => Math.max(a, b)) - stern)).toBeLessThan(2);
  mesh.dispose();
});
