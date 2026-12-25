import type { Vec3 } from '../lib/astro/kepler';
import type { Bay } from './exforce/docking';

// The bays of the ships of library.ts, written down the way a builder writes
// her doors: in metres from the bow, out from the keel line and up. This is
// plain data, so the page can read it without three.js.

const sides = [1, -1] as const;
const word = (side: number) => (side > 0 ? 'Port' : 'Starboard');
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const lower = (name: string) => name[0].toLowerCase() + name.slice(1);
const spread = (n: number, step: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
/** A place in the units of the hull. */
const spot = (metres: number, s: number, y: number, z: number): Vec3 => [
  200 - (s * 400) / metres,
  (y * 400) / metres,
  (z * 400) / metres,
];

/** A hangar with a door in each flank. The craft stand side by side with their
 * noses to the door. They back in over the sill and set down. */
export type Hangar = {
  name: string;
  /** The middle of the door: how far from the bow and from the keel line. */
  s: number;
  y: number;
  /** The height of the floor. */
  floor: number;
  /** What is free along the hull and up. */
  wide: number;
  high: number;
  /** The free floor, from this far inside the door to this far. */
  deep: readonly [from: number, to: number];
  /** How high they come in over the floor, clear of the frame. */
  sill?: number;
  /** Landing places side by side. */
  places?: number;
  sides?: readonly (1 | -1)[];
  /** How far the door looks up, in degrees, and the floor with it. The hall
   * then turns about the point that `y` and `z` give. */
  tilt?: number;
  z?: number;
};
export function hangar(
  metres: number,
  { name, s, y, floor, wide, high, deep, sill = 1, places = 1, sides: doors = sides, tilt = 0, z = 0 }: Hangar,
): Bay[] {
  const each = wide / places,
    long = (deep[1] - deep[0]) / 2,
    middle = -(deep[0] + deep[1]) / 2;
  const [c, d] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
  return doors.flatMap((side) =>
    spread(places, each).map((off, i): Bay => {
      // From the middle of the door: out through it, and up over the floor.
      const at = (out: number, up: number) => {
        const h = floor + up - z;
        return spot(metres, s + off, side * (y + out * c - h * d), z + out * d + h * c);
      };
      const full = `${word(side)} ${lower(name)}${places > 1 ? `, place ${i + 1}` : ''}`;
      return {
        id: slug(full),
        name: full,
        kind: 'pad',
        at: at(middle, 0),
        out: [0, side * -d, c],
        ahead: [0, side * c, d],
        room: { fore: long, aft: long, half: each / 2, clear: 0, height: high - sill },
        lane: [at(8 * long + 60, sill), at(middle, sill)],
      };
    }),
  );
}

/** A dock for one ship behind a door in the flank. A clamp on its floor holds
 * her by the belly. */
export type Dock = {
  name: string;
  /** The middle of the door. Port is over 0. */
  s: number;
  y: number;
  z: number;
  /** What is free: along the hull, up, and in from the door. */
  wide: number;
  high: number;
  deep: number;
  /** She lies with her bow to the door, or along the hull of her host. */
  bow: 'out' | 'ahead';
  /** How high the clamp stands over the floor, and how far it runs out from
   * there. It is let into the floor, so that a ship on her way in passes over it. */
  foot?: number;
  reach?: number;
};
export function dock(metres: number, { name, s, y, z, wide, high, deep, bow, foot = 2, reach = 24 }: Dock): Bay {
  const side = Math.sign(y),
    face = z - high / 2 + foot;
  const [long, across] = bow === 'out' ? [deep, wide] : [wide, deep];
  return {
    id: slug(name),
    name,
    kind: 'clamp',
    at: spot(metres, s, y - (side * deep) / 2, face),
    out: [0, 0, 1],
    ahead: bow === 'out' ? [0, side, 0] : [1, 0, 0],
    room: { fore: long / 2, aft: long / 2, half: across / 2, clear: foot, height: high - foot },
    reach,
    lane: [spot(metres, s, y + side * (deep / 2 + 1.5 * Math.max(wide, deep) + 100), face)],
  };
}

/** The hangar behind a mouth that `room` in black-ship/navy-kit.ts draws, from
 * the same figures. A line of light runs round the inside of its frame, and
 * whoever comes in has to clear it. */
type Mouth = { s: number; y: number; z: number; w: number; h: number; deep: number; rim: number };
export function fieldHangar(
  metres: number,
  { s, y, z, w, h, deep, rim }: Mouth,
  { name = 'Hangar', places = 1, from = rim + 0.2, sill, sides: doors }: Partial<Pick<Hangar, 'name' | 'places' | 'sill' | 'sides'>> & { from?: number } = {},
) {
  const line = Math.max((0.5 * metres) / 400, 0.035 * h) + 0.1;
  return hangar(metres, {
    name,
    s,
    y,
    floor: z - h / 2,
    wide: w - 2 * line,
    high: h - line,
    deep: [from, deep - 0.2],
    sill: sill ?? line,
    places,
    sides: doors,
  });
}

/** The hall behind a mouth that `dockMouth` in new-species/us-kit.ts draws,
 * from the same figures in metres. The leaves of its door stand in the sides of
 * the opening, its frame lies on the floor and two lamps hang from the roof. */
type Hall = Omit<Mouth, 'rim'>;
const freeIn = ({ s, y, z, w, h, deep }: Hall) => {
  const t = 0.12 * Math.min(w, h);
  return {
    s,
    y,
    wide: 0.86 * w - 0.02,
    floor: z - h / 2 + 0.07 * t,
    high: h - 0.39 * t,
    deep: [t + 0.1, deep - 0.06 * t - 0.1] as const,
  };
};
export const kitHangar = (
  metres: number,
  { tilt, ...hall }: Hall & Pick<Hangar, 'tilt'>,
  { name = 'Hangar', ...more }: Partial<Pick<Hangar, 'name' | 'places' | 'high' | 'sides'>> = {},
) => hangar(metres, { name, ...freeIn(hall), z: hall.z, tilt, sill: 0.1, ...more });
/** `y` is over 0 to port. */
export function kitDock(metres: number, hall: Hall, name: string, bow: Dock['bow']): Bay {
  const { wide, floor, high, deep } = freeIn(hall);
  return dock(metres, { name, s: hall.s, y: hall.y, z: floor + high / 2, wide, high, deep: deep[1], bow });
}
