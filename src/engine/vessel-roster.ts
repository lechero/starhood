import { TAU } from '../lib/astro/constants';
import { berthId, berthSlot } from '../lib/vessel/orders';
import type { Circle } from '../lib/vessel/track';
import { auroraMetres } from './canon-fleet';
import { capitals, type Capital, type Hull } from './capitals';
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
  capital?: Capital;
}
export type Readiness = { key: StationKey; name: string; ready: boolean; note: string };

// The EDF and the Alliance sail under the flagship's flag. Their allies keep
// their own chain of command. A Jung hull takes no orders at all.
const flags: Record<string, Authority> = { EDF: 'command', Alliance: 'command', Jung: 'hostile' };
export const authorityNames: Record<Authority, string> = {
  flagship: 'Flagship',
  command: 'Under your flag',
  allied: 'Allied',
  hostile: 'Hostile',
};

// The published numbers of the class leaders, from the canon sheets.
const registries: Partial<Record<Hull, string>> = { defender: 'BV-01', intrepid: 'BV-03' };
// Starhood's own figures. Nothing published gives these hulls a thrust or a
// reserve. The frigates match their battle drives in `fleet-orders.ts`.
const drives: Partial<Record<Hull, Vessel['drive']>> = {
  vigil: { g: 0.95, deltaV: 24 },
  wayfarer: { g: 0.95, deltaV: 36 },
  scout: { g: 1.5, deltaV: 30 },
  defender: { g: 0.48, deltaV: 18 },
  intrepid: { g: 0.4, deltaV: 16 },
};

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

function enlist(ship: Capital): Vessel {
  const { hull } = ship;
  const bays = inspectionLabel(ship, 'Bays');
  return {
    id: hull,
    name: ship.name,
    registry: registries[hull],
    faction: ship.faction,
    kind: ship.kind,
    role: ship.role,
    metres: ship.span,
    color: ship.color,
    authority: flags[ship.faction] ?? 'allied',
    battery: isArmed(hull) ? arsenal[hull].name : undefined,
    // Some hulls show drives or generators where others show bays.
    bays: bays === 'Bays' || bays === 'Falcons' ? bays : undefined,
    drive: flags[ship.faction] === 'command' ? drives[hull] : undefined,
    capital: ship,
  };
}

// The lines of a ship's card: what she is, whose she is and what she carries.
// A drive is listed only for hulls that report theirs to the flagship.
export function particulars(vessel: Vessel): [name: string, value: string][] {
  return [
    ['Class', vessel.kind],
    ['Flag', vessel.faction + ' · ' + authorityNames[vessel.authority]],
    ['Length', Math.round(vessel.metres).toLocaleString('en-US') + ' m'],
    ['Battery', vessel.battery ?? 'Unarmed'],
    ['Flight deck', vessel.bays ? (vessel.bays === 'Bays' ? 'Yes' : vessel.bays) : 'None'],
    ...(vessel.drive
      ? ([
          ['Thrust', vessel.drive.g.toFixed(2) + ' g'],
          ['Orbit reserve', vessel.drive.deltaV.toFixed(1) + ' km/s'],
        ] as [string, string][])
      : []),
  ];
}

// Every hull in `capitals` circles this one world for now.
export const fleetHost = capitals[0].id;
export const rosterFor = (host: string) => [aurora, ...capitals.filter((ship) => ship.id === host).map(enlist)];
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
        ? [true, 'Call at a station for reaction mass']
        : [false, 'Holds orbit. No berth assigned'],
  };
  return stationKeys.map((key) => ({ key, name: stationNames[key], ready: notes[key][0], note: notes[key][1] }));
}
