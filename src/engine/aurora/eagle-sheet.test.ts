import { Box3, Mesh, MeshBasicMaterial, Vector3, type BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { onSheet } from '../craft/hulls/eagle-kit';
import { eagleGeometry, eagleParts, jets, makeEagle, sheet } from './eagles';

// Corners read off the author's drawing of the EDF fighter, both wings out.
// Each was solved through the camera of the drawing, from a pair of corners
// port and starboard or from one corner on a face of known height. They are
// thousandths aft of the nose, out to port and up from the thrust line. The
// solution itself is good to one or two parts in a hundred: docs/craft/eagle.md.
const corners: Record<string, Vec3> = {
  'nose tip': [0, 0, -44],
  'foot of the windscreen': [102, 0, 2],
  'canopy at the hoop': [204, 0, 26],
  'rear of the canopy': [300, 0, 35],
  'top of the spine': [600, 0, 41],
  'end of the cowl': [882, 0, 39],
  'lip of the nozzle': [937, 0, 33],
  'keel under the intakes': [210, 0, -99],
  'lowest keel': [520, 0, -111],
  'upper lip of the intake': [174, 84, -17],
  'chine at the front band': [270, 108, -16],
  'vent on top of the cheek': [308, 87, -11],
  'front of the wing slot': [411, 146, -19],
  'rear of the wing slot': [767, 242, -42],
  'rear corner of the inner wing': [832, 260, -46],
  'root of the flap': [945, 98, -14],
  'tip of the outer wing': [672, 402, -43],
  'root of the outer flap': [806, 253, -45],
  'front of the fin': [797, 80, -5],
  'foot of the rudder': [949, 84, -2],
  'front of the fin tip': [939, 137, 112],
  'rear of the fin tip': [1000, 138, 114],
  'inner corner of the tailplane': [1064, 82, -9],
  'outer corner of the tailplane': [1021, 173, -10],
  'tip of the tail panel': [1002, 161, -49],
};
const at = onSheet(sheet);
const nearest = (geometry: BufferGeometry, point: Vec3) => {
  const { array } = geometry.attributes.position,
    [x, y, z] = at(...point);
  let best = Infinity;
  for (let i = 0; i < array.length; i += 3)
    best = Math.min(best, Math.hypot(array[i] - x, array[i + 1] - y, array[i + 2] - z));
  return best / sheet.unit;
};

it('has every corner of the drawing where the sheet has it', () => {
  const hull = eagleGeometry();
  for (const [name, [s, y, z]] of Object.entries(corners))
    for (const side of y ? [1, -1] : [1]) expect(nearest(hull, [s, side * y, z]), name).toBeLessThan(10);
});

it('has the outline of the drawing: nothing stands past its corners', () => {
  const hull = eagleGeometry();
  hull.computeBoundingBox();
  const { min, max } = hull.boundingBox!,
    size = (v: number) => v / sheet.unit;
  // Nose to tail, tip to tip, and from the keel to the tips of the fins.
  expect(size(max.x - min.x)).toBeCloseTo(1064, 1);
  expect(size(max.y)).toBeGreaterThan(398);
  expect(size(max.y)).toBeLessThan(412);
  expect(size(max.z) - sheet.rise).toBeGreaterThan(108);
  expect(size(max.z) - sheet.rise).toBeLessThan(120);
  // The doors of the weapons bay stand a little proud of the keel.
  expect(size(min.z) - sheet.rise).toBeGreaterThan(-117);
});

it('draws her outer wings into the slots for space and lets them out only in air', () => {
  const { root, rig } = makeEagle(eagleParts(), new MeshBasicMaterial());
  const panels = root.children.slice(2, 6) as Mesh[];
  const reach = () => {
    root.updateMatrixWorld(true);
    const box = new Box3();
    for (const { geometry, matrixWorld } of panels) {
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++)
        box.expandByPoint(new Vector3().fromBufferAttribute(position, i).applyMatrix4(matrixWorld));
    }
    return box.max.y / sheet.unit;
  };
  rig(0, 1);
  // Inside the lip of the slot, as in the lower view of the sheet.
  expect(reach()).toBeLessThan(250);
  rig(0, 1, true);
  expect(reach()).toBeGreaterThan(395);
});

it('blows from the one nozzle the drawing has', () => {
  const [x, y, z] = jets.eagle.main;
  expect(y).toBe(0);
  const inside = eagleGeometry().attributes.position.array;
  let aft = Infinity;
  for (let i = 0; i < inside.length; i += 3)
    if (Math.hypot(inside[i + 1], inside[i + 2] - z) < 0.65) aft = Math.min(aft, inside[i]);
  expect(Math.abs(aft - x)).toBeLessThan(0.2);
});
