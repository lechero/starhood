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
}
/** A fifth of an errand is the way out and a fifth the way back. Between them she works. */
const LEG = 0.2;
/** How far out from the ship a craft is, from 0 to 1, and whether she is on her way home. */
export function craftAlong(craft: Pick<FieldCraft, 'since' | 'until'>, now: number) {
  const done = Math.max(0, Math.min(1, (now - craft.since) / Math.max(1, craft.until - craft.since)));
  return { share: Math.min(1, done / LEG, (1 - done) / LEG), home: done > 1 - LEG };
}
export interface FieldPicture {
  regions: readonly FieldRegion[];
  rocks: readonly FieldRock[];
  craft: readonly FieldCraft[];
}
