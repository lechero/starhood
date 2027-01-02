import type { CraftPlan } from '../types';
import { falcon } from './falcon';

// A stand-in until her own hull is built: the Falcon's figures under her name.
export const superDragon: CraftPlan = {
  ...falcon,
  name: 'Super Dragon',
  faction: 'EDF',
  kind: 'Heavy strike craft',
  role: 'The Dragon at her largest, with a bay for every kind of round.',
  color: 0xff5340,
  sources: [],
  ready: false,
};
