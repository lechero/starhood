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
let look: CompanyLook | undefined;
export const companyLook = () => look;
export function showCompany(next?: CompanyLook) {
  look = next;
}
