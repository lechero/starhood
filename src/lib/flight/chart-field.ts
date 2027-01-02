// Loose rock round a world, as a game asks the orbital chart to draw it: the
// regions a craft can survey, what was found in them and who is out there now.
// A deck without such a game draws none of it.

/** Every mark of a field is picked by an id that begins with this. */
export const FIELD_MARK = 'mark/';

/** Somewhere round a world: its bearing among the stars when the voyage began, in radians, and how fast that turns. */
export interface FieldPlace {
  /** From the middle of the world, in km. */
  km: number;
  angle: number;
  /** Radians a second. */
  turn: number;
}
export interface FieldRegion extends FieldPlace {
  id: string;
  name: string;
  /** How far across it is, in radians. */
  span: number;
  color: string;
  /** What is known of it, in a few letters: '3 of 6'. */
  tag?: string;
}
export type FieldState = 'seen' | 'cored' | 'plain' | 'held' | 'rig' | 'base';
export interface FieldRock extends FieldPlace {
  id: string;
  name: string;
  color: string;
  state: FieldState;
  /** Something is being built on it now. */
  works?: boolean;
}
/** A craft that is out: the place she is bound for, and when she left and is back. */
export interface FieldCraft extends FieldPlace {
  name: string;
  since: number;
  until: number;
  /** She is at home there: she brings ore to the port and goes back. Picked as this mark, and drawn only while she is under way. */
  haul?: string;
  /** With `haul`: she is on one leg of a longer way, out to the place or in from it, and not on a run there and back. */
  leg?: 'out' | 'in';
}
/** A ship of the player's that flies between two worlds on her own. The solar chart shows her on her way. */
export interface LaneShip {
  id: string;
  name: string;
  /** The worlds. */
  from: string;
  to: string;
  since: number;
  until: number;
  /** She has cargo aboard. */
  full: boolean;
  /** She flies with others: what they are called, her place among them from the front, whether anybody guards them, and whether somebody came alongside. */
  convoy?: { name: string; place: number; guard?: boolean; alarm?: boolean };
}
/** A fifth of an errand is the way out and a fifth the way back. Between them she works. */
const LEG = 0.2;
/** How far out from the ship a craft is, from 0 to 1, and whether she is on her way home. */
export function craftAlong(craft: Pick<FieldCraft, 'since' | 'until'>, now: number) {
  const done = Math.max(0, Math.min(1, (now - craft.since) / Math.max(1, craft.until - craft.since)));
  return { share: Math.min(1, done / LEG, (1 - done) / LEG), home: done > 1 - LEG };
}
/** The same for one that is at home on a rock: from there to the port, and back again. Nothing while she lies there. */
export function haulAlong(craft: Pick<FieldCraft, 'since' | 'until' | 'leg'>, now: number) {
  if (now < craft.since || now > craft.until) return;
  if (craft.leg) {
    const gone = (now - craft.since) / Math.max(1, craft.until - craft.since);
    return { share: craft.leg === 'out' ? gone : 1 - gone, home: craft.leg === 'in' };
  }
  const { share, home } = craftAlong(craft, now);
  return { share: 1 - share, home: !home };
}
export interface FieldPicture {
  regions: readonly FieldRegion[];
  rocks: readonly FieldRock[];
  craft: readonly FieldCraft[];
}
