import { silentRanges, weaponReach } from './ranges';

// Hull percentages are normalized. Armor reduces incoming damage, while
// missile and special magazines are independent of maneuver propellant.
export const HULLS = {
  Frigate: {
    code: 'FF',
    role: 'Silent hunter',
    rounds: 6,
    bursts: 2,
    packs: 2,
    armor: 0,
    quiet: silentRanges.Frigate,
    mounts: ['mac', 'torpedo'],
  },
  Destroyer: {
    code: 'DD',
    role: 'Gunship',
    rounds: 6,
    bursts: 2,
    packs: 3,
    armor: 0,
    quiet: silentRanges.Destroyer,
    mounts: ['mac', 'torpedo'],
  },
  Cruiser: {
    code: 'CA',
    role: 'Armored escort',
    rounds: 8,
    bursts: 3,
    packs: 1,
    armor: 20,
    quiet: silentRanges.Cruiser,
    mounts: ['torpedo', 'mac'],
  },
  Carrier: {
    code: 'CV',
    role: 'Strike command',
    rounds: 4,
    bursts: 3,
    packs: 1,
    armor: 10,
    quiet: silentRanges.Carrier,
    mounts: ['drone'],
  },
} as const;

export const BATTERIES = {
  mac: {
    name: 'MAC cannon',
    action: 'Fire MAC',
    damage: 42,
    range: weaponReach.mac,
    reload: 100,
    rounds: 4,
    count: 1,
    text: 'Unguided kinetic slug. Bypasses point defense. Needs a live track and a clear shot.',
  },
  torpedo: {
    name: 'Heavy torpedo',
    action: 'Fire torpedo',
    damage: 85,
    range: weaponReach.torpedo,
    reload: 160,
    rounds: 3,
    count: 1,
    text: 'Slow, heavy seeker. Draw out enemy defenses with missiles before launching.',
  },
  drone: {
    name: 'Strike wing',
    action: 'Launch wing',
    damage: 24,
    range: weaponReach.drone,
    reload: 210,
    rounds: 3,
    count: 3,
    text: 'Launch three expendable attack drones together to saturate point defense.',
  },
} as const;

export const MODULES = {
  Baffles: 'Halve silent detection range',
  Magazine: '+3 missiles',
  Screen: '+2 point defense bursts',
  Decoys: '+2 evasion packs',
  Plating: '+10% damage reduction',
} as const;

export type Hull = keyof typeof HULLS;
export type Battery = keyof typeof BATTERIES;
export type Module = keyof typeof MODULES;
export interface Design {
  hull: Hull;
  battery: Battery;
  module: Module;
}

export function blueprint(hull: Hull): Design {
  return { hull, battery: HULLS[hull].mounts[0], module: 'Baffles' };
}

export function validDesign(design: Design) {
  return (
    Object.hasOwn(HULLS, design.hull) &&
    Object.hasOwn(MODULES, design.module) &&
    HULLS[design.hull].mounts.some((key) => key === design.battery)
  );
}

export function equipment(design: Design) {
  const { hull, battery, module } = design;
  const frame = HULLS[hull];
  const gun = BATTERIES[battery];
  return {
    design: { ...design },
    magazine: frame.rounds + (module === 'Magazine' ? 3 : 0),
    bursts: frame.bursts + (module === 'Screen' ? 2 : 0),
    packs: frame.packs + (module === 'Decoys' ? 2 : 0),
    armor: frame.armor + (module === 'Plating' ? 10 : 0),
    quiet: frame.quiet * (module === 'Baffles' ? 0.5 : 1),
    gun: { ...gun, damage: gun.damage + (hull === 'Destroyer' && battery === 'mac' ? 14 : 0) },
  };
}

export function initialDesign(id: number): Design {
  if (id < 0) {
    const order = (Math.abs(id) - 1) % 3;
    if (order === 1) return { ...blueprint('Frigate'), battery: 'torpedo' };
    return blueprint(order === 2 ? 'Carrier' : 'Destroyer');
  }
  return blueprint((['Frigate', 'Destroyer', 'Cruiser', 'Carrier'] as const)[(id - 1) % 4]);
}
