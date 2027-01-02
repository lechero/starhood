import type { CraftPlan } from '../types';
import { eagle } from './eagle';

// A stand-in until her own hull is built: the Eagle's figures under her name.
export const superEagle: CraftPlan = {
  ...eagle,
  name: 'Super Eagle',
  faction: 'EDF',
  kind: 'Heavy carrier fighter',
  role: 'The later Eagle, with more of everything in the same parking space.',
  color: 0x9be4ff,
  sources: [],
  ready: false,
};
