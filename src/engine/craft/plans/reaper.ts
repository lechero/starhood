import type { CraftPlan } from '../types';
import { falcon } from './falcon';

// A stand-in until her own hull is built: the Falcon's figures under her name.
export const reaper: CraftPlan = {
  ...falcon,
  name: 'Reaper',
  faction: 'EDF',
  kind: 'Multirole jump craft',
  role: 'A jump craft built around a centre module that can be changed.',
  color: 0xa8ffb0,
  sources: [],
  ready: false,
};
