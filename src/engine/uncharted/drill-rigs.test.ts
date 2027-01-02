import { Box3, Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { headIds, rigIds } from '~/lib/uncharted/drill-types';
import { makeDrillRig, makeHead } from './drill-rigs';

const count = (root: Object3D) => { let corners = 0, draws = 0; root.traverse((o) => { if (o instanceof Mesh) { draws++; corners += o.geometry.attributes.position.count; } }); return { corners, draws }; };
/** Where everything that moves stands after so many turns. */
const pose = (root: Object3D) => { const at: string[] = []; root.traverse((o) => at.push([...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z].map((n) => n.toFixed(3)).join())); return at.join('|'); };

describe('the rigs of the drills', () => {
  it('stand on the ground round the hole, and are light enough for a phone', () => {
    for (const kind of [undefined, ...rigIds]) {
      const rig = makeDrillRig(kind);
      expect(rig.raise(0), kind).toBeGreaterThanOrEqual(0);
      rig.raise(1);
      rig.run(0);
      const box = new Box3().setFromObject(rig.root), { corners, draws } = count(rig.root);
      expect(box.max.z, kind).toBeGreaterThan(20);
      expect(box.max.z, kind).toBeLessThan(60);
      for (const side of [box.min.x, box.min.y, -box.max.x, -box.max.y]) expect(side, kind).toBeGreaterThan(-34);
      expect(corners, kind).toBeLessThan(30_000);
      // The one of the kit comes in more pieces, as it goes up piece by piece.
      expect(draws, kind).toBeLessThan(kind ? 12 : 20);
    }
  });
  it('move as they work, and stay as they are while the clock stands', () => {
    for (const kind of [undefined, ...rigIds]) {
      const rig = makeDrillRig(kind);
      rig.raise(1);
      rig.run(3);
      const held = pose(rig.root);
      rig.run(3);
      expect(pose(rig.root), kind).toBe(held);
      rig.run(5);
      expect(pose(rig.root), kind).not.toBe(held);
    }
  });
  it('have a head of its own shape for each kind of ground', () => {
    expect(new Set(headIds.map((id) => count(makeHead(id)).corners)).size).toBe(headIds.length);
  });
});
