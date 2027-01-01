// Where the pods of the ring stand. The ship's key is its lowest point, at six
// o'clock, and every pod comes out of it: one on the left goes round clockwise
// and one on the right the other way, so none crosses another. All angles are
// in degrees, and a place is told from the top of the ring.

/** Pods that stand on the ring at once. What is left over is a turn further. */
export const SEATS = 8;
/** As far down as a pod stands. Below it are the round keys, and the ship's key. */
export const REACH = 103;
/** The widest step between two pods: a few of them stay together at the top. */
const STEP = 47;
/** The round keys on either side of the ship's key, from there upwards. */
const SIDES = [155, 130];

export interface Seat {
  /** From the top of the ring, clockwise. */
  turn: number;
  /** The way there from the ship's key. */
  sweep: number;
  /** Who leaves first: the pod with the longest way. */
  order: number;
}

const seat = (turn: number, order: number): Seat => ({ turn, sweep: turn <= 0 ? 180 + turn : turn - 180, order });

/** Evenly along the top of the ring, left to right. */
export function seatsFor(count: number): Seat[] {
  const step = count > 1 ? Math.min(STEP, (2 * REACH) / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => {
    const turn = (i - (count - 1) / 2) * step;
    return seat(turn, Math.round(Math.abs(i - (count - 1) / 2)));
  });
}

/** A round key, counted from the ship's key upwards. */
export const sideSeat = (side: 'left' | 'right', index: number): Seat =>
  seat((side === 'left' ? -1 : 1) * SIDES[Math.min(index, SIDES.length - 1)], 4 - index);

/** The items of one turn of the ring, and how many turns there are. */
export function leafOf<T>(items: readonly T[], leaf: number): { items: readonly T[]; leaves: number; rest: number } {
  if (items.length <= SEATS) return { items, leaves: 1, rest: 0 };
  const each = SEATS - 1, leaves = Math.ceil(items.length / each), at = leaf % leaves;
  return { items: items.slice(at * each, (at + 1) * each), leaves, rest: items.length - Math.min(items.length, (at + 1) * each) };
}

/** The next list in the order of the last. What is shown stays where it stands, and what is new comes after it. */
export function steady<T extends { key: string }>(last: readonly T[], next: readonly T[]): T[] {
  const at = new Map(last.map((item, i) => [item.key, i]));
  return [...next].sort((a, b) => (at.get(a.key) ?? at.size) - (at.get(b.key) ?? at.size));
}
