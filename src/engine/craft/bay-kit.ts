import { Matrix4 } from 'three';
import { HullBuilder, black } from '../aurora/mesh';
import { level } from '../aurora/surfaces';
import { leafFace, leafPlain, leafPose, leafWidth, leavesOf, type LeafPose } from './bays/doors';
import { bayFrame, roomOf } from './bays/frame';
import type { WeaponBay } from './types';

// The one way a hull and her weapons bays meet. A hull shuts a bay with
// `shutDoors`, so a craft on a chart or in a parked row needs nothing more.
// With `openBays` she leaves the doors off and the skin open, and what moves
// is built in bays/: the room, its doors and the modules inside. The shut
// doors here are the moving ones at rest, so nobody sees the one become the
// other. docs/craft/weapons-bays.md is the guide.

/** The place of a leaf in the space of the bay. */
export const leafMatrix = ({ side, y, z, turn }: LeafPose) => {
  const place = new Matrix4().makeRotationX(turn).setPosition(0, y, z);
  return side > 0 ? place : place.multiply(new Matrix4().makeRotationZ(Math.PI));
};

/** Shut doors, flush with the skin: the leaves, the seams between them and a dark joint round the edge. In a parked row they are plain. */
export function shutDoors(b: HullBuilder, bay: WeaponBay) {
  const room = roomOf(bay),
    frame = bayFrame(bay);
  const joint = new HullBuilder();
  joint.box(0, 0, -0.01, room.l + 0.1, room.w + 0.1, 0.032, black);
  b.graft(joint, frame);
  const leaf = new HullBuilder();
  const wide = leafWidth(bay.doors, room);
  if (level() < 0.6) leafPlain(leaf, room, wide, bay.paint);
  else leafFace(leaf, room, wide, bay.doors !== 'slide', bay.paint);
  for (const each of leavesOf(bay.doors))
    b.graft(leaf, frame.clone().multiply(leafMatrix(leafPose(bay.doors, room, each, 0))));
}
