// What shows on Windfall's hull: how full her racks are and what hangs in
// her two cradles. Her game says it here, and her model reads it each frame.
// Kept apart from the model so the page can say it before the model is loaded.

/** What a Wren carries, or that she is away from her cradle. */
export type CradleLook = 'empty' | 'one' | 'two' | 'cabin' | 'drill' | 'away';
export interface WindfallLook {
  /** Pods in the hold, of the twenty her racks take. */
  pods: number;
  /** Port cradle, then starboard. Nothing: no craft is kept there. */
  cradles: readonly (CradleLook | undefined)[];
}

let look: WindfallLook = { pods: 0, cradles: ['empty', undefined] };
let version = 0;

export const windfallLook = () => look;
/** Goes up by one each time the look changes. */
export const windfallLookVersion = () => version;
export function showWindfall(next: WindfallLook) {
  if (next.pods === look.pods && next.cradles.length === look.cradles.length && next.cradles.every((c, i) => c === look.cradles[i])) return;
  look = next;
  version++;
}
