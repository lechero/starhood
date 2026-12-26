import type { Wing } from '../../lib/flight/aurora/grid';
import { wingName } from '../capitals';
import { apronSpots, parking, type ApronSpot } from './airframes';
import { sources, spec, type Tier } from './canon';
import type { WingState } from './sortie';

// How the wing is organised. The technical poster gives the complement and
// nothing else: 48 fighters. A reader on the author's forum counts two
// ready and twenty-four stowed in each alley from episode six, which is the
// two rows of twelve drawn here. No source we could reach names a squadron
// size, so the make-up below is a Starhood rule, tier E, and one place to
// change it: a flight is one craft per launch tube, a squadron is three
// flights, and the four squadrons share the stands from the tubes aft.
export const organisation = {
  tier: 'E' as Tier,
  source: sources.spec,
  alleys: 'https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/',
  complement: spec.fighters,
  flight: 4,
  squadrons: 4,
};
export const callSigns = ['Alpha', 'Bravo', 'Charlie', 'Delta'] as const;

export interface Seat {
  /** Index into parking(wing).stands. */
  stand: number;
  squadron: number;
  flight: number;
  /** Her number in the squadron, from 1. */
  number: number;
  side: number;
  /** 0 is the inner launch lane, 1 the outer. */
  lane: number;
  x: number;
  y: number;
  name: string;
}
export interface Squadron {
  index: number;
  call: (typeof callSigns)[number];
  name: string;
  flights: Seat[][];
  seats: Seat[];
}

// A flight is one column of stands: the inner and outer row of each bay,
// which is one fighter for each of the four tubes. The columns nearest the
// tubes go first, so Alpha stands at the bow end of both bays.
function plan(wing: Wing) {
  const { stands, columns } = parking(wing);
  const each = Math.floor(columns / organisation.squadrons),
    extra = columns % organisation.squadrons;
  let column = columns;
  const squadrons = callSigns.slice(0, organisation.squadrons).map((call, index): Squadron => {
    const flights = Array.from({ length: each + Number(index < extra) }, (_, flight) => {
      column--;
      return [0, 1].flatMap((row) =>
        [-1, 1].map((side): Seat => {
          const stand = stands.findIndex((s) => s.side === side && s.row === row && s.column === column);
          const number = flight * organisation.flight + row * 2 + (side < 0 ? 1 : 2);
          return {
            stand,
            squadron: index,
            flight,
            number,
            side,
            lane: row,
            x: stands[stand].x,
            y: stands[stand].y,
            name: wingName[wing] + ' ' + call + ' ' + number,
          };
        }),
      );
    });
    return { index, call, name: call + ' Squadron', flights, seats: flights.flat() };
  });
  return { squadrons, seats: squadrons.flatMap((s) => s.seats) };
}
const plans = new Map<Wing, ReturnType<typeof plan>>();
export function wingPlan(wing: Wing) {
  let made = plans.get(wing);
  if (!made) plans.set(wing, (made = plan(wing)));
  return made;
}

/** Every squadron aboard, as the bridge reads a wing that has not launched.
 * A wing short of fighters leaves the last seats empty. */
export function musterRoll(wing: Wing, strength = Infinity): WingState['squadrons'] {
  let left = strength;
  return wingPlan(wing).squadrons.map(({ index, name, call, seats }) => {
    const ready = Math.min(seats.length, left);
    left -= ready;
    return {
      index,
      name,
      call,
      total: seats.length,
      ready,
      out: 0,
      returning: 0,
      lost: seats.length - ready,
      stage: ready ? 'Ready' : 'Lost',
    };
  });
}
/** The same wing by stand: which of them have a fighter. */
export function mannedStands(wing: Wing, strength: number): boolean[] {
  const manned: boolean[] = [];
  for (const [i, { stand }] of wingPlan(wing).seats.entries()) manned[stand] = i < strength;
  return manned;
}
const laneNames = ['port', 'centre', 'starboard'];
/** A touchdown spot as flight control calls it. */
export const spotName = (spot: Pick<ApronSpot, 'lane' | 'row'>) => 'Apron ' + laneNames[spot.lane] + ' ' + spot.row;

// Where each seat keeps station, in keel units. A squadron holds one block
// of sky and its flights step back and out from the leader, port craft to
// port. No two seats share a point, whatever is airborne.
const blocks = [
  { x: 96, z: 30 },
  { x: 38, z: 44 },
  { x: -24, z: 32 },
  { x: 150, z: 16 },
];
export function station(seat: Seat) {
  const block = blocks[seat.squadron % blocks.length];
  return {
    x: block.x - 9 * seat.flight - 4 * seat.lane,
    y: seat.side * (50 + 12 * seat.flight + 7 * seat.lane),
    z: block.z + 4 * seat.lane + (seat.side > 0 ? 6 : 0),
  };
}

// The catapult cycle of one tube, and the gap between the inboard and
// outboard tube of a side, in seconds. The next fighter rolls into the
// launch airlock while the one ahead is on the catapult, so a tube fires as
// fast as its airlock cycles: a flight is away in one cycle, a squadron in
// three and the whole wing inside a minute. The figures are ours.
export const tubeCycle = 5;
export const laneStagger = 1.5;

// The shuttle apron as the recovery deck sees it. The centre lane is always
// the fighters'. A side lane is a Petrel's stand: it opens to fighters only
// while that shuttle is away and not on her way back, and never under a
// shuttle or a cargo rig. A lane is worked nose first: its fore spot fills
// before its aft spot, and the fore spot stays empty until the fighter
// behind it has been towed through the lock.
export type LaneState = 'open' | 'standing' | 'inbound' | 'held';
export class ApronControl<T> {
  private readonly holds = new Map<ApronSpot, T>();
  /** Fighters already under tow, by lane. They no longer hold a spot. */
  private readonly towing = new Map<number, Set<T>>();
  readonly spots = apronSpots;

  restore(craft: T, index: number, towing: boolean) {
    const spot = this.spots[index];
    if (!spot) throw new Error('Unknown apron spot');
    if (!towing) this.holds.set(spot, craft);
    else {
      const set = this.towing.get(spot.lane) ?? new Set<T>();
      set.add(craft);
      this.towing.set(spot.lane, set);
    }
    return spot;
  }
  spotOf(craft: T) {
    for (const [spot, holder] of this.holds) if (holder === craft) return spot;
  }
  holder(spot: ApronSpot) {
    return this.holds.get(spot);
  }
  /** Any fighter on, above or leaving a lane. A shuttle must wait for all of them. */
  busy(lane: number) {
    return this.spots.some((s) => s.lane === lane && this.holds.has(s)) || !!this.towing.get(lane)?.size;
  }
  get occupied() {
    return this.holds.size;
  }
  // The first spot a fighter may be given, or nothing. The centre lane goes
  // first, then whichever side lane its shuttle has left open.
  offer(lanes: readonly LaneState[]) {
    for (const lane of [1, 0, 2]) {
      if (lanes[lane] !== 'open') continue;
      const [fore, aft] = this.spots.filter((s) => s.lane === lane);
      const behind = this.holds.has(aft) || !!this.towing.get(lane)?.size;
      if (!this.holds.has(fore) && !behind) return fore;
      if (!this.holds.has(aft)) return aft;
    }
  }
  reserve(craft: T, lanes: readonly LaneState[]) {
    const spot = this.offer(lanes);
    if (spot) this.holds.set(spot, craft);
    return spot;
  }
  // A tow needs the lane ahead clear: nothing on the fore spot and nothing
  // still in the lock. The fighter gives up her spot as she starts to roll.
  canTow(craft: T) {
    const spot = this.spotOf(craft);
    if (!spot) return false;
    if (this.towing.get(spot.lane)?.size) return false;
    const fore = this.spots.find((s) => s.lane === spot.lane && s.row === 'fore')!;
    return spot === fore || !this.holds.has(fore);
  }
  tow(craft: T) {
    const spot = this.spotOf(craft);
    if (!spot || !this.canTow(craft)) return false;
    this.holds.delete(spot);
    let set = this.towing.get(spot.lane);
    if (!set) this.towing.set(spot.lane, (set = new Set()));
    set.add(craft);
    return true;
  }
  /** Through the lock, waved off or lost: she no longer holds anything. */
  release(craft: T) {
    const spot = this.spotOf(craft);
    if (spot) this.holds.delete(spot);
    for (const set of this.towing.values()) set.delete(craft);
  }
}
