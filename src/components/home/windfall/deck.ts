import { Group, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';

import { parked, placeArmPart, type ArmPart } from '~/engine/classes/magpie-arm';
import { podMiddle } from '~/engine/classes/magpie-cargo';
import { shapeOf } from '../plain-shape';
import type { ShipParts } from './build';
import { SCALE, SEATS, type SeatName } from './points';

// Windfall put together from the parts of the yard, as she flies in the film.

/** From hull units and the yard's axes to her frame here. */
const turned = ([x, y, z]: readonly [number, number, number], to = new Vector3()) =>
  to.set(-y * SCALE, z * SCALE, -x * SCALE);
/** The middle of a pod in one of her racks. */
export const seatAt = (seat: SeatName) => turned(podMiddle(SEATS[seat]));

/** All of her in one group, with her arm folded and her racks full. */
export function assemble(parts: ShipParts, material: Material) {
  const root = new Group(),
    shapes: BufferGeometry[] = [];
  const piece = (shape: BufferGeometry) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const made = (part: ShipParts['hull']) => {
    const shape = shapeOf(part);
    shapes.push(shape);
    return shape;
  };
  piece(made(parts.hull));
  piece(made(parts.load));
  const at = new Vector3(),
    turn = new Quaternion();
  for (const part of Object.keys(parts.arm) as ArmPart[]) {
    const mesh = piece(made(parts.arm[part]));
    placeArmPart(part, parked, at, turn);
    turned([at.x, at.y, at.z], mesh.position);
    mesh.quaternion.set(-turn.y, turn.z, -turn.x, turn.w);
  }
  const pod = made(parts.pod);
  for (const seat of Object.keys(SEATS) as SeatName[]) piece(pod).position.copy(seatAt(seat));
  return {
    root,
    lamps: parts.lamps,
    dispose() {
      for (const shape of shapes) shape.dispose();
    },
  };
}
export type Ship = ReturnType<typeof assemble>;
