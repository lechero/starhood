import { floor, hall, lift, parts, roof } from './ship';

// Where each craft stands in the gallery. It takes any number of craft of any
// size: nothing here knows one by name. Plain data, in the meters of ship.ts.

/** A craft as built: her size, and where her own origin lies in it. */
export type Measure = {
  length: number;
  span: number;
  height: number;
  /** Her lowest point under her origin, and her middle ahead of it. */
  foot: number;
  middle: number;
};
export type Stand = {
  id: string;
  x: number;
  y: number;
  /** A turntable of this radius, or a fixed berth when she is too long to turn there. */
  turns: boolean;
  radius: number;
  /** Half of her floor along the hall and across it. */
  half: [along: number, across: number];
  /** Which side of the aisle. 0 heads the hall. */
  side: -1 | 0 | 1;
  /** Free deck beside her for the weapons crew and their modules, where the hall is wide enough. Nothing else is put there. */
  bench?: { x: number; y: number; length: number; width: number };
};
export type Gallery = {
  stands: Stand[];
  /** The clear way down the middle. */
  aisle: number;
  /** The blast door that closes the hall behind the last stand. */
  aft: number;
  length: number;
};

/** Room between a wing tip and whatever it passes, and between two stands. */
export const clear = 6;
const between = 5,
  rim = 2.5;
/** How high a stand carries a craft over the floor. */
export const plinth = 1.6;
/** A stand can lift her this far, so that the doors in her belly can be seen from below. */
export const raise = (m: Measure) => Math.max(0, Math.min(9, roof - floor - 6 - plinth - m.height));

export function arrange(craft: readonly { id: string; m: Measure }[]): Gallery {
  const turning = (m: Measure) => Math.hypot(m.length, m.span) / 2 + rim;
  const aisle = Math.max(44, ...craft.map(({ m }) => m.span + 2 * clear));
  const deep = (hall.width - aisle) / 2;
  // Small ones nearest the door, so that none hides another. The largest heads the hall.
  const order = [...craft].sort((a, b) => turning(a.m) - turning(b.m));
  const head = order.pop();
  const ends = { [-1]: parts.gallery.fore - between, [1]: parts.gallery.fore - between };
  const place = (id: string, m: Measure, side: -1 | 0 | 1, room: number, fore: number): Stand => {
    const radius = turning(m),
      turns = 2 * radius <= room;
    const half: [number, number] = turns ? [radius, radius] : [m.length / 2 + 3, m.span / 2 + 3];
    const x = fore - half[0],
      y = side * (aisle / 2 + half[1]);
    const wide = Math.min(14, hall.width / 2 - Math.abs(y) - half[1] - 2);
    return {
      id,
      x,
      y,
      turns,
      radius,
      half,
      side,
      bench:
        wide < 6
          ? undefined
          : {
              x,
              y: (side || 1) * (Math.abs(y) + half[1] + wide / 2),
              length: Math.min(40, 1.4 * half[0]),
              width: wide - 2,
            },
    };
  };
  const stands = order.map(({ id, m }) => {
    const side = ends[1] >= ends[-1] ? 1 : -1;
    const stand = place(id, m, side, deep, ends[side]);
    ends[side] = stand.x - stand.half[0] - between;
    return stand;
  });
  let aft = Math.min(ends[1], ends[-1]);
  if (head) {
    const stand = place(head.id, head.m, 0, hall.width - 24, aft);
    stands.push(stand);
    aft = stand.x - stand.half[0] - between;
  }
  aft -= 20;
  return { stands, aisle, aft, length: parts.gallery.fore - aft };
}

/** A box on the floor: aft, fore, starboard, port. */
export type Box = [x0: number, x1: number, y0: number, y1: number];
export const floorOf = ({ x, y, half: [a, b] }: Stand): Box => [x - a, x + a, y - b, y + b];
/** What a craft sweeps on her way from her stand to the lift, nose to the bow all the way. */
export function ways({ x, y }: Stand, m: Measure): Record<'slide' | 'roll' | 'lift', Box> {
  const a = m.length / 2,
    b = m.span / 2;
  return {
    slide: [x - a, x + a, Math.min(y, 0) - b, Math.max(y, 0) + b],
    roll: [x - a, lift.x + a, -b, b],
    lift: [lift.x - a, lift.x + a, -b, b],
  };
}
export const overlap = (a: Box, b: Box) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
