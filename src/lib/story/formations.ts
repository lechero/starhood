import type { Vec3 } from '../astro/kepler';

// The shapes the task force sails in. A formation gives every station a place
// round Aurora, in metres: ahead, to port, above. The charts, the view from
// the ship, the battle and the plot on the story board all read this table.

export const stations = ['van', 'port', 'starboard', 'rear'] as const;
export type Station = (typeof stations)[number];
export const stationNames: Record<Station, { name: string; note: string }> = {
  van: {
    name: 'Van',
    note: 'Meets trouble first. Her ratings count twice when the force answers a signal on passage.',
  },
  port: { name: 'Port', note: 'The left wing.' },
  starboard: { name: 'Starboard', note: 'The right wing.' },
  rear: { name: 'Rear', note: 'The sheltered place. A hurt ship mends faster here.' },
};

export const formationIds = ['screen', 'wedge', 'line', 'column'] as const;
export type FormationId = (typeof formationIds)[number];
export interface Formation {
  name: string;
  note: string;
  // What it is good for, in a few words. The rules are in fleet.ts.
  effect: string;
  posts: Record<Station, Vec3>;
}
export const formations: Record<FormationId, Formation> = {
  screen: {
    name: 'Screen',
    note: 'A ring round Aurora, every ship covering the next.',
    effect: 'Ships take half the damage in a raid',
    posts: { van: [5200, 0, 300], port: [0, 4600, 250], starboard: [0, -4600, -250], rear: [-5200, 0, 200] },
  },
  wedge: {
    name: 'Wedge',
    note: 'The van ahead and the wings swept back, all guns bearing forward.',
    effect: 'Raiders open the fight 15% down',
    posts: { van: [6000, 0, 200], port: [-2600, 4200, 0], starboard: [-2600, -4200, 0], rear: [-6800, 0, 350] },
  },
  line: {
    name: 'Line abreast',
    note: 'Side by side and well apart, for the widest watch.',
    effect: 'Raid warnings come 2 h earlier',
    posts: { van: [1500, 4000, 200], port: [0, 8400, 0], starboard: [0, -4200, -200], rear: [-400, -8600, 150] },
  },
  column: {
    name: 'Column',
    note: 'One wake, one behind the other. Easy to keep and hard to count.',
    effect: 'Quiet on passage, and hurt ships mend faster',
    posts: { van: [10400, 0, 200], port: [5200, 0, -150], starboard: [-5200, 0, 150], rear: [-10400, 0, -200] },
  },
};
