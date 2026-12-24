import type { Vec3 } from '../lib/astro/kepler';
import type { Fighter, Hull } from './capitals';
import { TAU } from '../lib/astro/constants';
import { isJung, jungWeapons, type JungArmed, type JungCraft, type JungHull } from './jung-fleet';
import { jungMuzzles } from './jung/hulls';

// The base has no range, and the scouts and the yacht fly unarmed. So do three Jung hulls.
export type ArmedHull = Exclude<Hull, 'karuzara' | 'scout' | 'seiiki' | 'ev-01' | Exclude<JungHull, JungArmed>>;
export const isArmed = (h: Hull): h is ArmedHull =>
  h !== 'karuzara' && h !== 'scout' && h !== 'seiiki' && h !== 'ev-01' && (!isJung(h) || h in jungWeapons);
export type Bolt = 'rail' | 'plasma' | 'pulse';
export const armCount = 8;
const flanks = [-1, 1];
const pair = (x: number, y: number, z: number, spacing: number): Vec3[] => flanks.map((s) => [x, y + s * spacing, z]);
export const fighterGuns: Record<Exclude<Fighter, JungCraft>, Vec3[]> = {
  eagle: pair(2.24, 0, 0.03, 1.72),
  corinari: pair(3.37, 0, 0.08, 4),
  takaran: pair(2.51, 0, -0.04, 1.72),
  falcon: flanks.flatMap((s) => pair(4.94, 3.92 * s, 0.21, 0.43)),
  // Two bores inside the one shrouded muzzle on the sheet.
  jung: pair(5.558, 0, -0.588, 0.13),
};
export const gunLength = 2.24;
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
const canonSize = { defender: 5.2, intrepid: 5.4, cruiser: 4.6 };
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
export const cannonReach = 2.62;
export const platformRails = pair(200.8, 0, 0, 11);

type Profile = {
  name: string;
  bolt: Bolt;
  color: number;
  cycle: number;
  volleys: number;
  gap: number;
  speed: number;
  range: number;
  size: number;
};
// Time and distance are presentation units for the inspector. Independent
// cadences make a paired plasma volley read differently from a rail ripple.
const rails = Object.fromEntries(
  Object.entries(jungWeapons).map(([hull, weapon]) => [hull, { ...weapon, bolt: 'rail' }]),
) as Record<JungArmed, Profile>;
export const arsenal: Record<ArmedHull, Profile> = {
  ...rails,
  eagle: {
    name: 'Twin railguns',
    bolt: 'rail',
    color: 0xffbe55,
    cycle: 1,
    volleys: 5,
    gap: 0.19,
    speed: 556,
    range: 255,
    size: 1.04,
  },
  corinari: {
    name: 'Strike pod cannons',
    bolt: 'rail',
    color: 0xff8046,
    cycle: 1.33,
    volleys: 4,
    gap: 0.26,
    speed: 480,
    range: 285,
    size: 1.24,
  },
  takaran: {
    name: 'Pursuit cannons',
    bolt: 'plasma',
    color: 0x39ffdf,
    cycle: 0.82,
    volleys: 6,
    gap: 0.13,
    speed: 459,
    range: 277,
    size: 1.02,
  },
  falcon: {
    name: 'Four field-spine guns',
    bolt: 'pulse',
    color: 0xb89aff,
    cycle: 1.33,
    volleys: 4,
    gap: 0.13,
    speed: 537,
    range: 280,
    size: 1.02,
  },
  jung: {
    name: 'Nose rail cannon',
    bolt: 'rail',
    color: 0xff6a3c,
    cycle: 0.9,
    volleys: 6,
    gap: 0.11,
    speed: 540,
    range: 262,
    size: 0.98,
  },
  vigil: {
    name: 'Foredeck point defense',
    bolt: 'pulse',
    color: 0x69ffcf,
    cycle: 0.82,
    volleys: 6,
    gap: 0.14,
    speed: 548,
    range: 204,
    size: 0.87,
  },
  wayfarer: {
    name: 'Escort batteries',
    bolt: 'pulse',
    color: 0xff9f4d,
    cycle: 1.18,
    volleys: 4,
    gap: 0.12,
    speed: 487,
    range: 201,
    size: 0.94,
  },
  defender: {
    name: 'Waist rail batteries',
    bolt: 'rail',
    color: 0xffc163,
    cycle: 1.24,
    volleys: 4,
    gap: 0.13,
    speed: 520,
    range: 214,
    size: 0.9,
  },
  intrepid: {
    name: 'Belt rail batteries',
    bolt: 'rail',
    color: 0xffa04d,
    cycle: 1.32,
    volleys: 4,
    gap: 0.13,
    speed: 505,
    range: 210,
    size: 0.96,
  },
  cruiser: {
    name: 'Bow and sponson plasma',
    bolt: 'plasma',
    color: 0x5aa8ff,
    cycle: 1.2,
    volleys: 4,
    gap: 0.1,
    speed: 470,
    range: 220,
    size: 0.88,
  },
  avendahl: {
    name: 'Bow plasma batteries',
    bolt: 'plasma',
    color: 0x42caff,
    cycle: 1.28,
    volleys: 4,
    gap: 0.12,
    speed: 452,
    range: 234,
    size: 1.16,
  },
  battleship: {
    name: 'Forward plasma turrets',
    bolt: 'plasma',
    color: 0x6f9dff,
    cycle: 1.16,
    volleys: 4,
    gap: 0.075,
    speed: 470,
    range: 216,
    size: 0.92,
  },
  'ton-emora': {
    name: 'Radial rail batteries',
    bolt: 'rail',
    color: 0xff603b,
    cycle: 1.36,
    volleys: 4,
    gap: 0.094,
    speed: 515,
    range: 132,
    size: 0.76,
  },
};
export const salvoDuration = 6;

export function portsFor(hull: ArmedHull) {
  if (hull === 'ton-emora')
    return Array.from({ length: armCount }, (_, arm) =>
      platformRails.map((muzzle, i) => ({ muzzle, angle: (arm * TAU) / armCount, order: arm + i * 0.43 })),
    ).flat();
  let points: Vec3[];
  // Jung muzzles are closed barrel tips, so each shot starts just ahead of one.
  if (isJung(hull)) {
    points = jungMuzzles(hull).map(([x, y, z]) => [x + 0.2, y, z]);
  } else if (hull === 'avendahl') {
    points = citadelGuns.slice(0, 2).flatMap(([x, y, z]) => pair(x + citadelReach, y, z, citadelSpacing));
  } else if (hull === 'battleship') {
    points = bastionGuns.slice(0, 6).flatMap(([x, y, z]) => pair(x + bastionReach, y, z, bastionSpacing));
  } else if (hull === 'vigil' || hull === 'wayfarer') {
    points = frigateBows[hull].flatMap(([x, y, z]) => pair(x + frigateReach, y, z + 9, 3.1));
  } else if (hull === 'defender' || hull === 'intrepid' || hull === 'cruiser') {
    const size = canonSize[hull];
    points = canonGuns[hull].flatMap(([x, y, z]) => pair(x + gunReach * size, y, z + 0.5 * size, 0.26 * size));
  } else {
    points = fighterGuns[hull].map(([x, y, z]) => [x + gunLength, y, z]);
  }
  return points.map((muzzle, order) => ({ muzzle, angle: 0, order }));
}

export function portTiming(profile: Profile, order: number, time: number) {
  const start = 0.38 + order * profile.gap;
  const travel = profile.range / profile.speed;
  // End on a complete volley, even when the last barrel fires late.
  const count = profile.volleys;
  const fired = Math.min(count, Math.max(0, Math.floor((time - start) / profile.cycle) + 1));
  const age = time - start - Math.max(0, fired - 1) * profile.cycle;
  return { fired, age, travel, count };
}
