import type { CraftPlan } from '../types';
import { falcon } from './falcon';

// A stand-in until her own hull is built: the Falcon's figures under her name.
export const superFalcon: CraftPlan = {
  ...falcon,
  name: 'Super Falcon',
  faction: 'Karuzari',
  kind: 'Heavy jump fighter',
  role: 'The later Falcon, built to jump in, strike and jump out.',
  color: 0xe0b8ff,
  sources: [],
  ready: false,
};
