import { Box3, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { plots, terraced } from '~/lib/uncharted/base-ground';
import { pieceIds } from '~/lib/uncharted/fab-types';
import { PAD, rockForm, roomScale } from '~/lib/uncharted/rock-form';
import { regionIds, rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { makeBase } from './base-works';
import { BED, DOCK, DOCK_AT, makeDock } from './fab-dock';
import { shapeIds, shapeOf } from './fab-shapes';
import { makePods, makeRig, makeTug } from './rock-works';

const corners = (root: Object3D) => { let n = 0; root.traverse((o) => { if (o instanceof Mesh) n += o.geometry.attributes.position.count; }); return n; };
const draws = (root: Object3D) => { let n = 0; root.traverse((o) => { if (o instanceof Mesh && o.visible) n++; }); return n; };

describe('what is laid down in layers', () => {
  it('stands on its bed and fits under the gantry, whatever it is', () => {
    for (const id of shapeIds) {
      const { geometry, height } = shapeOf(id), box = geometry.boundingBox!;
      expect(box.min.z, id).toBeGreaterThan(-0.3);
      expect(height, id).toBeGreaterThan(2.5);
      expect(height, id).toBeLessThan(8.2);
      for (const side of [-box.min.x, box.max.x, -box.min.y, box.max.y]) expect(side, id).toBeLessThan(3.75);
      expect(geometry.attributes.position.count, id).toBeLessThan(9_000);
      geometry.dispose();
    }
    // Each has a drawing of its own.
    expect(shapeIds).toEqual(expect.arrayContaining([...pieceIds]));
  });
});
describe('the cradle beside the rig', () => {
  const skin = new MeshStandardMaterial(), lamps = new MeshBasicMaterial();
  it('grows with the order, and is drawn again only when a crate is gone', () => {
    const dock = makeDock(40, skin, lamps), on = (laid: number | undefined, kit = 1) => dock.set({ piece: 'pump', laid, kit, runs: true });
    expect(on(undefined, 0.5)).toBe(true);
    const piece = dock.root.children.find((o) => o.name === 'On the cradle')!;
    expect(piece.visible).toBe(false);
    expect(on(0.1)).toBe(true);
    expect(piece.visible).toBe(true);
    expect(on(0.11)).toBe(false);
    const full = corners(dock.root);
    on(0.9);
    expect(corners(dock.root)).toBeLessThan(full);
    dock.turn(3);
    // What it costs, with everything on it.
    expect(draws(dock.root)).toBeLessThanOrEqual(7);
    for (const piece of pieceIds) {
      dock.set({ piece, laid: 0.5, kit: 1, runs: true });
      expect(corners(dock.root), piece).toBeLessThan(13_500);
    }
    dock.dispose();
  });
  it('touches neither the rig nor the tug, and stays on the pad', () => {
    // The floor with what stands low on it, and the gantry over the bed.
    const [x, y, z] = DOCK_AT, low = new Box3(new Vector3(x - DOCK.x, y - DOCK.y, 0), new Vector3(x + DOCK.x, y + DOCK.y, z + 5)), tall = new Box3(new Vector3(x + BED[0] - 4.5, y + BED[1] - 4.9, 0), new Vector3(x + BED[0] + 4.5, y + BED[1] + 4.9, z + DOCK.high + 1));
    const meets = (box: Box3) => box.intersectsBox(low) || box.intersectsBox(tall);
    expect(Math.hypot(low.min.x, Math.max(-low.min.y, low.max.y))).toBeLessThan(PAD + 1.5);
    for (const part of makeRig().root.children) if (part.name !== 'Rig stays') expect(meets(new Box3().setFromObject(part)), part.name).toBe(false);
    // The house with the machines, the pods in store, and a stay from the tower over each corner of the pad.
    expect(meets(new Box3(new Vector3(-19.5, 6, 0), new Vector3(-10.5, 12, 7)))).toBe(false);
    const pods = makePods(0x888888);
    pods.count = pods.instanceMatrix.count;
    pods.computeBoundingBox();
    expect(pods.boundingBox!.max.x).toBeLessThan(0);
    expect(meets(pods.boundingBox!)).toBe(false);
    for (const s of [-1, 1]) for (let t = 0; t <= 1; t += 0.02) {
      const p = new Vector3(-2.4 - 15.6 * t, s * (2.4 + 14.6 * t), 33 * (1 - t) + 0.6);
      expect(low.containsPoint(p) || tall.containsPoint(p), 'stay ' + s + ' at ' + t).toBe(false);
    }
    // She comes in over this side.
    const tug = makeTug(0x888888);
    for (let away = 0; away < 0.5; away += 0.01) {
      tug.root.position.set(2 - 130 * away, -21 + 45 * away, 0.1 + 95 * away + 5 * Math.sin(Math.PI * Math.min(1, away * 3)));
      tug.root.rotation.set(0, 0.35 * Math.min(1, away * 4), 0.1 + 0.25 * Math.min(1, away * 3));
      expect(meets(new Box3().setFromObject(tug.root)), 'away ' + away.toFixed(2)).toBe(false);
    }
  });
  it('comes and goes with the order of a base', () => {
    const rock = regionIds.slice(0, 4).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!).find((r) => r.solid && r.metres >= 350)!;
    const bare = rockForm(rock), on = plots(bare, rock.metres), base = makeBase(terraced(bare, on), on, roomScale(rock.metres));
    const look = { name: 'Anvil Row', bays: [{ id: 'workshop', plot: 1, state: 'runs' as const, share: 1 }], people: 0, town: false }, there = () => base.root.children.some((o) => o.name === 'Cradle');
    base.set(look);
    expect(there()).toBe(false);
    base.set({ ...look, order: { piece: 'pump', laid: 0.4, kit: 1, runs: true } });
    expect(there()).toBe(true);
    base.turn(12, new Vector3(0, 0, 1), 1, false);
    base.set(look);
    expect(there()).toBe(false);
    base.dispose();
  });
});
