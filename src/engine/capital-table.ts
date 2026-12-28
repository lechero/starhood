// Every hull of the live fleet as plain data: names, spans and stations. It
// loads no three.js, so a page can list the ships without drawing one. Where
// they are at a given moment is in capitals.ts.
import { lengthM } from './aurora/airframes';
import type { MerchantId } from './uncharted/merchant-plans';
import type { Wing } from '../lib/flight/aurora/grid';
import { hullDrives } from '../lib/flight/ranges';
import type { Port } from './ship-ports';
import { canonFleet, type CanonHull } from './canon-fleet';
import { jungFighter, seiiki } from './canon-craft';
import {
  isJungCraft,
  jungAnchorage,
  jungCraft,
  jungFleet,
  jungHost,
  jungMetres,
  jungShips,
  jungSmall,
  type JungCraft,
  type JungShip,
} from './jung-fleet';

export const details = ['Hull', 'Battery', 'Bays', 'Scale'] as const;
// Starhood reconstructs the mobile base before its jump systems were salvaged.
export const driveCount = 32;
// Also used by the examples in Karuzara’s repair slips and flight line.
export const modelMetres = { vigil: 720, wayfarer: 630, falcon: 39, karuzara: 60000 };
export type FieldTest = 'idle' | 'linked' | 'isolated';
export type Detail = (typeof details)[number] | 'Section' | 'Weapons';
export type Fighter = Wing | 'falcon' | 'jung' | JungCraft;
// Every small craft shown in the hangar. The yacht carries no guns and fits
// no wing, so she is not a fighter.
export type Craft = Fighter | 'seiiki';
export type Hull = 'ton-emora' | 'vigil' | 'wayfarer' | 'karuzara' | CanonHull | JungShip | Craft;
export const isCanon = (h: Hull): h is CanonHull => h in canonFleet;
export const isFighter = (h: Hull): h is Fighter =>
  h === 'eagle' || h === 'corinari' || h === 'takaran' || h === 'falcon' || h === 'jung' || isJungCraft(h);
// Hostile small craft are shown for recognition. Aurora has no wing of them to fit.
export const isHostile = (h: Hull): h is 'jung' | JungCraft => h === 'jung' || isJungCraft(h);
export const isCraft = (h: Hull): h is Craft => h === 'seiiki' || isFighter(h);
export const wingName: Record<Wing, string> = { eagle: 'Eagle', corinari: 'Corinari', takaran: 'Takaran' };
export type Capital = {
  id: string;
  hull: Hull;
  // A named ship of a class has a chart key of her own.
  unit?: string;
  /** Civilian working hull, independent of the flight class used in saved approaches. */
  merchant?: MerchantId;
  name: string;
  faction: string;
  kind: string;
  role: string;
  color: number;
  span: number;
  orbit: number;
  phase: number;
};
export type OrbitalContact = Port | Capital;

// These are showcase placements and approximate model spans in metres.
// Capital ships have independent orbits. They never occupy a transfer slot.
// `id` is the world a hull circles. Earth keeps her own fleet and her allies.
// Every hostile hull lies in the deep system, far from the inner lanes.
export const capitals: Capital[] = [
  {
    id: 'earth',
    hull: 'avendahl',
    name: 'Avendahl',
    faction: 'Takaran',
    kind: 'Capital battleship',
    role: 'A slab-sided citadel with a blunt armored bow. Twin batteries above and below cover both ends, with six mounts along her flanks.',
    color: 0x78edff,
    span: canonFleet.avendahl.metres,
    orbit: 1.22,
    phase: 2.55,
  },
  {
    id: jungAnchorage,
    hull: 'ton-emora',
    name: 'Ton-Emora',
    faction: 'Jung',
    kind: 'Battle platform',
    role: 'Eight gun arms radiate from a shielded command core. Each carries paired rail batteries and recessed launch bays.',
    color: 0xff9167,
    span: 20000,
    orbit: 1.71,
    phase: -0.71,
  },

  {
    id: 'earth',
    hull: 'karuzara',
    name: 'Karuzara',
    faction: 'Karuzari',
    kind: 'Asteroid base',
    role: 'This mobile-era mining base houses four repair slips and a dedicated launch tunnel for Falcons.',
    color: 0xffc478,
    span: modelMetres.karuzara,
    orbit: 1.55,
    phase: 0.68,
  },
  {
    id: 'earth',
    hull: 'vigil',
    name: 'Vigil',
    faction: 'Alliance',
    kind: 'Screen frigate',
    role: 'A long-range picket with a phased sensor sail, paired point-defense turrets and a recessed patrol bay.',
    color: 0x7de2bd,
    span: modelMetres.vigil,
    orbit: 1.13,
    phase: -1.84,
  },
  {
    id: 'earth',
    hull: 'wayfarer',
    name: 'Wayfarer',
    faction: 'Alliance',
    kind: 'Support frigate',
    role: 'A fleet tender with exposed propellant flasks, a dorsal transfer crane and a protected service deck.',
    color: 0xffac69,
    span: modelMetres.wayfarer,
    orbit: 1.32,
    phase: 1.84,
  },
  {
    id: 'earth',
    hull: 'defender',
    name: 'Defender',
    faction: 'EDF',
    kind: 'Battleship',
    role: 'The first of her class, twice the length of Aurora. A wedge bow leads back to an armored engine castle.',
    color: 0xc4d4ea,
    span: canonFleet.defender.metres,
    orbit: 1.42,
    phase: -0.4,
  },
  {
    id: 'earth',
    hull: 'intrepid',
    name: 'Intrepid',
    faction: 'EDF',
    kind: 'Heavy battleship',
    role: 'The later Defender build trades the sleek bow for three stepped armor boxes and a docking spar astern.',
    color: 0xb3aaff,
    span: canonFleet.intrepid.metres,
    orbit: 1.63,
    phase: 2.95,
  },
  {
    id: 'earth',
    hull: 'cruiser',
    name: 'Takaran cruiser',
    faction: 'Takaran',
    kind: 'Cruiser',
    role: 'A smooth white hull with two cobalt belts. Plasma mounts sit on the bow and the midships sponsons.',
    color: 0x6aa0ff,
    span: canonFleet.cruiser.metres,
    orbit: 1.48,
    phase: -1.25,
  },
  {
    id: 'earth',
    hull: 'battleship',
    name: 'Takaran battleship',
    faction: 'Takaran',
    kind: 'Battleship',
    role: 'Built around her guns. Ten twin turrets and 32 ball mounts ride on four armored wings, the spine and the keel.',
    color: 0x5fb8f5,
    span: canonFleet.battleship.metres,
    orbit: 1.8,
    phase: -2.2,
  },
  {
    id: 'earth',
    hull: 'scout',
    name: 'FTL scout',
    faction: 'EDF',
    kind: 'Scout ship',
    role: 'An unarmed reconnaissance ship. Four domed generators ride behind a smooth crew pod.',
    color: 0xf0f4b4,
    span: canonFleet.scout.metres,
    orbit: 1.18,
    phase: 0.22,
  },
  {
    id: 'earth',
    hull: 'ev-01',
    name: 'Aurora EV-01',
    faction: 'Alliance',
    kind: 'Expedition ship',
    role: 'The later Aurora, a third the length of the first. A long smooth hull carries a raised deck with the bridge on it. Her shape is read from book covers and her length is inferred.',
    color: 0xcfc4ff,
    span: canonFleet['ev-01'].metres,
    orbit: 1.4,
    phase: -1.9,
  },
  // The Jung line. These hulls are Starhood's own designs: see jung-fleet.ts.
  ...jungShips.map((hull): Capital => {
    const { name, kind, role, color, orbit, phase } = jungFleet[hull];
    return { id: jungHost(hull), hull, name, faction: 'Jung', kind, role, color, span: jungMetres[hull], orbit, phase };
  }),
];
// Display the embarked aircraft separately. They do not occupy orbital slots.
const hangar = { id: 'earth', orbit: 0, phase: 0 };
export const fighters: Capital[] = [
  {
    ...hangar,
    hull: 'eagle',
    name: 'Eagle',
    faction: 'EDF',
    kind: 'Carrier fighter',
    role: 'Folding wingtips clear Aurora’s launch tubes and deploy after the nose clears the hull.',
    color: 0x74d5ff,
    span: lengthM.eagle,
  },
  {
    ...hangar,
    hull: 'corinari',
    name: 'Corinari',
    faction: 'Corinair',
    kind: 'Strike fighter',
    role: 'Fixed, forward-swept wings carry two long strike pods. Twin canted fins frame the armored spine.',
    color: 0xff946a,
    span: lengthM.corinari,
  },
  {
    ...hangar,
    hull: 'takaran',
    name: 'Takaran',
    faction: 'Ta’Akar',
    kind: 'Interceptor',
    role: 'A narrow fixed delta with a glazed cockpit, twin intake shoulders and paired pursuit guns.',
    color: 0x76fff1,
    span: lengthM.takaran,
  },
  {
    ...hangar,
    hull: 'falcon',
    name: 'Falcon',
    faction: 'Karuzari',
    kind: 'Jump fighter',
    role: 'Twin field spines surround a tandem cockpit. This heavy craft uses Karuzara’s dedicated launch tunnel.',
    color: 0xcea4ff,
    span: modelMetres.falcon,
  },
  {
    ...hangar,
    hull: 'jung',
    name: 'Jung fighter',
    faction: 'Jung',
    kind: 'Fighter',
    role: 'A long gun block ahead of a single seat. Gull wings, canards and twin canted fins trail three boxed drives.',
    color: 0xff7a52,
    span: jungFighter.metres,
  },
  ...jungCraft.map((hull): Capital => {
    const { name, kind, role, color } = jungSmall[hull];
    return { ...hangar, hull, name, faction: 'Jung', kind, role, color, span: jungMetres[hull] };
  }),
];
export const craft: Capital[] = [
  ...fighters,
  {
    ...hangar,
    hull: 'seiiki',
    name: 'Seiiki',
    faction: 'Independent',
    kind: 'Yacht',
    role: 'Captain Navarro’s yacht Mirai, flown as the Seiiki by Connor Tuplo. A blunt lifting body with a pod on her roof and a drum on each drooping wing.',
    color: 0x9dbdd2,
    span: seiiki.metres,
  },
];

// A second ship of a class in the table: the leader's hull, flag and size
// under her own name. No two ships of one class may lie at the same world,
// because a world's chart tells its hulls apart by class.
type Sister = Pick<Capital, 'id' | 'name' | 'kind' | 'role' | 'orbit' | 'phase'> & { unit: string; color?: number };
function sister(of: Hull, own: Sister): Capital {
  const { faction, color, span } = capitals.find((ship) => ship.hull === of)!;
  return { hull: of, faction, color, span, ...own };
}
// The lunar squadron, on orbits of the Moon's own ring. Every name is Starhood's own.
export const squadrons: Capital[] = [
  sister('defender', {
    id: 'moon',
    unit: 'shackleton',
    name: 'Shackleton',
    kind: 'Battleship',
    role: 'A Defender-class battleship on the lunar station. She holds the high orbit, over the yards and the far-side array.',
    color: 0xd9c9a4,
    orbit: 1.78,
    phase: -2.7,
  }),
  sister('cruiser', {
    id: 'moon',
    unit: 'takaran-picket',
    name: 'Takaran picket',
    kind: 'Cruiser',
    role: 'A Takaran cruiser detached to the Moon. She keeps the watch on the approaches from Earth.',
    color: 0x8fb4ff,
    orbit: 1.55,
    phase: -1.4,
  }),
  sister('wayfarer', {
    id: 'moon',
    unit: 'tranquility',
    name: 'Tranquility',
    kind: 'Support frigate',
    role: 'A fleet tender of the Wayfarer class. She keeps reaction mass for the ships that work the lunar ring.',
    color: 0xffc98a,
    orbit: 1.16,
    phase: 2.6,
  }),
  sister('scout', {
    id: 'moon',
    unit: 'clavius',
    name: 'Clavius',
    kind: 'Scout ship',
    role: 'An unarmed scout in a low lunar orbit, inside the station ring. She surveys the surface between jumps.',
    color: 0xe6f0a0,
    orbit: 0.74,
    phase: 0.9,
  }),
];
// A ship of the fleet with a run of her own between two worlds. `id`, `orbit`
// and `phase` give the station she keeps at her home world, and `run` the one
// she keeps at the other, her drive in g and how long she lies at each end.
// `harbour.ts` times her runs, so she moves with the rest of the traffic.
export type FleetRun = Capital & {
  unit: string;
  run: {
    to: string;
    orbit: number;
    phase: number;
    drive: number;
    // Seconds on station between runs, least and most.
    dwell: [least: number, most: number];
    // Seconds before clock zero that she first took her home station.
    age: number;
  };
};
const hour = 3600;
export const fleetRuns: FleetRun[] = [
  {
    ...sister('wayfarer', {
      id: 'earth',
      unit: 'hadley',
      name: 'Hadley',
      kind: 'Support frigate',
      role: 'A fleet tender on the Earth–Moon run. She carries reaction mass out to the lunar squadron and comes home light.',
      color: 0xffb37a,
      orbit: 1.71,
      phase: 0.4,
    }),
    unit: 'hadley',
    run: { to: 'moon', orbit: 1.28, phase: 2.2, drive: hullDrives.wayfarer.g, dwell: [3 * hour, 7 * hour], age: 12 * hour },
  },
  {
    ...sister('intrepid', {
      id: 'moon',
      unit: 'aristarchus',
      name: 'Aristarchus',
      kind: 'Heavy battleship',
      role: 'A heavy battleship of the later Defender build. She relieves the guard at the Moon and at Earth by turns.',
      color: 0xb9e3a8,
      orbit: 1.28,
      phase: 0.6,
    }),
    unit: 'aristarchus',
    run: { to: 'earth', orbit: 1.71, phase: 1.15, drive: hullDrives.intrepid.g, dwell: [4 * hour, 8 * hour], age: 23 * hour },
  },
  {
    ...sister('scout', {
      id: 'earth',
      unit: 'messier',
      name: 'Messier',
      kind: 'Scout ship',
      role: 'A dispatch scout. She runs orders and survey plates between the Earth fleet and the lunar squadron.',
      color: 0xf3f7c2,
      orbit: 1.71,
      phase: 1.9,
    }),
    unit: 'messier',
    run: { to: 'moon', orbit: 1.28, phase: 1.4, drive: hullDrives.scout.g, dwell: [1 * hour, 3 * hour], age: 8 * hour },
  },
];
// The yard keeps the class length and stern datum. Each named vessel has
// her own external shape, equipment and inspection cameras.
function refit(hull: Hull, faction: string, own: Sister & { unit: MerchantId }): Capital {
  return { ...sister(hull, own), faction, merchant: own.unit };
}
export const merchantShips: Capital[] = [
  refit('ev-01', 'Mars Commonwealth', {
    id: 'mars', unit: 'verdancy', name: 'Verdancy', kind: 'Garden ship', orbit: 1.17, phase: 1.8, color: 0x78df94,
    role: 'Stacked growing trays feed the Phobos shifts. The air scrubbers run on the same pumps as the roots.',
  }),
  refit('wayfarer', 'Mars Commonwealth', {
    id: 'mars', unit: 'riveter', name: 'Riveter', kind: 'Yard tug', orbit: 1.42, phase: -0.8, color: 0xffaa64,
    role: 'A moving repair berth with a rack of spare pumps for the orbital gardens.',
  }),
  refit('cruiser', 'Occator Water Company', {
    id: 'ceres', unit: 'brinicle', name: 'Brinicle', kind: 'Ice trawler', orbit: 1.2, phase: -1.6, color: 0x91e4ff,
    role: 'Cold lockers keep the ice separate from the mineral sludge until the refinery weighs each catch.',
  }),
  refit('wayfarer', 'Occator Water Company', {
    id: 'ceres', unit: 'thawline', name: 'Thawline', kind: 'Cryogenic tender', orbit: 1.45, phase: 1.1, color: 0x66e6d8,
    role: 'A heated collar and mobile slip keep the ice fleet running between cold starts.',
  }),
  refit('scout', 'Ishtar Co-operative', {
    id: 'venus', unit: 'aureole', name: 'Aureole', kind: 'Gas skimmer', orbit: 1.14, phase: 2.1, color: 0xffc362,
    role: 'Samples from balloon trains travel in pressure flasks under the cabin.',
  }),
  refit('wayfarer', 'Ishtar Co-operative', {
    id: 'venus', unit: 'lee-shore', name: 'Lee Shore', kind: 'Balloon tender', orbit: 1.38, phase: -1.2, color: 0x70e2ca,
    role: 'The aerostat sends damaged ships up here for a pressure test and a new skin.',
  }),
  refit('ev-01', 'Earth Accord', {
    id: 'mercury', unit: 'annealer', name: 'Annealer', kind: 'Solar kiln', orbit: 1.24, phase: 0.9, color: 0xff8557,
    role: 'Sunward mirrors fire heat shields. The dark side cools the glass slowly enough to keep it clear.',
  }),
  refit('wayfarer', 'Earth Accord', {
    id: 'mercury', unit: 'penumbra', name: 'Penumbra', kind: 'Shield tender', orbit: 1.51, phase: -1.85, color: 0xc3acff,
    role: 'Crews fit heat tiles in the shadow of a folding screen.',
  }),
  refit('cruiser', 'Halden Ore', {
    id: 'vesta', unit: 'talus', name: 'Talus', kind: 'Quarry barge', orbit: 1.18, phase: -1.1, color: 0xd5a4ff,
    role: 'A barge with a jaw crusher and a deck stacked with dressed stone.',
  }),
  refit('wayfarer', 'Halden Ore', {
    id: 'vesta', unit: 'capstan', name: 'Capstan', kind: 'Rigging tug', orbit: 1.46, phase: 2.2, color: 0xffb661,
    role: 'Heavy winches take the strain off a cracked hull while the welders work.',
  }),
  refit('ev-01', 'Halden Ore', {
    id: 'psyche', unit: 'lodestone', name: 'Lodestone', kind: 'Ore separator', orbit: 1.21, phase: -2.1, color: 0x83aaff,
    role: 'Magnetic drums sort nickel-rich ore before the haulers make their long run sunward.',
  }),
  refit('wayfarer', 'Halden Ore', {
    id: 'psyche', unit: 'lamplighter', name: 'Lamplighter', kind: 'Rescue tender', orbit: 1.48, phase: 1.3, color: 0xffd66a,
    role: 'The only full slip near Psyche Deep carries a spare power bank for stranded cutters.',
  }),
  refit('scout', 'Freehold Salvage', {
    id: 'pallas', unit: 'jackdaw', name: 'Jackdaw', kind: 'Salvage cutter', orbit: 1.16, phase: 1.4, color: 0xea98d9,
    role: 'A cutter with a padded locker for optical glass and a long list of wrecks to strip.',
  }),
  refit('wayfarer', 'Freehold Salvage', {
    id: 'pallas', unit: 'spare-hand', name: 'Spare Hand', kind: 'Reclamation tender', orbit: 1.43, phase: -1.5, color: 0x6edfc7,
    role: 'A repair shop that pays for good scrap and fits refurbished hull plates.',
  }),
];

// A ship's own name on the books: her unit, or her class when she leads it.
export const unitOf = (ship: Capital) => ship.unit ?? ship.hull;
export const fleetKey = (ship: Capital) => 'fleet/' + unitOf(ship);
// The hulls that hold an orbit of a world. A ship on a run holds none for long.
export const fleetFor = (id: string, merchant = false) =>
  [...capitals, ...squadrons, ...(merchant ? merchantShips : [])].filter((ship) => ship.id === id);
// Whether a ship plies a run of her own between two worlds.
export const plies = (ship: Capital): ship is FleetRun => 'run' in ship;
// The ship a chart key names, wherever she lies or sails.
export const shipOf = (key: string) => [...capitals, ...squadrons, ...fleetRuns, ...merchantShips].find((ship) => fleetKey(ship) === key);
