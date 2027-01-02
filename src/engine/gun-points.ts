import type { Vec3 } from '../lib/astro/kepler';
import type { Fighter } from './capital-table';
import * as carrier from './carrier/ship';
import { ofCraft } from './craft/plans';
import { pair } from './craft/pair';
import type { JungCraft } from './jung-fleet';

// Where the guns of our own ships sit, in the units of each model. Numbers
// only: the fitting rules and the encyclopedia read them without any 3D code.
export { pair };
export const fighterGuns: Record<Exclude<Fighter, JungCraft>, Vec3[]> = {
  ...ofCraft((plan) => [...plan.guns]),
  // Two bores inside the one shrouded muzzle on the sheet.
  jung: pair(5.558, 0, -0.588, 0.13),
};
export const gunLength = 2.24;
// The Magpie's two gun rings, in the units of her class hull (240 to her
// 140 m): the deck ring in the tub on her beam, then the chin mount under
// the cabin, which hangs down. Her frame in lib/fitting/class-frames.ts
// lists the same two places in the units of a fitting screen.
export const magpieGuns: Vec3[] = [
  [-2, 0, 10],
  [96, 0, -9.35],
];
export const frigateBows: Record<'vigil' | 'wayfarer', Vec3[]> = {
  vigil: [[111, 0, 17]],
  wayfarer: pair(148, 0, 24, 29),
};
export const frigateReach = 32;
// Twin mounts drawn on the concept sheets. Barrel length is in turret sizes.
export const gunReach = 2.6;
export const canonGuns: Record<'defender' | 'intrepid' | 'cruiser', Vec3[]> = {
  defender: pair(12, 0, 33.4, 32.4),
  intrepid: pair(20, 0, 37.2, 40),
  cruiser: [[188, 0, 16.6], ...pair(-30, 0, 31.4, 71)],
};
// Avendahl's four twin batteries, each pivot at barrel height. The first two
// face the bow above and below the hull. The other two cover the stern.
export const citadelGuns: Vec3[] = [
  [133.6, 0, 53.2],
  [72, 0, -62.4],
  [-104.8, 0, 65.2],
  [-65.6, 0, -61.6],
];
export const citadelReach = 49;
export const citadelSpacing = 5.3;
// The Takaran battleship's ten twin turrets, each pivot at barrel height. The
// first six cover the bow. The last four sit on the stern wings.
export const bastionGuns: Vec3[] = [
  [94.4, 0, 33.6],
  [37.2, 0, -57.6],
  ...pair(114, 0, -14.8, 61.6),
  ...pair(114, 0, -47.6, 61.6),
  ...pair(-155.2, 0, 32.8, 62.4),
  ...pair(-155.2, 0, -0.4, 62.4),
];
export const bastionReach = 34.4;
export const bastionSpacing = 5.4;
// The Simurgh's four twin batteries, each pivot at the middle of its mount.
const perMetre = 400 / carrier.metres;
export const simurghGuns = carrier.battery.map(([x, y, z]): Vec3 => [x * perMetre, y * perMetre, (z + Math.sign(z) * 4.4) * perMetre]);
export const simurghReach = carrier.batteryReach * perMetre;
export const simurghSpacing = carrier.batterySpacing * perMetre;
export const cannonReach = 2.62;
export const platformRails = pair(200.8, 0, 0, 11);
