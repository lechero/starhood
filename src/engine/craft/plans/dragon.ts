import type { CraftPlan } from '../types';
import { falcon } from './falcon';

// A stand-in until her own hull is built: the Falcon's figures under her name.
export const dragon: CraftPlan = {
  ...falcon,
  name: 'Dragon',
  faction: 'EDF',
  kind: 'Strike craft',
  role: 'A heavy strike craft with her weapons inside the hull.',
  color: 0xff7d5c,
  sources: [],
  ready: false,
};
