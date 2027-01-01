import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { rockForm, roomScale } from '~/lib/uncharted/rock-form';
import { rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { roomIds } from '~/lib/uncharted/types';
import { makeCut, makePods, makeRig, makeRoom, PODS, TOWER } from './rock-works';

const meshes = (root: Object3D) => {
  let n = 0;
  root.traverse((o) => { if (o instanceof Mesh && o.visible && (!o.parent || o.parent.visible)) n++; });
  return n;
};
const rocks = (['shallows', 'kettle-dark', 'splinters'] as const).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!);

describe('what stands on a rock', () => {
  it('is a tower that goes up from the feet, one piece after another', () => {
    const rig = makeRig();
    let before = 0;
    for (const share of [0.001, 0.2, 0.4, 0.6, 0.8, 1]) {
      rig.raise(share);
      const now = meshes(rig.root);
      expect(now, String(share)).toBeGreaterThanOrEqual(before);
      before = now;
    }
    const size = new Box3().setFromObject(rig.root);
    expect(size.max.z).toBeGreaterThan(TOWER - 2);
    expect(size.min.z).toBeGreaterThan(-4);
    rig.raise(0);
    expect(meshes(rig.root)).toBeLessThan(before);
  });
  it('is a room with lamps that reach out of the rock, at the door it was cut in', () => {
    for (const rock of rocks) {
      const form = rockForm(rock), scale = roomScale(rock.metres);
      for (const id of roomIds) {
        const { at, out } = form.door(id), room = makeRoom(id, at, out, scale);
        const box = new Box3().setFromObject(room.root), name = rock.name + ', ' + id;
        expect(meshes(room.root), name).toBeGreaterThan(0);
        expect(box.containsPoint(new Vector3(...at)) || box.distanceToPoint(new Vector3(...at)) < 12, name).toBe(true);
        expect(box.getSize(new Vector3()).length(), name).toBeLessThan(90);
        // Something of it stands in front of the face.
        const front = new Vector3(...at).addScaledVector(new Vector3(...out), 2 * scale);
        expect(box.distanceToPoint(front), name).toBeLessThan(3);
        room.glow(0);
        room.glow(1);
      }
    }
  });
  it('has a place for every pod it can show', () => {
    const pods = makePods(0x889099);
    expect(pods.count).toBe(0);
    expect(pods.instanceMatrix.count).toBe(PODS);
    const cut = makeCut();
    for (const share of [0, 0.5, 1]) cut.set(share, 1);
    expect(meshes(cut.root)).toBeGreaterThan(0);
  });
});
