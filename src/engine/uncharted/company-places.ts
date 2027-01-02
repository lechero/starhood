import type { Arm } from '../../lib/flight/ship-docking';
import { armContacts } from '../docking';
import type { P } from '../station-kit';

// Where the ships of the company lie at a station, how they come in and how
// they leave. Metres, in the frame of the station: Windfall at the middle with
// her bow along +x, the station along +y, and up is +z.
//
// A small one takes an arm of the pier that is free. The others stand off where the
// captain sees them, each on a lane of her own. She comes in along it stern
// first, for that is how she brakes, and leaves along it under the same engine:
// so she never turns, and no lane crosses another. `company-places.test.ts`
// holds the lanes against everything else that flies or stands there.

export interface Place {
  /** Her stern, or for an arm the clamp at its end. */
  at: P;
  arm?: Arm;
  /** For an arm: where she stops abreast of it, before she slides in. */
  abreast?: P;
  /** Room for a ship that no other lane holds, with a ring or a full set of masts. Nobody else lies there. */
  vast?: true;
}
const clamp = (arm: Arm, abreast: [y: number, z: number]): Place => ({ at: armContacts[arm], arm, abreast: [armContacts[arm][0], ...abreast] });
/** The first arm is Windfall's, also while she is away. */
export const piers: readonly Place[] = [
  clamp('arm-c', [-80, 76]),
  clamp('arm-d', [-150, -190]),
  clamp('arm-b', [-270, -190]),
];
/** Which way the captain looks at Windfall: along the station or away from it, and down or up. */
export type Gaze = 'low' | 'high' | 'lee' | 'under';
export const gazeOf = (_x: number, y: number, z: number): Gaze => (y > 0 ? (z > 0 ? 'high' : 'low') : z > 0 ? 'under' : 'lee');
/** Her stern, and not her middle: so a small one lies as near as a large one. */
const stern = (...list: P[]): Place[] => list.map((at) => ({ at }));
/** Clear of everything wherever we are, and far enough off for the largest. */
const far = stern([620, -280, 15], [1030, 400, -100], [1090, 420, -400], [1030, 400, 210], [1240, 640, -250], [1240, 640, 60], [1140, 400, 520], [1350, 640, -560], [1350, 660, 370], [1410, 420, -700]);
/** For the very largest, clear at every port and every way station: on the side of the station, and on the other side of Windfall. */
const vast = (list: P[], up: 1 | -1): Place[] => [...list].sort((a, b) => Number(b[2] * up >= 0) - Number(a[2] * up >= 0)).map((at) => ({ at, vast: true }));
const ahead: P[] = [[80, 240, 420], [800, 300, -180], [800, 240, 120], [80, 240, 720], [800, 600, -180], [400, 720, -600], [400, 720, 600], [800, 240, -600], [80, 240, 1020], [800, 660, 180]];
const behind: P[] = [[400, -360, 60], [80, -660, -660], [80, -240, 480], [80, -240, 780], [400, -540, 480], [80, -540, 780], [80, -960, -60], [400, -840, 480], [80, -480, -960], [80, -240, 1080]];
/**
 * The roadstead behind her as the captain sees it, the best place first. At a
 * balance point more flies about than at a port. Some of these lanes cross:
 * `apart` says which, and never two of those are in use.
 */
export const roads: Record<'port' | 'way', Record<Gaze, readonly Place[]>> = {
  port: {
    low: [...stern([110, 300, -500], [410, 500, -250], [80, 300, -800], [390, 800, -600], [800, 250, -300], [170, 800, -850], [-200, 550, -800]), ...far, ...vast(ahead, -1)],
    high: [...stern([80, 250, 400], [-80, 500, 450], [160, 550, 650], [410, 500, 200], [380, 800, 600], [630, 550, -100]), ...far, ...vast(ahead, 1)],
    lee: [...stern([80, -400, -650], [120, -500, -100], [80, -650, -650], [-160, -350, -850], [80, -600, -850], [80, -900, -650], [80, -1000, -250]), ...far, ...vast(behind, -1)],
    under: [...stern([-200, -100, 500], [80, -350, 500], [-160, -250, 700], [40, -600, 450], [80, -500, 700], [40, -850, 300]), ...far, ...vast(behind, 1)],
  },
  way: {
    low: [...stern([800, 300, -200], [80, 300, -800], [790, 200, -550], [390, 800, -600], [890, 450, -400]), ...far, ...vast(ahead, -1)],
    high: [...stern([80, 250, 400], [520, 350, 600], [250, 700, 650], [860, 500, 150], [830, 500, -50]), ...far, ...vast(ahead, 1)],
    lee: [...stern([80, -650, -650], [80, -550, -850], [80, -900, -650], [80, -800, -850]), ...far, ...vast(behind, -1)],
    under: [...stern([-200, -100, 500], [80, -350, 500], [-160, -250, 700], [40, -800, 350], [80, -500, 700]), ...far, ...vast(behind, 1)],
  },
};
/**
 * Off a rock they lie behind it, as one sees it from the side of its doors, and
 * over the edge of the ground the works stand on. `back` is how far the rock and
 * all that stands on it reach that way.
 */
export function roadsOff({ half, top }: { half: P; top: number }, back: number): Place[] {
  const wide = half[0], y = Math.max(back, half[1] * 1.2) + 150;
  return [...stern(
    [110, y, top + 90], [wide * 0.8 + 30, y, top - 70], [-0.9 * wide - 280, y + 230, top + 20], [wide * 0.5, y, top - 210],
    [-0.8 * wide - 260, y + 230, top + 160], [-0.9 * wide - 280, y + 230, top - 120], [wide, y + 460, top + 60], [-wide - 300, y + 460, top - 80],
    [wide * 0.3, y + 460, top + 200], [wide * 0.7, y, top + 210], [-wide, y + 690, top], [wide, y + 690, top + 140],
  ), ...vast([
    [110, y + 30, top + 140], [-0.9 * wide - 280, y + 290, top + 60], [wide * 0.5, y + 290, top + 360], [110, y + 30, top + 440], [110, y + 30, top - 160],
    [-wide - 300, y + 550, top + 140], [wide * 0.5, y + 550, top + 440], [wide, y + 550, top - 160], [-0.9 * wide - 280, y + 290, top - 240], [wide, y + 810, top + 140],
  ], 1)];
}
/** What fits a lane of the roads: length, beam and depth. Whoever is larger gets one of the vast places, and those hold this much. */
export const LANE_HOLDS = [460, 190, 114] as const, VAST_HOLDS = [540, 240, 270] as const;
export const isVast = (long: number, beam: number, deep: number) => long > LANE_HOLDS[0] || beam > LANE_HOLDS[1] || deep > LANE_HOLDS[2];
/** Half the room a lane needs to both sides, and up and down: that of what fits it, and some way between. */
const roomOf = ({ vast }: Place) => (vast ? ([130, 146] as const) : ([105, 66.5] as const));
export function apart(a: Place, b: Place) {
  if (a.arm || b.arm) return a !== b && a.arm !== b.arm;
  const p = roomOf(a), q = roomOf(b);
  return Math.abs(a.at[1] - b.at[1]) >= p[0] + q[0] || Math.abs(a.at[2] - b.at[2]) >= p[1] + q[1];
}
/** The largest hull an arm holds: her length, her beam and her depth. */
export const ARM_HOLDS = [130, 60, 36] as const;
export const fitsArm = (long: number, beam: number, deep: number) => long <= ARM_HOLDS[0] && beam <= ARM_HOLDS[1] && deep <= ARM_HOLDS[2];

/** Where the eye has room to see her off: at the third arm a mast stands before her, and the largest fill the picture by themselves. */
export const seenOffAt = (place: Place) => place.arm !== 'arm-b' && !place.vast;

/** How far out a ship is when she is first seen, and last. */
export const SIGHT = 9000;
/** The share of her way in that she needs for the last metres to an arm. */
const SLIDE = 0.3;
const smooth = (t: number) => t * t * (3 - 2 * t);
/**
 * Where a ship is on her way: `out` is 0 at her berth and 1 where she is lost to
 * sight. Both ways she keeps one thrust, so her speed is nought at the berth.
 * Gives how far she is from her place, and how bright her engine burns.
 */
export function wayOut({ at, abreast }: Place, out: number, reach = SIGHT, to: { off: P; burn: number } = { off: [0, 0, 0], burn: 0 }) {
  const along = abreast ? Math.max(0, out - SLIDE) / (1 - SLIDE) : out;
  const aside = abreast ? smooth(Math.min(1, out / SLIDE)) : 0;
  to.off[0] = reach * along * along;
  to.off[1] = abreast ? (abreast[1] - at[1]) * aside : 0;
  to.off[2] = abreast ? (abreast[2] - at[2]) * aside : 0;
  // The last hundred metres she does on her thrusters.
  to.burn = Math.max(0, Math.min(1, (along - 0.07) / 0.08));
  return to;
}

/** Seconds on the ship's clock that a ship is in sight on her way when the clock keeps time, and real seconds when it runs fast. */
export const PLAIN = 150, FAST = 8;
export interface Comer {
  id: string;
  due?: number;
  left?: number;
  tow?: boolean;
}
export interface Passage {
  way: 'in' | 'lies' | 'out';
  /** 0 at her berth, 1 out of sight. */
  out: number;
  /** How far out she is first seen. */
  reach: number;
  span: number;
}
/**
 * Keeps who is where on her way. She is at her berth at the very second she is
 * due, and lets go at the second she casts off. How long before and after she is
 * in sight follows from how fast the clock runs: nobody could see a minute of it
 * while a day goes by in one.
 */
export function passages() {
  const on = new Map<string, Passage>(), gone = new Map<string, number>();
  let last: number | undefined, rate = 0;
  return {
    on,
    /** Real seconds from her berth out of sight, at the pace the clock has now. */
    get seconds() { return rate > 0 ? Math.max(PLAIN, rate * FAST) / rate : PLAIN; },
    forget() {
      on.clear();
      gone.clear();
      last = undefined;
      rate = 0;
    },
    /** `dt`: real seconds since the last time. `still`: nothing moves, and a ship is here or she is not. */
    step(list: readonly Comer[], clock: number, dt: number, still = false) {
      const fresh = last === undefined, passed = fresh ? 0 : clock - last!;
      last = clock;
      // Back in time is another game, or another day of this one.
      if (passed < 0) {
        on.clear();
        gone.clear();
      }
      if (dt > 0) {
        const runs = Math.max(0, passed) / dt;
        rate = runs > rate ? runs : rate + (runs - rate) * (1 - Math.exp(-3 * dt));
      }
      const span = Math.max(PLAIN, rate * FAST);
      for (const id of on.keys()) if (!list.some((ship) => ship.id === id)) on.delete(id);
      for (const ship of list) {
        const before = on.get(ship.id);
        if (ship.left !== undefined && clock >= ship.left) {
          if (gone.get(ship.id) === ship.left) continue;
          // A skip that ends while she is leaving does not leave her hanging there: that was hours ago.
          const out = before?.way === 'out' ? before.out + Math.max(Math.max(0, passed) / span, before.span > PLAIN ? dt / FAST : 0) : (clock - ship.left) / span;
          if (still || out >= 1) {
            on.delete(ship.id);
            gone.set(ship.id, ship.left);
          } else on.set(ship.id, { way: 'out', out, reach: SIGHT, span: Math.max(span, before?.way === 'out' ? before.span : 0) });
        } else if (ship.due !== undefined && clock < ship.due) {
          const to = ship.due - clock;
          if (ship.tow || still) on.delete(ship.id);
          else if (before?.way === 'in' && to <= before.span) before.out = to / before.span;
          else if (to < span) {
            // The clock has leapt, and she is nearer than where she should have come in sight: she starts closer by.
            const from = fresh ? span : to;
            on.set(ship.id, { way: 'in', out: to / from, reach: SIGHT * Math.max(0.12, from / span), span: from });
          } else on.delete(ship.id);
        } else on.set(ship.id, { way: 'lies', out: 0, reach: SIGHT, span });
      }
      return on;
    },
  };
}
