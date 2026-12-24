import { lengthM } from './aurora/airframes';
import type { Wing } from '../lib/flight/aurora/grid';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { relativeOrbit } from './orbit-track';
import { TAU } from '../lib/astro/constants';
import type { DeckStatus, Port } from './ship-ports';
import { canonFleet, type CanonHull } from './canon-fleet';
import { jungFighter, seiiki } from './canon-craft';
import { orderedPosition } from './vessel-orders';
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
export const fleetKey = (ship: Capital) => 'fleet/' + ship.hull;
export const fleetFor = (id: string) => capitals.filter((ship) => ship.id === id);

// The picker, the chart and Sol's fleet count share one census. Vigil
// can leave her home orbit permanently after an Admiral manoeuvre.
export function orbitalFleet(id: string, s: Pick<DeckStatus, 'escortFix' | 'escortHost'>) {
  const ships = fleetFor(id);
  if (!s.escortFix) return ships;
  const host = s.escortHost ?? 'earth';
  if (s.escortFix.impact || host !== id) return ships.filter((ship) => ship.hull !== 'vigil');
  if (id !== 'earth') ships.push({ ...capitals.find((ship) => ship.hull === 'vigil')!, id });
  return ships;
}

// The equatorial basis in the station ring already turns once per inner
// period. Subtract that phase to propagate each ship at its own angular rate.
// A ship with orders flies the track in the order book instead. Every Earth
// view reads this one function, so all of them show the same transfer.
export function fleetPositions(
  s: Pick<DeckStatus, 'state' | 'escortFix' | 'escortHost'> & { jd?: number },
  ring: ReturnType<DeckStatus['orbitFor']>,
) {
  const elapsed = s.state.elapsed;
  const angle = (period: number) => (TAU * (elapsed % period)) / period;
  return orbitalFleet(ring.host.id, s).map((ship) => {
    if (ship.hull === 'vigil' && s.escortFix) {
      const offset = subtract(s.escortFix.position, ring.position);
      const velocity = subtract(s.escortFix.velocity, ring.velocity);
      const orbit = relativeOrbit(ring, offset, velocity);
      const period = orbit?.period ?? ring.period;
      const tangent = velocity.map((v) => (v * period) / TAU) as Vec3;
      return { ship, period, offset, tangent, live: true, orbit };
    }
    const period = ring.period * ship.orbit ** 1.5;
    const theta = ship.phase + angle(period) - angle(ring.period);
    const at = (t: number) =>
      ring.slots[0].map((x, i) => ship.orbit * (x * Math.cos(t) + ring.slots[2][i] * Math.sin(t))) as Vec3;
    const charted = { ship, period, offset: at(theta), tangent: at(theta + Math.PI / 2) };
    return { ...charted, ...orderedPosition(ship.hull, s, ring) };
  });
}
