import type { Caller } from '../../lib/uncharted/company-callers';

// Which ships of the company lie at a place. The game says it here and the scene
// reads it each frame, as with Windfall's own look in windfall-look.ts.

export interface CompanyLook {
  /** Ours at the port of a world or at the way station of a balance point. The list stays the same until something changes. */
  at: (world: string) => readonly Caller[];
  /** How many lines of ours call there. */
  calls: (world: string) => number;
  /** The second it is, for who wants nothing to move: the scene has no clock then. */
  now: number;
}
/** One of ours that has just let go, for who wants to see her off. */
export interface Leaver {
  ship: Caller;
  /** Her middle as she lay, in metres from the middle of Windfall: fore, port and up. */
  at: readonly [number, number, number];
  long: number;
  gaze: 'low' | 'high' | 'lee' | 'under';
  /** How far out she is, from 0 to 1, and the real seconds all of it takes. */
  out: number;
  seconds: number;
}
let look: CompanyLook | undefined;
let leaves: ((one: Leaver) => void) | undefined;
/** The scene tells it on every frame on which one of ours is on her way out. */
export const leaverTold = () => leaves;
export function whenOneLeaves(tell?: (one: Leaver) => void) {
  leaves = tell;
}
export const companyLook = () => look;
export function showCompany(next?: CompanyLook) {
  look = next;
}
