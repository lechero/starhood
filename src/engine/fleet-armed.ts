import type { Hull } from './capital-table';
import { isJung, jungWeapons, type JungArmed, type JungHull } from './jung-fleet';

// Which hulls carry guns, for screens that only need to know that much. The
// guns themselves are in fleet-arsenal.ts, which loads the hull models.
// The base has no range, and the scouts and the yacht fly unarmed. So do three Jung hulls.
export type ArmedHull = Exclude<Hull, 'karuzara' | 'scout' | 'seiiki' | 'ev-01' | Exclude<JungHull, JungArmed>>;
export const isArmed = (h: Hull): h is ArmedHull =>
  h !== 'karuzara' && h !== 'scout' && h !== 'seiiki' && h !== 'ev-01' && (!isJung(h) || h in jungWeapons);
