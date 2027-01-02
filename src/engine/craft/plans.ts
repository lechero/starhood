import { cobra } from './plans/cobra';
import { corinari } from './plans/corinari';
import { dragon } from './plans/dragon';
import { eagle } from './plans/eagle';
import { falcon } from './plans/falcon';
import { reaper } from './plans/reaper';
import { superDragon } from './plans/super-dragon';
import { superEagle } from './plans/super-eagle';
import { superFalcon } from './plans/super-falcon';
import { takaran } from './plans/takaran';
import type { CraftPlan } from './types';

// Every small craft of our own side and her allies, in the order the hangar
// shows them. Plain data: no 3D code is loaded from here.
export const craftPlans = {
  eagle,
  'super-eagle': superEagle,
  corinari,
  takaran,
  falcon,
  'super-falcon': superFalcon,
  // `dragon` is taken: the encyclopedia has a dropship of that id.
  'strike-dragon': dragon,
  'super-dragon': superDragon,
  reaper,
  cobra,
} satisfies Record<string, CraftPlan>;
export type CraftId = keyof typeof craftPlans;
export const craftIds = Object.keys(craftPlans) as CraftId[];
/** The craft whose hulls are finished. Lists, pages and hangars show only these. */
export const readyCraft = craftIds.filter((id) => craftPlans[id].ready);
export const isCraftId = (id: string): id is CraftId => Object.hasOwn(craftPlans, id);

/** One value of every craft, by id. */
export const ofCraft = <T>(pick: (plan: CraftPlan, id: CraftId) => T) =>
  Object.fromEntries(craftIds.map((id) => [id, pick(craftPlans[id], id)])) as Record<CraftId, T>;
