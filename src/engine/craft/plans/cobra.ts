import type { CraftPlan } from '../types';
import { falcon } from './falcon';

// A stand-in until her own hull is built: the Falcon's figures under her name.
export const cobra: CraftPlan = {
  ...falcon,
  name: 'Cobra',
  faction: 'EDF',
  kind: 'Fast attack gunship',
  role: 'A small gunship with many guns and the legs to choose her fights.',
  color: 0xffd56b,
  sources: [],
  ready: false,
};
