import type { BufferGeometry } from 'three';
import { corinariGeometry } from '../aurora/corinari';
import { eagleGeometry } from '../aurora/eagles';
import { falconGeometry } from '../aurora/falcon';
import { takaranGeometry } from '../aurora/takaran';
import { cobraGeometry } from './hulls/cobra';
import { dragonGeometry } from './hulls/dragon';
import { reaperGeometry } from './hulls/reaper';
import { superDragonGeometry } from './hulls/super-dragon';
import { superEagleGeometry } from './hulls/super-eagle';
import { superFalconGeometry } from './hulls/super-falcon';
import type { CraftId } from './plans';
import type { HullOptions } from './types';

// The builder of every craft in plans.ts. +X is forward, +Y port and +Z up.
const builders: Record<CraftId, (options: HullOptions) => BufferGeometry> = {
  eagle: ({ detail, openBays }) => eagleGeometry(false, detail, openBays),
  'super-eagle': superEagleGeometry,
  corinari: ({ detail, openBays }) => corinariGeometry(detail, openBays),
  takaran: ({ detail, openBays }) => takaranGeometry(detail, openBays),
  falcon: ({ detail, openBays }) => falconGeometry(detail, { openBays }),
  'super-falcon': superFalconGeometry,
  'strike-dragon': dragonGeometry,
  'super-dragon': superDragonGeometry,
  reaper: reaperGeometry,
  cobra: cobraGeometry,
};
export const craftGeometry = (id: CraftId, options: HullOptions = {}) => builders[id](options);
