// Who is on the threat board, read from the tables that already place every
// hull: the Jung line at its two worlds, the raiders of the harbour's
// timetable, and the ships of a fight in hand. lib/vessel/threat.ts ranks
// what this gathers.
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { hostileThrust } from '../lib/flight/ranges';
import { reporterLine, type RaidReport } from '../lib/vessel/raid-report';
import { assess, gauge, type Formation, type Sighted, type ThreatBoard } from '../lib/vessel/threat';
import { capitals, fleetKey, fleetPositions, type Capital } from './capitals';
import { isArmed } from './fleet-arsenal';
import { harbour, type HarbourClock } from './harbour';
import { isJungShip, jungAnchorage, jungPicketLine, type JungShip } from './jung-fleet';
import type { DeckStatus } from './ship-ports';
import { isRound, ratedG, type Unit } from './vessel-battle';

// What each Jung class weighs in a fight, 1 to 5. Nothing published gives it.
const jungWeight: Record<JungShip, number> = {
  'jung-battleship': 5,
  'jung-carrier': 5,
  'jung-cruiser': 4,
  'jung-destroyer': 3,
  'jung-striker': 3,
  'jung-launcher': 3,
  'jung-frigate': 2,
  'jung-picket': 2,
  'jung-corvette': 2,
  'jung-gunboat': 1,
  'jung-troopship': 1,
  'jung-station': 0,
  'jung-engineer': 1,
  'jung-miner': 1,
  'jung-tanker': 1,
  'jung-tug': 0,
};
const platformWeight = 5;
const raiderWeight = 1;
const jungLines: Record<string, [tag: string, name: string]> = {
  [jungAnchorage]: ['J1', 'Jung battle line'],
  [jungPicketLine]: ['J2', 'Jung picket line'],
};

type Sky = Pick<DeckStatus, 'state' | 'bodies' | 'orbitFor' | 'escortFix' | 'escortHost'> & HarbourClock;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const worldName = (s: Sky, id: string) => s.bodies.find(({ body }) => body.id === id)?.body.name ?? id;

// The hostile hulls that hold an orbit, world by world.
function jungLine(s: Sky) {
  const formations: Formation[] = [];
  const hulls: Sighted[] = [];
  const hosts = [...new Set(capitals.filter((ship) => ship.faction === 'Jung').map((ship) => ship.id))];
  for (const host of hosts) {
    if (!s.bodies.some(({ body }) => body.id === host)) continue;
    const ring = s.orbitFor(host);
    const [tag, name] = jungLines[host] ?? ['J' + (formations.length + 1), 'Jung squadron'];
    const id = 'jung/' + host;
    formations.push({ id, tag, name, force: 'hostile', world: host, where: worldName(s, host) });
    for (const { ship, offset, tangent, period } of fleetPositions(s, ring)) {
      if (ship.faction !== 'Jung') continue;
      const [weight, drive] = isJungShip(ship.hull)
        ? [jungWeight[ship.hull], hostileThrust[ship.hull]]
        : [platformWeight, hostileThrust['ton-emora']];
      hulls.push({
        id: fleetKey(ship),
        name: ship.name,
        kind: ship.kind,
        force: 'hostile',
        group: id,
        position: add(ring.position, offset),
        // A quarter turn on is a radius long, so the turn rate scales it to a speed.
        velocity: add(ring.velocity, tangent, TAU / period),
        weight: isArmed(ship.hull) ? weight : 0,
        drive,
        doing: 'Holding orbit',
      });
    }
  }
  return { formations, hulls };
}

// Raiders are a danger to a ship that lies within this many of a world's
// ring radii of it: the orbits they prowl, and the haven outside them.
const watersRadii = 3;
// The raiders, each where the timetable has her now. Away from the world
// they work, what the flagship has of them is the local force's report.
function raiders(s: Sky, reports: readonly RaidReport[]) {
  const formations: Formation[] = [];
  const hulls: Sighted[] = [];
  const port = harbour(s);
  const inWaters = (host: string) => {
    const ring = s.orbitFor(host);
    const [x, y, z] = s.state.position;
    return Math.hypot(x - ring.position[0], y - ring.position[1], z - ring.position[2]) <= watersRadii * ring.radius;
  };
  for (const seen of port.sightings) {
    if (seen.kind !== 'pirate') continue;
    const home = port.schedule.runners.find((runner) => runner.id === seen.id)?.home;
    const host = home?.[0] ?? seen.host;
    const id = 'raiders/' + host;
    if (!formations.some((formation) => formation.id === id)) {
      const haven = home && port.place(home[1])?.name;
      const report = reports.find((item) => item.world === host);
      formations.push({
        id,
        tag: 'R' + (formations.length + 1),
        name: 'Raiders',
        force: 'pirate',
        world: host,
        where: (haven ? haven + ' · ' : '') + worldName(s, host),
        away: !inWaters(host),
        reportedBy: report && reporterLine(report.reporter),
      });
    }
    const world = s.bodies.find(({ body }) => body.id === seen.host);
    hulls.push({
      id: seen.id,
      name: seen.name,
      kind: 'Raider',
      force: 'pirate',
      group: id,
      position: port.solar(seen),
      // She prowls her own world, and moves with it.
      velocity: world?.velocity ?? [0, 0, 0],
      weight: raiderWeight,
      drive: hostileThrust.raider,
      count: seen.count,
      doing: seen.label,
    });
  }
  return { formations, hulls };
}

// The other side of a fight in hand, placed about the flagship. A battle
// keeps its own metres, so they are scaled to the board's kilometres.
export interface Engagement {
  title: string;
  foe: string;
  flag: Pick<Unit, 'position' | 'velocity'>;
  units: readonly Unit[];
  // What holds each contact, by its number.
  source?: (unit: Unit) => string | undefined;
  // Where the plot has her, and whether it is good enough to read her hull.
  plot?: (unit: Unit) => { position: Vec3; velocity: Vec3; clear: boolean };
}
function engaged(s: Sky, fight: Engagement) {
  const id = 'engaged';
  const metres = (a: Vec3, b: Vec3): Vec3 => [(a[0] - b[0]) / 1000, (a[1] - b[1]) / 1000, (a[2] - b[2]) / 1000];
  const hulls = fight.units
    .filter((unit) => !unit.friendly && !isRound(unit) && unit.hp > 0)
    .map((unit): Sighted => {
      const ship = unit.kind === 'Ship';
      const held = fight.plot?.(unit) ?? { ...unit, clear: true };
      return {
        id: 'battle/' + unit.id,
        name: unit.name,
        kind: ship ? 'Warship' : unit.kind,
        force: 'hostile',
        group: id,
        position: add(s.state.position, metres(held.position, fight.flag.position)),
        velocity: add(s.state.velocity, metres(held.velocity, fight.flag.velocity)),
        weight: ship ? 3 : 1,
        drive: ratedG(unit),
        doing: 'Engaging',
        engaged: true,
        hp: held.clear ? Math.round((100 * unit.hp) / unit.maxHp) : undefined,
        source: fight.source?.(unit),
      };
    });
  const formation: Formation = { id, tag: 'E1', name: fight.foe, force: 'hostile', where: fight.title };
  return { formations: [formation], hulls };
}

// Who would answer a call: the police cutters at sea, and the nearest of them.
function law(s: Sky, own: { position: Vec3; velocity: Vec3 }) {
  const port = harbour(s);
  let cutters = 0;
  let nearest: { name: string; range: number; doing: string } | undefined;
  for (const seen of port.sightings) {
    if (seen.kind !== 'police') continue;
    cutters += seen.count;
    const at = port.solar(seen);
    const range = Math.hypot(at[0] - own.position[0], at[1] - own.position[1], at[2] - own.position[2]);
    if (!nearest || range < nearest.range) nearest = { name: seen.name, range, doing: seen.label };
  }
  return { cutters, nearest };
}

// The board, and what the scope draws beside it: where the Sun lies from the
// flagship, and the law within call.
export type ThreatPicture = ThreatBoard & {
  sun: { range: number; bearing: number };
  law: ReturnType<typeof law>;
};

// The whole picture for the flagship as she lies now. The reports say who
// holds the picture of each world's raiders.
export function threatPicture(s: Sky, fight?: Engagement, reports: readonly RaidReport[] = []): ThreatPicture {
  const parts = [...(fight ? [engaged(s, fight)] : []), jungLine(s), raiders(s, reports)];
  const own = { position: s.state.position, velocity: s.state.velocity };
  const board = assess(
    own,
    parts.flatMap((part) => part.formations),
    parts.flatMap((part) => part.hulls),
  );
  const sun = gauge(own, {
    id: 'sun',
    name: 'Sun',
    kind: 'Star',
    force: 'hostile',
    group: '',
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    weight: 0,
    drive: 0,
    doing: '',
  });
  return { ...board, sun: { range: sun.range, bearing: sun.bearing }, law: law(s, own) };
}

// The hull a board row names, for the charts that can follow her.
export const threatShip = (id: string): Capital | undefined => capitals.find((ship) => fleetKey(ship) === id);
