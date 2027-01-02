import { Triangle, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { falconGeometry, falconPlan, turretAt } from '../aurora/falcon';
import { gunLength } from '../fleet-arsenal';
import { falconMarks, falconMeasured, pictured, sizeReference, standing, type Pixel } from './falcon-sheet';
import { falcon } from './plans/falcon';

const apart = (a: Pixel, b: Pixel) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const port = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
const landed = falconGeometry(1, { gear: true });
const size = (mesh: BufferGeometry) => {
  mesh.computeBoundingBox();
  return mesh.boundingBox!.getSize(new Vector3());
};

/** The distance from a place to the nearest face of the mesh. */
function offMesh(mesh: BufferGeometry, at: Vec3) {
  const pos = mesh.getAttribute('position'),
    index = mesh.index!,
    face = new Triangle(),
    from = new Vector3(...at),
    near = new Vector3();
  let best = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    face.setFromAttributeAndIndices(pos, index.getX(i), index.getX(i + 1), index.getX(i + 2));
    best = Math.min(best, face.closestPointToPoint(from, near).distanceToSquared(from));
  }
  return Math.sqrt(best);
}

describe('the camera of the author’s size reference', () => {
  it('sees a person of 1.8 m where the picture has one', () => {
    const { at, metres, feet, head } = sizeReference.person;
    expect(apart(pictured([...at, 0]), feet)).toBeLessThan(1);
    expect(apart(pictured([...at, metres]), head)).toBeLessThan(1);
  });

  it.each(falconMarks)('explains the $name on both Falcons', ({ at, right, left, star, loose }) => {
    // One pixel is 6 cm on the near craft and 9 cm on the far one.
    const limit = loose ? 7.5 : 4.5;
    const read: [Vec3, 'right' | 'left', Pixel | undefined][] = [
      [at, 'right', right],
      [at, 'left', left],
      [port(at), 'right', star?.right],
      [port(at), 'left', star?.left],
    ];
    for (const [place, craft, pixel] of read)
      if (pixel) expect(apart(pictured(standing(sizeReference[craft], place)), pixel), craft).toBeLessThan(limit);
  });
});

describe('the Falcon that is built', () => {
  it.each(falconMarks)('has her $name where it was measured, on both sides', ({ at, loose }) => {
    expect(offMesh(landed, at)).toBeLessThan(loose ? 0.45 : 0.3);
    expect(offMesh(landed, port(at))).toBeLessThan(loose ? 0.45 : 0.3);
  });

  it('is as long, as broad and as tall as the picture says', () => {
    const { length, wing, feet, height } = falconMeasured,
      built = size(landed);
    expect(built.x).toBeCloseTo(length, 1);
    expect(falcon.metres).toBe(length);
    expect(2 * falconPlan.tipLead[1]).toBeCloseTo(wing, 1);
    expect(2 * falconPlan.footLead[1]).toBeCloseTo(feet, 1);
    expect(Math.abs(built.y - feet)).toBeLessThan(0.35);
    expect(built.z).toBeCloseTo(height, 1);
  });

  it('carries her guns in the ball and a bay in each side of the belly', () => {
    for (const [x, y, z] of falcon.guns) {
      expect(Math.hypot(x - turretAt[0], y, z - turretAt[2])).toBeLessThan(0.62);
      // The muzzles end short of the nose, as on the sheet.
      expect(x + gunLength).toBeLessThan(falconPlan.nose);
    }
    expect(falcon.bays.map((bay) => Math.sign(bay.at[1]))).toEqual([1, -1]);
  });

  it('opens the skin over each bay when the doors are off', () => {
    const shut = falconGeometry(),
      open = falconGeometry(1, { openBays: true });
    for (const { at } of falcon.bays) {
      expect(offMesh(shut, at)).toBeLessThan(0.1);
      expect(offMesh(open, at)).toBeGreaterThan(0.4);
    }
  });
});
