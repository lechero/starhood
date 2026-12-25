import type { Material } from '../flight/ship-industry';

// The first story: a task force, a mining frontier, and somebody arming the
// raiders. Everything here is words and balance. The rules are in story.ts.

export const HOUR = 3600;
export const DAY = 86400;

export const chapterIds = ['muster', 'claims', 'arsenal', 'search', 'contact'] as const;
export type ChapterId = (typeof chapterIds)[number];

export const storyTitle = 'First Command';

export const chapters: Record<ChapterId, { short: string; title: string; place: string; brief: string[] }> = {
  muster: {
    short: 'Muster',
    title: 'Muster',
    place: 'Earth to the Moon',
    brief: [
      'Fleet Command has a job for Aurora. Raiders are bleeding the mining companies at Ceres, and nobody can say where their ships come from.',
      'Sail for the Moon. The yard there holds stores for the frontier. Four ships of the lunar squadron lie over it, and three of them are yours. Choose them for the work.',
    ],
  },
  claims: {
    short: 'Claims',
    title: 'The Ceres claims',
    place: 'Ceres',
    brief: [
      'Three companies work Ceres: one for ice, one for brine, one for metal. They are short of everything and they are being robbed.',
      'Take the task force out, start our own gathering, and put the stores ashore. The companies will ask for ships, and you will want them back when the raiders come.',
    ],
  },
  arsenal: {
    short: 'Arsenal',
    title: 'Arsenal',
    place: 'Ceres',
    brief: [
      'The first raid is beaten off, and it will not be the last. Aurora has bunkers and fabricator bays. Use them.',
      'Bring ore aboard and build: rounds for the magazines, a refit, another craft, fighters to stand over the claims, and drones that can look where we cannot go.',
    ],
  },
  search: {
    short: 'Search',
    title: 'The search',
    place: 'Beyond the belt',
    brief: [
      'A raider called Hollow Crown is coming in with an escort no pirate could build. Somebody out there is arming them.',
      'Meet the raid, then send the drones outward. Every empty search narrows the ground.',
    ],
  },
  contact: {
    short: 'Contact',
    title: 'Contact',
    place: 'Sol',
    brief: [
      'The drone found them: a Jung forward squadron, lying dark inside Sol, feeding ships and rounds to the raiders.',
      'Fleet Command has the fix. What Aurora does about it is the next story.',
    ],
  },
};

// The lunar squadron. Aurora takes three of the four. Each id is the unit the
// charts know her by. `hull` and `hp` are how a battle draws her, and the
// ratings are what she brings to an operation.
export const squadron = [
  {
    id: 'shackleton',
    name: 'Shackleton',
    hull: 'defender',
    kind: 'Battleship',
    hp: 110,
    drive: 0.48,
    skills: { guns: 3, eyes: 0, care: 1 },
    note: 'The heaviest guns on the station, and the slowest to come round.',
  },
  {
    id: 'takaran-picket',
    name: 'Takaran picket',
    hull: 'cruiser',
    kind: 'Cruiser',
    hp: 90,
    drive: 0.8,
    skills: { guns: 2, eyes: 2, care: 0 },
    note: 'An allied cruiser. Fights and watches, and keeps herself to herself.',
  },
  {
    id: 'tranquility',
    name: 'Tranquility',
    hull: 'wayfarer',
    kind: 'Support frigate',
    hp: 80,
    drive: 0.95,
    skills: { guns: 1, eyes: 1, care: 3 },
    note: 'A tender. Ships in her company mend three times as fast.',
  },
  {
    id: 'clavius',
    name: 'Clavius',
    hull: 'scout',
    kind: 'Scout ship',
    hp: 45,
    drive: 1.5,
    skills: { guns: 0, eyes: 3, care: 1 },
    note: 'Unarmed, quick, and the best eyes in the squadron.',
  },
] as const;
export type ForceId = (typeof squadron)[number]['id'];
export const forceIds = squadron.map((ship) => ship.id) as ForceId[];
export const FORCE = 3;
// A ship below this much of her hull keeps out of fights and operations. The
// worst that can happen to her is to be brought in at the lowest figure.
export const FIT = 30;
export const WRECKED = 10;
// Hull mended in an hour, and what is added to it by a tender in company, by
// the sheltered station and by an easy formation.
export const MEND = 1;
export const TENDER = 2;
export const SHELTER = 1;
// How far a ship goes between Aurora and a post of her own at Ceres, in km.
export const POST_KM = 1500;

// The companies' workings, each at a site Aurora's own craft can also work.
export const claims = [
  { id: 'ahuna', name: 'Ahuna Mons', owner: 'Ahuna Ice Combine', site: 'ceres/0', material: 'ice' },
  { id: 'occator', name: 'Occator brine', owner: 'Brightwater Hydrates', site: 'ceres/1', material: 'hydrate' },
  { id: 'ernutet', name: 'Ernutet', owner: 'Piazzi Metals', site: 'ceres/2', material: 'metal' },
] as const satisfies readonly { id: string; name: string; owner: string; site: string; material: Material }[];
export type ClaimId = (typeof claims)[number]['id'];
export const claimIds = claims.map((claim) => claim.id) as ClaimId[];

// Fleet stores, in tonnes: what the yard loads, what a claim needs, and the
// feedstock that comes aboard with them for the fabricator bays.
export const STORES = 60;
export const STORES_PER_CLAIM = 20;
export const LOADING = 2 * HOUR;
export const feedstock: [Material, number][] = [
  ['metal', 300],
  ['basalt', 200],
];

// A supplied claim pays the task force for its protection twice a day, and
// sends some of what it digs.
export const RETAINER_EVERY = 12 * HOUR;
export const RETAINER_CREDITS = 60;
export const RETAINER_KG = 40;
// Condition comes back by itself while nobody is shooting at the claim.
export const RECOVERY_PER_HOUR = 1;

// Raids. One is called a few hours before it lands. Beaten in that time, it
// costs the claim nothing.
// A raid warning slows a clock running faster than this, so the window can be read.
export const ALARM_RATE = 60;
export const RAID_WINDOW = 10 * HOUR;
export const FIRST_RAID = 6 * HOUR;
export const RAID_EVERY = 2.5 * DAY;
export const RAID_EVERY_LATE = 3.5 * DAY;
export const CLUE_RAID = 4 * HOUR;
export const PLUNDER = 35;
export const PICKET_SAVES = 10;
// A ship on guard covers the one claim. A ship on patrol covers a little of
// all three, and sees the raiders sooner.
export const GUARD_SAVES = 25;
export const PATROL_SAVES = 10;
export const PATROL_WARNS = 3 * HOUR;
export const LINE_WARNS = 2 * HOUR;
export const WEDGE_HURTS = 15;
export const BOUNTY = 150;
// Lying in wait over the claim: they come in close and off their guard, and
// the claim is shot over while they do.
export const AMBUSH_HURTS = 25;
export const AMBUSH_PAYS = 1.5;
export const AMBUSH_COSTS = 8;

export const raidStrengths = ['light', 'heavy', 'clue'] as const;
export type RaidStrength = (typeof raidStrengths)[number];
export type Raider = { name: string; hull: 'vigil' | 'wayfarer' | 'jung-gunboat' | 'jung-corvette'; hp: number };
const light = ['Rust Heron', 'Pale Ledger', 'Tin Saint'];
const heavy: [string, string][] = [
  ['Bleak Harvest', "Widow's Coin"],
  ['Iron Tithe', 'Second Thought'],
  ['Cold Supper', 'Long Odds'],
];
/** Who comes on the nth raid. The clue raid is the one with a Jung-built escort. */
export function raidForce(count: number, strength: RaidStrength): Raider[] {
  if (strength === 'clue')
    return [
      { name: 'Hollow Crown', hull: 'wayfarer', hp: 90 },
      { name: 'Jung gunboat', hull: 'jung-gunboat', hp: 60 },
    ];
  if (strength === 'light') return [{ name: light[count % light.length], hull: 'vigil', hp: 70 }];
  const [lead, second] = heavy[count % heavy.length];
  return [
    { name: lead, hull: 'wayfarer', hp: 80 },
    { name: second, hull: 'vigil', hp: 70 },
  ];
}

// Where a squadron could lie dark. `anchor` is the planet the zone keeps
// step with, `lead` how far round the Sun it lies from that planet, and `au`
// its own distance from the Sun.
export const zones = [
  {
    id: 'hildas',
    name: 'Hilda triangle',
    note: 'Slow rock on the far side of the belt',
    anchor: 'jupiter',
    lead: 180,
    au: 3.97,
  },
  { id: 'greeks', name: 'Greek camp', note: "Jupiter's leading Trojans", anchor: 'jupiter', lead: 60, au: 5.2 },
  { id: 'trojans', name: 'Trojan camp', note: "Jupiter's trailing Trojans", anchor: 'jupiter', lead: -60, au: 5.2 },
  { id: 'himalia', name: 'Himalia group', note: "Jupiter's outer moons", anchor: 'jupiter', lead: 1.5, au: 5.2 },
  { id: 'phoebe', name: 'Phoebe reach', note: "Saturn's outer moons", anchor: 'saturn', lead: 2, au: 9.55 },
  {
    id: 'chiron',
    name: 'Chiron drift',
    note: 'Centaurs between Saturn and Uranus',
    anchor: 'saturn',
    lead: 75,
    au: 13.7,
  },
] as const;
export type ZoneId = (typeof zones)[number]['id'];
export const zoneIds = zones.map((zone) => zone.id) as ZoneId[];

// A recon drone burns all the way and does not brake: it looks as it passes
// and reports by tight beam.
export const DRONE_G = 4;
export const droneSeconds = (km: number) => Math.max(HOUR, Math.sqrt((2 * km * 1000) / (DRONE_G * 9.80665)));

export const HAUL_KG = 600;
export const DRONES_WANTED = 2;

export const incursion = {
  name: 'Jung forward squadron',
  force: ['Strike destroyer', 'Two frigates', 'A fleet tender', 'Gunboats alongside'],
};
