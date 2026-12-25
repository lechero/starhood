// What fits inside what, from real sizes in metres. A dock is a room with a
// door, so a ship goes in when she is smaller than it on every axis with
// space to spare. A hangar is filled in rows.
export type Room = readonly [length: number, beam: number, height: number];

/** Metres a hull needs on one axis: a tenth more than herself, and at least 5 m each side. */
export const berth = (metres: number) => Math.max(metres * 1.1, metres + 10);
/** Why a ship cannot use a dock, or ''. */
export function dockIssue(room: Room, ship: Room): string {
  const axis = ship.findIndex((metres, i) => berth(metres) > room[i]);
  if (axis < 0) return '';
  const word = ['long', 'wide', 'high'][axis];
  return `The dock is ${room[axis]} m ${word}. She needs ${Math.ceil(berth(ship[axis]))} m.`;
}

/** Metres left free round every craft on a hangar floor. */
const GAP = 1;
/** How many craft stand on a floor in rows. Pass the folded width for wings that fold. */
export function parked(room: Room, craft: Room): number {
  if (craft[2] + GAP > room[2]) return 0;
  return Math.floor(room[0] / (craft[0] + GAP)) * Math.floor(room[1] / (craft[1] + GAP));
}
