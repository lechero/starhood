import { Mesh, Raycaster, Sprite, Texture, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { makeCapital } from '../capital-model';
import { merchantShips } from '../capital-table';
import { inspectionLabel, inspectionViews } from '../fleet-inspection';
import { merchantPlans } from './merchant-plans';
import { merchantGeometry } from './merchant-ships';

// Measure a plan view at ten-unit stations. A new paint job on an old hull
// must not pass for a distinct ship, even as a tiny chart marker.
function outline(geometry: BufferGeometry) {
  const pos = geometry.getAttribute('position');
  const widths = Array(41).fill(0);
  for (let i = 0; i < pos.count; i++) {
    const station = Math.round(pos.getX(i) / 10) + 20;
    widths[station] = Math.max(widths[station], Math.round(Math.abs(pos.getY(i))));
  }
  return widths.join(',');
}

describe('Uncharted working ships', () => {
  it('gives every local ship a distinct silhouette at both levels of detail', () => {
    expect(merchantShips.map((s) => s.unit).sort()).toEqual(Object.keys(merchantPlans).sort());
    for (const symbol of [false, true]) {
      const outlines = new Set<string>();
      for (const ship of merchantShips) {
        expect(ship.merchant).toBe(ship.unit);
        const geometry = merchantGeometry(ship.merchant!, symbol);
        const triangles = geometry.index!.count / 3;
        expect(triangles).toBeLessThan(symbol ? 1000 : 16000);
        for (const key of ['position', 'normal', 'color', 'glow'])
          expect(geometry.getAttribute(key).array.every(Number.isFinite)).toBe(true);
        geometry.computeBoundingBox();
        expect(geometry.boundingBox!.min.x).toBe(-200);
        expect(geometry.boundingBox!.max.x).toBe(200);
        outlines.add(outline(geometry));
        geometry.dispose();
      }
      expect(outlines.size).toBe(14);
    }
  });

  it.each(merchantShips)(
    '$name keeps the saved collar, lights her own drives and shows the right work gear',
    (ship) => {
      const plan = merchantPlans[ship.merchant!];
      const dot = new Texture();
      const model = makeCapital(ship, dot);
      const body = model.root.children[0] as Mesh;
      expect(body).toBeInstanceOf(Mesh);
      expect(model.metresPerModelUnit * 400).toBeCloseTo(ship.span);
      const approach = new Raycaster(new Vector3(-300, 0, 0), new Vector3(1, 0, 0));
      const hatch = approach.intersectObject(body, false)[0];
      expect(hatch.point.x).toBeCloseTo(-200, 0);
      const lights = body.children.filter((child) => child instanceof Sprite);
      expect(lights.map((light) => light.position.toArray())).toEqual(
        plan.drives.flatMap(([y, z]) => [
          [-195, -y, z],
          [-195, y, z],
        ]),
      );
      const views = inspectionViews(ship);
      expect(views.map((view) => inspectionLabel(ship, view))).toEqual(['Hull', plan.tool, 'Collar', 'Scale']);
      expect(model.pose('Battery', false).slice(0, 3)).toEqual(plan.mount);
      for (const view of views) expect(model.pose(view, false).every(Number.isFinite)).toBe(true);
      model.update('Weapons', 0, true);
      expect(model.root.children).toHaveLength(1);
      model.dispose();
      dot.dispose();
    },
  );
});
