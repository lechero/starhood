import { Group, Matrix4, Mesh, type Material } from 'three';

import { Kit, paint } from './kit';

// What Windfall lies on at the dock: two trestles that stand on the pier. Each
// has a head that rides on a ram, with a pair of jaws that hold her by the
// bearers of her racks. The jaws open and the heads sink when she leaves.

/** Half the depth of a trestle, from the side that faces the reader to the one behind. */
const HALF = 40;

function stand(high: number) {
  const kit = new Kit(1),
    top = high - 34;
  for (const s of [1, -1]) {
    // The legs lean in towards the top.
    for (const side of [1, -1])
      kit.prism(
        [
          [side * 34 - 6, 6],
          [side * 34 + 6, 6],
          [side * 15 + 4.5, top],
          [side * 15 - 4.5, top],
        ],
        s * HALF - 5,
        s * HALF + 5,
        paint.ivory,
      );
    const wide = (y: number) => 34 - (19 * (y - 6)) / (top - 6);
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const y0 = 10 + ((top - 14) * i) / steps,
        y1 = 10 + ((top - 14) * (i + 1)) / steps,
        z = s * (HALF + 1);
      kit.rod([-wide(y0), y0, z], [wide(y1), y1, z], 2.4, paint.steel);
      kit.rod([wide(y0), y0, z], [-wide(y1), y1, z], 2.4, paint.steel);
      if (i) kit.box([0, y0, s * HALF], [wide(y0) * 2 + 8, 5, 12], paint.pale);
    }
    kit.box([0, 3, s * HALF], [88, 7, 20], paint.steel);
    for (const x of [-36, 36]) kit.drum([x, 7.5, s * HALF], 'y', 3, 3, paint.pitch, 0, 3, 8);
    kit.box([0, top + 2, s * HALF], [44, 9, 14], paint.orange);
    kit.box([0, top + 2, s * (HALF + 7.5)], [16, 3, 1.4], paint.lamp, 1);
  }
  for (const x of [-15, 15]) kit.box([x, top + 2, 0], [8, 7, HALF * 2], paint.steel);
  // The outside of the ram, with its pump at the foot.
  kit.drum([0, top * 0.5 + 6, 0], 'y', 11, top, paint.pale);
  kit.drum([0, top + 6, 0], 'y', 13.5, 8, paint.dark);
  kit.box([0, 18, 22], [30, 30, 22], paint.rust);
  kit.box([-6, 24, 33.6], [10, 5, 1.2], paint.ice, 1);
  kit.hose(
    [
      [12, 30, 26],
      [24, 40, 30],
      [22, top * 0.7, 18],
      [11, top * 0.84, 6],
    ],
    1.8,
    paint.pitch,
  );
  return kit.build();
}

function head() {
  const kit = new Kit(1);
  kit.drum([0, -36, 0], 'y', 7, 62, paint.rod);
  kit.box([0, -8, 0], [30, 9, 34], paint.dark);
  kit.box([0, -2.5, 0], [44, 6, HALF * 2 + 14], paint.steel);
  for (const s of [1, -1]) {
    kit.box([0, -2.5, s * (HALF + 8)], [34, 11, 5], paint.orange);
    for (const x of [-12, 12]) kit.box([x, -2.5, s * (HALF + 11)], [4, 4, 1.2], paint.lamp, 1);
  }
  return kit.build();
}

function jaw() {
  const kit = new Kit(1);
  kit.box([0, 7, 2], [24, 18, 5], paint.orange);
  kit.box([0, 15, -2], [24, 5, 10], paint.dark);
  for (const x of [-9, 9]) kit.box([x, 2, 5], [4, 14, 4], paint.pitch);
  kit.box([0, 7, 5], [6, 4, 1.4], paint.ice, 1);
  return kit.build();
}

/** A trestle of this height, with its foot at the middle of its group. */
export function createTrestle(high: number, material: Material) {
  const root = new Group(),
    lift = new Group();
  const shapes = [stand(high), head(), jaw()];
  const add = (to: Group, k: number) => {
    const mesh = new Mesh(shapes[k], material);
    mesh.frustumCulled = false;
    to.add(mesh);
    return mesh;
  };
  add(root, 0);
  add(lift, 1);
  root.add(lift);
  const jaws = [1, -1].map((side) => {
    const hinge = new Group();
    hinge.position.set(0, -2, side * (HALF + 6));
    const mesh = add(hinge, 2);
    if (side < 0) mesh.applyMatrix4(new Matrix4().makeRotationY(Math.PI));
    lift.add(hinge);
    return { side, hinge };
  });
  return {
    root,
    /** 0 holds her, and at 1 the jaws are open and the head is down. */
    open(amount: number) {
      for (const { side, hinge } of jaws) hinge.rotation.x = side * Math.min(1, amount * 2.2) * 1.15;
      lift.position.y = high - 30 * Math.max(0, amount * 1.5 - 0.5);
    },
    dispose() {
      for (const shape of shapes) shape.dispose();
    },
  };
}
