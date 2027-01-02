import type { WeaponBay } from '../types';
import { DEEP, leafPose, leafWidth, leavesOf, onLeaf } from './doors';
import type { Room } from './frame';

// The trapeze that brings a module out: two pairs of crossed legs between the
// roof of the room and a carriage. Both ends of a leg run on rails, so the
// module goes straight out and comes near neither end of the room.

/** Height of the carriage that a module stands on. */
export const CARRIAGE = 0.06;
/** How far outside the skin the foot of a module stands when it is out, in meters. */
export const CLEAR = 0.14;
const FOLDED = 0.12,
  STEEP = (66 * Math.PI) / 180;

/** The foot of the module out of the skin, in meters of the bay. Below zero it is in the room. */
export const footAt = ({ d }: Room, out: number) => {
  const stowed = CARRIAGE + FOLDED - d;
  return stowed + (CLEAR - stowed) * out;
};
/** What is left for a module between its carriage and the shut doors. */
export const headroom = ({ d }: Room) => d - CARRIAGE - FOLDED - 0.06;

export type Leg = { from: [x: number, z: number]; to: [x: number, z: number] };
/** The crossed legs of one side, forward pair first. */
export function legsAt(room: Room, out: number): Leg[] {
  const roof = -room.d,
    top = footAt(room, out) - CARRIAGE,
    long = (CLEAR - CARRIAGE - roof) / Math.sin(STEEP),
    half = Math.sqrt(long ** 2 - (top - roof) ** 2) / 2;
  return [1, -1].flatMap((end): Leg[] => {
    const x = end * room.l * 0.24;
    return [
      { from: [x - half, roof], to: [x + half, top] },
      { from: [x + half, roof], to: [x - half, top] },
    ];
  });
}

/** A rod between two points in the cross section of the bay, at one place along it. */
export type Ram = { x: number; from: [y: number, z: number]; to: [y: number, z: number] };
/** What moves the doors: a ram from the wall to a leaf, near each end of it. */
export function ramsAt(doors: WeaponBay['doors'], room: Room, open: number): Ram[] {
  const wide = leafWidth(doors, room),
    // A sliding leaf is held near its free edge, which never leaves the opening.
    hold = doors === 'slide' ? wide - 0.03 : doors === 'fold' ? 0.45 * wide : 0.2 * wide;
  return leavesOf(doors)
    .filter((leaf) => !leaf.panel)
    .flatMap((leaf) => {
      const to = onLeaf(leafPose(doors, room, leaf, open), hold, -DEEP + 0.01);
      return [-0.36, 0.36].map((x): Ram => ({ x: x * room.l, from: [leaf.side * (room.w / 2 - 0.06), -0.3], to }));
    });
}
