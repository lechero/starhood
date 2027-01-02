import { craftBays } from '../../../lib/fitting/components/craft-bays';
import type { WeaponBay } from '../types';
import type { BayShow } from './rig';
import { BAY_SECONDS, bayAt, DOORS_OPEN, DOORS_SHUT, FIRE, MODULE_IN, MODULE_OUT, phaseLabel, READY } from './timeline';

// What the bay controls do, without a page: which bay, which module, where the
// clock stands and where it runs to. The inspector and the encyclopedia share
// it, and a test can press every button.

export type BayDesk = {
  bay: string;
  module: string;
  seconds: number;
  /** The clock runs to here and stops. Nothing when it stands still. */
  until?: number;
};

/** The modules made for a bay of this size. */
export const modulesFor = (bay: Pick<WeaponBay, 'size'>) => craftBays.filter(({ size }) => size === bay.size);
/** What she carries as built. A bay that names nothing shows the first module of its size. */
export const standardModule = (bay: Pick<WeaponBay, 'size' | 'module'>) => bay.module ?? modulesFor(bay)[0].id;

/** Doors shut, at the first bay. */
export const deskFor = (bays: readonly WeaponBay[], id?: string): BayDesk => {
  const bay = bays.find((b) => b.id === id) ?? bays[0];
  return bay ? { bay: bay.id, module: standardModule(bay), seconds: 0 } : { bay: '', module: '', seconds: 0 };
};

/** The moment on the other half of the clock with the doors and the module just where they are now, so that no door jumps. */
export function mirror(seconds: number) {
  if (seconds < DOORS_OPEN[1]) return DOORS_SHUT[1] - seconds;
  if (seconds < MODULE_OUT[0]) return DOORS_SHUT[0];
  if (seconds < READY) return Math.max(MODULE_IN[0], MODULE_IN[1] - (seconds - MODULE_OUT[0]));
  if (seconds < MODULE_IN[0]) return seconds;
  if (seconds < MODULE_IN[1]) return MODULE_OUT[0] + MODULE_IN[1] - seconds;
  if (seconds < DOORS_SHUT[0]) return DOORS_OPEN[1];
  return Math.max(0, DOORS_SHUT[1] - seconds);
}

const closing = ({ seconds }: BayDesk) => seconds >= MODULE_IN[0];
/** Whether the doors button says Shut. */
export const opens = (desk: BayDesk) => desk.seconds > 0 && !closing(desk);
/** Whether the clock runs to the end, past the shot. */
export const firing = (desk: BayDesk) => desk.until === BAY_SECONDS && !closing(desk);
/** Stopped in the middle of a shot. */
export const held = (desk: BayDesk) => desk.until === undefined && desk.seconds >= FIRE && !closing(desk);

/** Open and wait, or put it all away. A shot that is under way ends first. */
export function doors(desk: BayDesk): BayDesk {
  if (!opens(desk)) return { ...desk, seconds: desk.seconds ? mirror(desk.seconds) : 0, until: READY };
  const seconds = desk.seconds > READY ? desk.seconds : desk.seconds === READY ? MODULE_IN[0] : mirror(desk.seconds);
  return { ...desk, seconds, until: BAY_SECONDS };
}
/** Fire, from wherever the doors are. Once more holds the clock. */
export function fire(desk: BayDesk): BayDesk {
  if (firing(desk)) return { ...desk, until: undefined };
  return { ...desk, seconds: closing(desk) ? mirror(desk.seconds) : desk.seconds, until: BAY_SECONDS };
}
export const seek = (desk: BayDesk, seconds: number): BayDesk => ({ ...desk, seconds, until: undefined });
/** Another module, and the doors open to show it. */
export const load = (desk: BayDesk, module: string): BayDesk => ({
  ...desk,
  module,
  seconds: closing(desk) ? mirror(desk.seconds) : Math.min(READY, desk.seconds),
  until: READY,
});
export function tick(desk: BayDesk, dt: number): BayDesk {
  if (desk.until === undefined) return desk;
  const seconds = Math.min(desk.until, desk.seconds + dt);
  if (seconds < desk.until) return { ...desk, seconds };
  // The end is the beginning: her doors are shut.
  return { ...desk, seconds: seconds === BAY_SECONDS ? 0 : seconds, until: undefined };
}

export const phaseOf = (desk: BayDesk) => phaseLabel[bayAt(desk.seconds).phase];
export const showOf = ({ bay, module, seconds }: BayDesk): BayShow => ({ bay, module, seconds });
