import { TAU } from '../lib/astro/constants';
import { berthId, berthSlot } from '../lib/vessel/orders';
import type { Circle } from '../lib/vessel/track';
import { auroraMetres, inferredLength } from './canon-fleet';
import { capitals, fleetFor, type Capital, type Hull } from './capitals';
import { arsenal, isArmed } from './fleet-arsenal';
import { inspectionLabel } from './fleet-inspection';
import { orbitalPort } from './ship-ports';

// One shape for every vessel a captain can pick on /vessel: the flagship and
// the hulls that circle a world. It is read from the tables that already draw
// the fleet, so a new hull in `capitals` is on the roster without more work.
export type Authority = 'flagship' | 'command' | 'allied' | 'hostile';
export const stationKeys = ['helm', 'tactical', 'flight', 'systems', 'port'] as const;
export type StationKey = (typeof stationKeys)[number];
export const stationNames: Record<StationKey, string> = {
  helm: 'Helm',
  tactical: 'Tactical',
  flight: 'Flight ops',
  systems: 'Systems',
  port: 'Port',
};
export interface Vessel {
  id: 'aurora' | Hull;
  name: string;
  registry?: string;
  faction: string;
  kind: string;
  role: string;
  metres: number;
  color: number;
  authority: Authority;
  battery?: string;
  bays?: string;
  // Sustained thrust in g and the engine Δv kept for orbit work, in km/s.
  drive?: { g: number; deltaV: number };
  // A tender gives reaction mass from her own reserve to a ship in company.
  tender?: boolean;
  capital?: Capital;
}
// A closed station says what to do in its place, and may name the open
// station that does it.
export type Readiness = {
  key: StationKey;
  name: string;
  ready: boolean;
  note: string;
  advice?: string;
  turn?: StationKey;
};

// The EDF and the Alliance sail under the flagship's flag. Their allies keep
// their own chain of command. A Jung hull takes no orders at all.
const flags: Record<string, Authority> = { EDF: 'command', Alliance: 'command', Jung: 'hostile' };
export const authorityFor = (ship: Capital) => flags[ship.faction] ?? 'allied';
export const authorityNames: Record<Authority, string> = {
  flagship: 'Flagship',
  command: 'Under your flag',
  allied: 'Allied',
  hostile: 'Hostile',
};

// The published numbers of the class leaders, from the canon sheets, and the
// number in the title of the later Aurora's first book.
const registries: Partial<Record<Hull, string>> = { defender: 'BV-01', intrepid: 'BV-03', 'ev-01': 'EV-01' };
// Starhood's own figures. Nothing published gives these hulls a thrust or a
// reserve. The frigates match their battle drives in `fleet-orders.ts`.
const drives: Partial<Record<Hull, Vessel['drive']>> = {
  vigil: { g: 0.95, deltaV: 24 },
  wayfarer: { g: 0.95, deltaV: 36 },
  scout: { g: 1.5, deltaV: 30 },
  'ev-01': { g: 1.1, deltaV: 32 },
  defender: { g: 0.48, deltaV: 18 },
  intrepid: { g: 0.4, deltaV: 16 },
};

// The hulls built to carry reaction mass for the others.
const tenders: Hull[] = ['wayfarer'];

export const aurora: Vessel = {
  id: 'aurora',
  name: 'Aurora',
  registry: 'CV-01',
  faction: 'EDF',
  kind: 'Explorer-class carrier',
  role: 'Your flagship. Four quad railguns, six torpedo tubes, three missile banks and two closed fighter bays.',
  metres: auroraMetres,
  color: 0x86e5ff,
  authority: 'flagship',
  battery: 'Railguns, torpedoes and missiles',
  bays: '48 fighters · 12 shuttles',
};

// A sister of a class is entered under the class she flies. The registry, the
// drive figures and the order book belong to the ship that leads it, so a
// sister reports no drive and takes no orders from the flagship.
function enlist(ship: Capital): Vessel {
  const { hull } = ship;
  const leads = !ship.unit;
  const bays = inspectionLabel(ship, 'Bays');
  return {
    id: hull,
    name: ship.name,
    registry: leads ? registries[hull] : undefined,
    faction: ship.faction,
    kind: ship.kind,
    role: ship.role,
    metres: ship.span,
    color: ship.color,
    authority: authorityFor(ship),
    battery: isArmed(hull) ? arsenal[hull].name : undefined,
    // Some hulls show drives or generators where others show bays.
    bays: bays === 'Bays' || bays === 'Falcons' ? bays : undefined,
    drive: leads && flags[ship.faction] === 'command' ? drives[hull] : undefined,
    tender: leads && flags[ship.faction] === 'command' && !!drives[hull] && tenders.includes(hull),
    capital: ship,
  };
}

// The lines of a ship's card: what she is, whose she is and what she carries.
// A drive is listed only for hulls that report theirs to the flagship.
export function particulars(vessel: Vessel): [name: string, value: string][] {
  return [
    ['Class', vessel.kind],
    ['Flag', vessel.faction + ' · ' + authorityNames[vessel.authority]],
    ['Length', Math.round(vessel.metres).toLocaleString('en-US') + ' m' + (inferredLength(vessel.id) ? ' · inferred' : '')],
    ['Battery', vessel.battery ?? 'Unarmed'],
    ['Flight deck', vessel.bays ? (vessel.bays === 'Bays' ? 'Yes' : vessel.bays) : 'None'],
    ...(vessel.drive
      ? ([
          ['Thrust', vessel.drive.g.toFixed(2) + ' g'],
          ['Orbit reserve', vessel.drive.deltaV.toFixed(1) + ' km/s'],
        ] as [string, string][])
      : []),
    ...(vessel.tender ? ([['Stores', 'Reaction mass for ships in company']] as [string, string][]) : []),
  ];
}

// The world whose fleet the flagship commands. The Jung line lies at its own
// worlds in the deep system and is on no roster of this one.
export const fleetHost = capitals[0].id;
export const rosterFor = (host: string) => [aurora, ...fleetFor(host).map(enlist)];
// A hull's own entry, whatever world she lies at. The escort follows Aurora and is on no roster where she goes.
export function vesselOf(hull: string) {
  const ship = capitals.find((item) => item.hull === hull);
  return ship && enlist(ship);
}
// The entry of one ship on a chart: her own, when she is a sister of her class.
export const vesselFor = (ship: Capital) => enlist(ship);
export const commandable = (vessel: Vessel) => vessel.authority === 'command' && !!vessel.drive;

// The eight stations of a world's ring, where a ship under your flag can
// call for reaction mass. The first one leads the ring's own basis, and the
// rest follow an eighth of a turn apart.
const ringStations = 8;
export const berthsFor = (host: string) =>
  Array.from({ length: ringStations }, (_, slot) => ({ id: berthId(slot), name: orbitalPort(host, slot).name }));

// The orbit the charts draw for a hull that has no orders, or for a station
// of the ring. The ring is one unit out and turns once in its own period.
export function charted(host: string) {
  const fleet = capitals.filter((ship) => ship.id === host);
  return (hull: string): Circle | undefined => {
    const slot = berthSlot(hull);
    if (slot !== undefined)
      return slot < ringStations ? { kind: 'circle', from: 0, radius: 1, angle: (TAU * slot) / ringStations } : undefined;
    const ship = fleet.find((item) => item.hull === hull);
    return ship && { kind: 'circle', from: 0, radius: ship.orbit, angle: ship.phase };
  };
}

// What each bridge station can do for this vessel, with the reason when it
// cannot. A closed station stays on the bar, so the answer is always visible.
export function readiness(vessel: Vessel): Readiness[] {
  const flag = vessel.authority === 'flagship';
  const theirs = vessel.faction + ' command';
  const notes: Record<StationKey, [ready: boolean, note: string]> = {
    helm: flag
      ? [true, 'Course, orbit clock and docking']
      : commandable(vessel)
        ? [true, 'Orbit and rendezvous orders']
        : vessel.authority === 'hostile'
          ? [false, 'Hostile. Track her, she takes no orders']
          : [false, theirs + ' holds her helm'],
    // Every hull in orbit has a picture of what is around her, armed or not.
    tactical: flag ? [true, 'Battle stations and weapons'] : [true, vessel.battery ?? 'Unarmed. Contacts only'],
    flight: flag ? [true, vessel.bays!] : vessel.bays ? [true, 'Inspect her bays'] : [false, 'No flight deck'],
    systems: flag
      ? [true, 'Power, shields and damage control']
      : [true, vessel.drive ? 'Class, drive and reserves' : 'What the fleet knows of her'],
    port: flag
      ? [true, 'Berths, jobs, trade and fuel']
      : commandable(vessel)
        ? [true, vessel.tender ? 'Supply ships in company, and call at a station' : 'Call at a station for reaction mass']
        : [false, 'Holds orbit. No berth assigned'],
  };
  // A closed station is not a dead end: it says what the commander can do.
  const reach = 'You give her no orders, but a ship under your flag can be sent to her.';
  const advice: Partial<Record<StationKey, [advice: string, turn?: StationKey]>> = {
    helm: [reach, 'tactical'],
    flight: ['She carries no craft of her own.'],
    port: ['Only ships under your flag call at the stations of the ring. ' + reach, 'tactical'],
  };
  return stationKeys.map((key) => {
    const [ready, note] = notes[key];
    const station: Readiness = { key, name: stationNames[key], ready, note };
    if (ready || !advice[key]) return station;
    return { ...station, advice: advice[key][0], turn: advice[key][1] };
  });
}
