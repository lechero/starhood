// The worlds' working traffic, as the charts and the station scene read it.
// `lib/vessel/traffic.ts` keeps the timetable. This file tells it where the
// berths are and which ships run between them, and answers for the clock
// time on the deck.
import { AU_KM, SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { SystemLayout } from '../lib/astro/layout';
import {
  stationBoats,
  TrafficSchedule,
  type CraftKind,
  type Host,
  type Place,
  type Runner,
  type Sighting,
  type Stage,
  type TrafficWorld,
} from '../lib/vessel/traffic';
import type { Circle } from '../lib/vessel/track';
import type { Force, Muster } from '../lib/vessel/security';
import { farWorlds } from '../lib/flight/far-worlds';
import { isLagrange, lagrangePoints, voyageSol } from '../lib/flight/lagrange';
import { pointNames, pointShipIds } from '../lib/world/point-ships';
import { livingSol } from '../lib/world/system';
import { fleetFor, fleetKey, fleetRuns, type FleetRun } from './capitals';
import { stationScale } from './docking';
import { designFor, facilitiesFor, facilityKey, supportRadius, yardOffset } from './facilities';
import { rimRadius } from './orbital-station';
import type { DeckStatus } from './ship-ports';
import { rosterFor } from './vessel-roster';

// What the adapter reads of the deck: the clock, the date and the rings.
export type HarbourClock = Pick<DeckStatus, 'state' | 'jd' | 'orbitFor' | 'departure' | 'bodies'>;

export const kindInk: Record<CraftKind, string> = {
  freighter: '#ffc978',
  shuttle: '#9fe6ff',
  courier: '#dcbcff',
  tug: '#ffe27a',
  escort: '#7dffcf',
  patrol: '#7dffcf',
  police: '#8fb0ff',
  pirate: '#ff6b6b',
  capital: '#cfe0ff',
};
export const kindNames: Record<CraftKind, string> = {
  freighter: 'Freighter',
  shuttle: 'Shuttle',
  courier: 'Courier',
  tug: 'Tug',
  escort: 'Escort',
  patrol: 'Patrol',
  police: 'Police',
  pirate: 'Pirate',
  capital: 'Fleet',
};
// The kinds that keep the peace or break it, as `security.ts` counts them.
export const kindForce: Partial<Record<CraftKind, Force>> = { police: 'police', pirate: 'pirate' };
// A call in hand reads before a ship that is only on her way.
const urgency: Record<Stage, number> = {
  docking: 0,
  'lining-up': 1,
  undocking: 2,
  approaching: 3,
  departing: 4,
  'en-route': 5,
  patrol: 6,
  escorting: 7,
  holding: 8,
  working: 9,
  berthed: 10,
};
export const stageRank = (stage: Stage) => urgency[stage];

// Worlds with traffic of their own. The others see only what passes.
// The way stations have theirs on a deck whose system has them.
const worlds = ['earth', 'moon', 'venus', 'mars', 'jupiter', 'saturn', ...lagrangePoints.map((point) => point.id), ...farWorlds.map((world) => world.id)];
// The rim ports stand this far outside the wheel, in the model's own units,
// and a ship lies a little off them.
const portReach = 22.4;
const standOff = 40;
const freight = [
  'depot',
  'terminal',
  'logistics',
  'foundry',
  'drydock',
  'shipyard',
  'mining',
  'bunker',
  'freeyard',
  'hullworks',
  'sunfarm',
  'icehall',
  'ferryhead',
  'pumpmast',
];
// Where the raiders of the outer reaches lie up: a berth on no chart of the
// port, well outside its ring. The names are Starhood's own.
const havens: Record<string, [name: string, angle: number]> = {
  jupiter: ['Carme Roost', 2.2],
  saturn: ['Phoebe Deep', -1.3],
};
const havenRadius = 1.7;

const circle = (radius: number, angle: number): Circle => ({ kind: 'circle', from: 0, radius, angle });
// The station a ship of the fleet keeps at a world on her run: two points of
// one orbit, half a turn apart, so one is never long in turning to face her
// as she comes in.
const stationOf = (ship: FleetRun, host: string) =>
  ship.id === host
    ? { orbit: ship.orbit, phase: ship.phase }
    : ship.run.to === host
      ? { orbit: ship.run.orbit, phase: ship.run.phase }
      : undefined;
const stationKeys = (ship: FleetRun, host: string) =>
  [0, 1].map((half) => 'roads/' + host + '/' + ship.unit + '/' + half);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const turnZ = ([x, y, z]: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [x * c - y * s, x * s + y * c, z];
};

// The berths of one world, sorted the way the roster asks for them.
interface Sites {
  ring: string[];
  support: string[];
  cargo: string[];
  hulls: string[];
  yard?: string;
  haven?: string;
}

class World implements TrafficWorld {
  hosts: Host[] = [];
  readonly sites = new Map<string, Sites>();
  private readonly layout: SystemLayout;
  // Each ring's plane in km: the direction of angle zero, and a quarter turn on.
  private readonly bases = new Map<string, [Vec3, Vec3]>();
  // The yard now, in km from its world, and the clock time that is true for.
  private yard?: { host: string; place: string; period: number; offset: Vec3; time: number };

  constructor(
    readonly epoch: number,
    s: HarbourClock,
  ) {
    this.layout = new SystemLayout(s.bodies.some(({ body }) => isLagrange(body)) ? voyageSol : livingSol);
    for (const id of worlds) {
      if (!s.bodies.some(({ body }) => body.id === id) || this.layout.indexOf(id) < 0) continue;
      const ring = s.orbitFor(id);
      // The ring's own basis turns once a period. Take the turn off, and the
      // basis stands still: angle zero is where the first station was at clock zero.
      const spin = (TAU * (s.state.elapsed % ring.period)) / ring.period;
      const c = Math.cos(spin),
        n = Math.sin(spin);
      const [a, b] = [ring.slots[0], ring.slots[2]];
      const basis: [Vec3, Vec3] = [
        a.map((x, i) => x * c - b[i] * n) as Vec3,
        a.map((x, i) => x * n + b[i] * c) as Vec3,
      ];
      this.bases.set(id, basis);
      const ports = facilitiesFor(id);
      const outer = ports.filter((port) => (port.slot ?? 0) >= 8).length;
      const sites: Sites = { ring: [], support: [], cargo: [], hulls: [] };
      const places: Place[] = ports.map((port) => {
        const key = facilityKey(port);
        const cargo = freight.includes(designFor(port));
        const berth = (rimRadius(port) + portReach) * stationScale(port) + standOff;
        if (cargo) sites.cargo.push(key);
        if (port.slot === null) {
          // The yard keeps the ecliptic. Give it the ring circle that starts
          // beside it, and let `lift` make up the difference.
          const start = yardOffset({ state: { ...s.state, elapsed: 0 }, departure: null }, ring);
          sites.yard = key;
          this.yard = { host: id, place: key, period: ring.period, offset: start, time: 0 };
          return {
            id: key,
            name: port.name,
            circle: circle(1, Math.atan2(dot(start, basis[1]), dot(start, basis[0]))),
            berth,
            cargo,
            lifted: true,
          };
        }
        (port.slot < 8 ? sites.ring : sites.support).push(key);
        return {
          id: key,
          name: port.name,
          circle:
            port.slot < 8
              ? circle(1, (TAU * port.slot) / 8)
              : circle(supportRadius, 0.4 + (TAU * (port.slot - 8)) / outer),
          berth,
          cargo,
        };
      });
      // A hull that takes no orders keeps her charted circle, so she is a port of call too.
      const allies = new Set(
        rosterFor(id)
          .filter((vessel) => vessel.authority === 'allied')
          .map((vessel) => vessel.id as string),
      );
      for (const ship of fleetFor(id).filter((ship) => allies.has(ship.hull))) {
        const key = fleetKey(ship);
        sites.hulls.push(key);
        places.push({ id: key, name: ship.name, circle: circle(ship.orbit, ship.phase), berth: ship.span / 2 + 220 });
      }
      for (const ship of fleetRuns) {
        const station = stationOf(ship, id);
        if (!station) continue;
        for (const [half, key] of stationKeys(ship, id).entries())
          places.push({
            id: key,
            name: ring.host.name + ' orbit',
            circle: circle(station.orbit, station.phase + half * Math.PI),
            berth: 0,
          });
      }
      const haven = havens[id];
      if (haven) {
        sites.haven = 'haven/' + id;
        places.push({ id: sites.haven, name: haven[0], circle: circle(havenRadius, haven[1]), berth: 600 });
      }
      this.sites.set(id, sites);
      this.hosts.push({ id, name: ring.host.name, period: ring.period, places });
    }
  }

  // The yard may lie where a parked ship holds it. Read it afresh each frame.
  update(s: HarbourClock) {
    const yard = this.yard;
    if (!yard) return;
    const ring = s.orbitFor(yard.host);
    yard.offset = yardOffset(s, ring);
    yard.time = s.state.elapsed;
  }

  centre(host: string, time: number): Vec3 {
    // Only this world: a run is planned from two of them, and there are forty bodies.
    const at = this.layout.positionOf(this.layout.indexOf(host), this.epoch + time / SECONDS_PER_DAY);
    return [at[0] * AU_KM, at[1] * AU_KM, at[2] * AU_KM];
  }

  ringPoint(host: string, angle: number, radius: number): Vec3 {
    const [a, b] = this.bases.get(host)!;
    const c = radius * Math.cos(angle),
      s = radius * Math.sin(angle);
    return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
  }

  lift(host: string, place: string, time: number): Vec3 {
    const yard = this.yard;
    if (!yard || yard.host !== host || yard.place !== place) return [0, 0, 0];
    const at = turnZ(yard.offset, (TAU * (time - yard.time)) / yard.period);
    const { circle } = this.hosts.find((h) => h.id === host)!.places.find((p) => p.id === place)!;
    const flat = this.ringPoint(host, circle.angle + (TAU * time) / yard.period, 1);
    return [at[0] - flat[0], at[1] - flat[1], at[2] - flat[2]];
  }
}

const hour = 3600;
// Who flies a hull of the balance points. A ship that is not here flies the
// usual one of her kind, as `harbour-craft.ts` has it.
const craftOf = new Map(pointShipIds.flatMap((id) => (pointNames[id] ?? []).map((name) => [name, id] as const)));
// The ships that work each world. Every name here is Starhood's own.
function roster(world: World): Runner[] {
  const runners: Runner[] = [];
  const sites = (id: string) => world.sites.get(id);
  let n = 0;
  // Each ship first berthed a different while ago, so the clock opens on a
  // port in the middle of its day.
  const age = (base: number) => base + ((n++ * 37) % 23) * 0.37 * hour;
  const local = (
    host: string,
    kind: CraftKind,
    names: string[],
    home: (s: Sites) => string | undefined,
    calls: (s: Sites) => string[],
    dwell: [number, number],
    more: Partial<Runner> = {},
  ) => {
    const s = sites(host);
    if (!s) return;
    for (const [i, name] of names.entries()) {
      const list = [...new Set(calls(s))];
      const from = home(s) ?? list[i % list.length];
      if (!from || list.length < 2) continue;
      // Each starts from a different berth of her round.
      const start = home(s) ? from : list[(i * 3) % list.length];
      if (!list.includes(start)) list.push(start);
      runners.push({
        id: host + '/' + name.toLowerCase().replaceAll(' ', '-'),
        name,
        kind,
        home: [host, start],
        calls: { [host]: list },
        dwell,
        age: age(9 * hour),
        ...more,
      });
    }
  };
  const line = (
    name: string,
    kind: CraftKind,
    a: string,
    b: string,
    drive: number,
    dwell: [number, number],
    aged: number,
    escort?: string,
  ) => {
    const [from, to] = [sites(a), sites(b)];
    if (!from || !to) return;
    const ends = (s: Sites) => (kind === 'freighter' && s.cargo.length ? s.cargo : s.ring).slice(0, 6);
    const id = 'line/' + name.toLowerCase().replaceAll(' ', '-');
    runners.push({
      id,
      name,
      kind,
      home: [a, ends(from)[n % ends(from).length]],
      calls: { [a]: ends(from), [b]: ends(to) },
      dwell,
      drive,
      age: age(aged),
    });
    if (escort)
      runners.push({
        id: id + '/escort',
        name: escort,
        kind: 'escort',
        count: 2,
        home: [a, ends(from)[0]],
        calls: {},
        dwell: [0, 0],
        lead: id,
        age: 0,
      });
  };

  // Earth: the yard's own shuttles, the ring's hoppers, freight for the
  // support orbit and Karuzara, couriers to the allied hulls and two patrols.
  local(
    'earth',
    'shuttle',
    ['Petrel 31', 'Petrel 32', 'Petrel 33'],
    (s) => s.yard,
    (s) => [...s.ring, ...s.support, ...(s.yard ? [s.yard] : [])],
    [12 * 60, 40 * 60],
  );
  local(
    'earth',
    'shuttle',
    ['Sandpiper', 'Dunlin', 'Plover', 'Turnstone'],
    () => undefined,
    (s) => s.ring,
    [10 * 60, 35 * 60],
  );
  local(
    'earth',
    'freighter',
    ['Calder Vale', 'Hollin Reach', 'Marrowfield', 'Tessaly Dawn', 'Stonehaven'],
    () => undefined,
    (s) => [...s.cargo, ...s.support, ...s.hulls.slice(0, 1)],
    [50 * 60, 150 * 60],
  );
  local(
    'earth',
    'courier',
    ['Lark', 'Pipit', 'Wheatear'],
    () => undefined,
    (s) => [...s.hulls, ...(s.yard ? [s.yard] : []), s.ring[0], s.ring[4], ...s.support.slice(0, 2)],
    [15 * 60, 45 * 60],
  );
  local(
    'earth',
    'patrol',
    ['Sabre flight'],
    (s) => s.ring[1],
    (s) => [s.ring[1], s.ring[2]],
    [12 * 60, 30 * 60],
    { sweep: 2, count: 2 },
  );
  local(
    'earth',
    'patrol',
    ['Lance flight'],
    (s) => s.ring[5],
    (s) => [s.ring[5], s.ring[6]],
    [12 * 60, 30 * 60],
    { sweep: 3, count: 2 },
  );
  // The Moon keeps a smaller port.
  local(
    'moon',
    'shuttle',
    ['Petrel 41', 'Petrel 42'],
    () => undefined,
    (s) => [...s.ring, ...s.support],
    [6 * 60, 18 * 60],
  );
  local(
    'moon',
    'freighter',
    ['Mare Nubium', 'Copernicus Rise'],
    () => undefined,
    (s) => [...s.cargo, ...s.support],
    [25 * 60, 70 * 60],
  );
  local(
    'moon',
    'patrol',
    ['Pike flight'],
    (s) => s.ring[3],
    (s) => [s.ring[3], s.ring[4]],
    [15 * 60, 30 * 60],
    { sweep: 2, count: 2 },
  );
  local(
    'mars',
    'shuttle',
    ['Petrel 51', 'Petrel 52'],
    () => undefined,
    (s) => s.ring,
    [6 * 60, 18 * 60],
  );
  local(
    'mars',
    'freighter',
    ['Tharsis Lady', 'Elysium Run'],
    () => undefined,
    (s) => [...s.cargo, ...s.support],
    [25 * 60, 70 * 60],
  );
  local(
    'venus',
    'shuttle',
    ['Petrel 61'],
    () => undefined,
    (s) => [...s.ring, ...s.support],
    [6 * 60, 18 * 60],
  );
  local(
    'venus',
    'freighter',
    ['Ishtar Trader'],
    () => undefined,
    (s) => [...s.cargo, ...s.support],
    [25 * 60, 70 * 60],
  );
  local(
    'jupiter',
    'freighter',
    ['Galilean Star', 'Amalthea Run'],
    () => undefined,
    (s) => [...s.cargo, ...s.support, ...s.ring],
    [25 * 60, 70 * 60],
  );
  local(
    'saturn',
    'freighter',
    ['Ringward'],
    () => undefined,
    (s) => [...s.cargo, ...s.support, ...s.ring],
    [25 * 60, 70 * 60],
  );
  // The lines between worlds. Earth and the Moon trade every day.
  line('Brightwater', 'freighter', 'earth', 'moon', 1, [40 * 60, 2 * hour], 30 * hour, 'Shield flight');
  line('Selene Star', 'freighter', 'moon', 'earth', 1, [40 * 60, 2 * hour], 47 * hour);
  line('Tidewater', 'freighter', 'earth', 'moon', 1.2, [30 * 60, 90 * 60], 71 * hour);
  line('Luna Mail', 'courier', 'earth', 'moon', 2, [15 * 60, 40 * 60], 19 * hour);
  line('Far Side Mail', 'courier', 'moon', 'earth', 2, [15 * 60, 40 * 60], 9 * hour);
  line('Argyre Trader', 'freighter', 'earth', 'mars', 1, [3 * hour, 9 * hour], 60 * 24 * hour, 'Halberd flight');
  line('Olympus Bound', 'freighter', 'mars', 'earth', 1, [3 * hour, 9 * hour], 37 * 24 * hour);
  line('Morning Star', 'freighter', 'earth', 'venus', 1, [3 * hour, 9 * hour], 25 * 24 * hour);
  line('Vesper Mail', 'courier', 'venus', 'earth', 2, [2 * hour, 5 * hour], 11 * 24 * hour);
  line('Long Haul Ione', 'freighter', 'mars', 'jupiter', 1, [4 * hour, 12 * hour], 90 * 24 * hour);
  line('Cassini Light', 'freighter', 'jupiter', 'saturn', 1.2, [4 * hour, 12 * hour], 120 * 24 * hour);

  // The police. Cutters keep a beat at every inner port and on the lanes
  // between them, so patrolled space is patrolled. One lone cutter answers
  // for Jupiter, and nobody for Saturn.
  const beat = (host: string, name: string, berth: number, sweep: number) =>
    local(
      host,
      'police',
      [name],
      (s) => s.ring[berth],
      (s) => [s.ring[berth], s.ring[(berth + 1) % s.ring.length]],
      [20 * 60, 50 * 60],
      { sweep },
    );
  beat('earth', 'Steadfast', 3, 2);
  beat('earth', 'Resolute', 7, 3);
  beat('moon', 'Wakeful', 1, 2);
  beat('mars', 'Forthright', 2, 2);
  beat('mars', 'Diligent', 6, 3);
  beat('venus', 'Candour', 4, 2);
  beat('jupiter', 'Outrider', 0, 2);
  line('Constant', 'police', 'earth', 'mars', 2, [2 * hour, 5 * hour], 21 * 24 * hour);
  line('Vigilant', 'police', 'earth', 'venus', 2, [2 * hour, 5 * hour], 8 * 24 * hour);
  line('Watchful', 'police', 'earth', 'moon', 2, [20 * 60, 50 * 60], 14 * hour);

  // The raiders. Each lies up at a haven of her own and prowls the world it
  // circles. None runs between worlds: a run between the giants is a straight
  // line here, and in most years that line cuts through the belt.
  const raider = (host: string, name: string, sweep: number) => {
    const haven = sites(host)?.haven;
    if (!haven) return;
    runners.push({
      id: 'raider/' + name.toLowerCase().replaceAll(' ', '-'),
      name,
      kind: 'pirate',
      home: [host, haven],
      calls: { [host]: [haven] },
      dwell: [2 * hour, 7 * hour],
      sweep,
      age: age(14 * hour),
    });
  };
  raider('jupiter', 'Black Kestrel', 3);
  raider('jupiter', 'Cinder Jack', 2);
  raider('saturn', 'Ragged Sal', 3);
  raider('saturn', 'Grinning Moon', 2);
  raider('saturn', 'Long Knife', 4);

  // The fleet's own runs. They come last, so no working ship gives up the
  // berth or the hour she had before them.
  for (const ship of fleetRuns) {
    const { to, drive, dwell, age: aged } = ship.run;
    if (!sites(ship.id) || !sites(to)) continue;
    const home = stationKeys(ship, ship.id);
    runners.push({
      id: fleetKey(ship),
      name: ship.name,
      kind: 'capital',
      hull: ship.hull,
      home: [ship.id, home[0]],
      calls: { [ship.id]: home, [to]: stationKeys(ship, to) },
      dwell,
      drive,
      age: aged,
    });
  }

  // The way stations, after everybody else for the same reason. Each has small
  // craft of its own, and somebody who brings what it sells.
  const around = (host: string, kind: CraftKind, ...names: string[]) =>
    local(
      host,
      kind,
      names,
      () => undefined,
      (s) => s.ring,
      kind === 'tug' ? [20 * 60, 70 * 60] : [10 * 60, 40 * 60],
    );
  around('earth-moon-l1', 'tug', 'Hitch', 'Bollard', 'Snubber');
  around('earth-moon-l1', 'shuttle', 'Petrel 71');
  around('earth-moon-l2', 'courier', 'Pica', 'Night Post');
  around('earth-moon-l4', 'shuttle', 'Hammock', 'Driftwood', 'Petrel 72');
  around('earth-moon-l5', 'tug', 'Anvil', 'Tongs', 'Bellows', 'Hob');
  around('sun-earth-l2', 'tug', 'Icicle', 'Rime');
  around('sun-mars-l5', 'tug', 'Lamplighter', 'Wick');
  around('sun-jupiter-l4', 'shuttle', 'Ajax', 'Little Ajax');
  around('sun-jupiter-l5', 'shuttle', 'Hecuba', 'Cassandra');
  // Nothing runs from Earth to L2: the Moon is in the way.
  line('Long Drink', 'freighter', 'moon', 'earth-moon-l1', 1, [40 * 60, 3 * hour], 16 * hour);
  line('Halfway Mail', 'courier', 'earth', 'earth-moon-l1', 2, [15 * 60, 50 * 60], 12 * hour);
  line('Bridge Mail', 'courier', 'moon', 'earth-moon-l2', 1.5, [15 * 60, 50 * 60], 6 * hour);
  line('Slow Sunday', 'freighter', 'earth', 'earth-moon-l4', 0.5, [2 * hour, 6 * hour], 33 * hour);
  line('Plate and Beam', 'freighter', 'moon', 'earth-moon-l5', 1, [hour, 4 * hour], 27 * hour);
  line('Shakedown', 'freighter', 'earth-moon-l5', 'earth', 1.5, [hour, 4 * hour], 41 * hour);
  line('Winter Stores', 'freighter', 'earth', 'sun-earth-l2', 1, [2 * hour, 5 * hour], 55 * hour);
  line('Nowhere Special', 'freighter', 'mars', 'sun-mars-l5', 1, [3 * hour, 9 * hour], 19 * 24 * hour);
  line('Wooden Horse', 'freighter', 'jupiter', 'sun-jupiter-l4', 1, [4 * hour, 12 * hour], 70 * 24 * hour);
  line('Beware of Gifts', 'freighter', 'jupiter', 'sun-jupiter-l5', 1, [4 * hour, 12 * hour], 84 * 24 * hour);
  // The laboratories, the farm, the old ships and the works that cuts them up.
  around('earth-moon-l3', 'shuttle', 'Quark', 'Strange', 'Charm');
  around('earth-moon-l3', 'tug', 'Magnet', 'Quench');
  around('earth-moon-l4', 'tug', 'Test Flight', 'Small Print');
  around('sun-earth-l1', 'shuttle', 'Parasol', 'Dark Glasses');
  around('sun-earth-l4', 'tug', 'Pallbearer', 'Night Watchman');
  around('sun-earth-l5', 'tug', 'Nip', 'Tuck', 'Crowbar', 'Second Helping');
  around('sun-venus-l4', 'shuttle', 'Bumblebee', 'Ladybird');
  around('sun-venus-l4', 'tug', 'Wheelbarrow');
  line('Peer Review', 'courier', 'earth', 'earth-moon-l3', 1.5, [30 * 60, 2 * hour], 21 * hour);
  line('Cold Bottle', 'freighter', 'earth', 'earth-moon-l3', 0.5, [2 * hour, 6 * hour], 44 * hour);
  line('Sunday Paper', 'courier', 'earth', 'sun-earth-l1', 1.5, [30 * 60, 2 * hour], 30 * hour);
  line('Greengrocer', 'freighter', 'earth', 'sun-venus-l4', 1, [3 * hour, 9 * hour], 9 * 24 * hour);
  line('Beans Again', 'freighter', 'venus', 'sun-venus-l4', 1, [3 * hour, 9 * hour], 13 * 24 * hour);
  line('Viewing Day', 'courier', 'earth', 'sun-earth-l4', 1, [2 * hour, 6 * hour], 11 * 24 * hour);
  line('Long Tow', 'freighter', 'sun-earth-l4', 'sun-earth-l5', 0.5, [4 * hour, 12 * hour], 17 * 24 * hour);
  line('Good as New', 'freighter', 'sun-earth-l5', 'earth', 1, [3 * hour, 9 * hour], 15 * 24 * hour);

  // The Still Watch, at every balance point: a cutter on her beat, and a corvette
  // at the two that are a long way from help. Fighters fly from the Watch houses.
  beat('earth-moon-l1', 'Evening All', 2, 2);
  beat('earth-moon-l2', 'Nothing to See', 4, 2);
  beat('earth-moon-l3', 'Quiet Please', 1, 3);
  beat('earth-moon-l4', 'Mind How You Go', 5, 2);
  beat('earth-moon-l5', 'Move Along', 3, 2);
  beat('sun-earth-l1', 'Lights Out', 2, 2);
  beat('sun-earth-l2', 'Wrap Up Warm', 6, 3);
  beat('sun-earth-l4', 'Now Then', 1, 2);
  beat('sun-earth-l5', 'Hands Off', 4, 2);
  beat('sun-venus-l4', 'Keep Off the Grass', 3, 2);
  beat('sun-mars-l5', 'Who Goes There', 2, 3);
  beat('sun-jupiter-l4', 'Long Arm', 1, 2);
  beat('sun-jupiter-l5', 'Last Warning', 5, 2);
  const flight = (host: string, name: string, berth: number, sweep: number, count: number) =>
    local(
      host,
      'patrol',
      [name],
      (s) => s.ring[berth],
      (s) => [s.ring[berth], s.ring[(berth + 1) % s.ring.length]],
      [12 * 60, 30 * 60],
      { sweep, count },
    );
  flight('earth-moon-l2', 'Whistle flight', 1, 3, 3);
  flight('earth-moon-l4', 'Kettle flight', 0, 2, 2);
  flight('earth-moon-l5', 'Teaspoon flight', 1, 2, 3);
  flight('earth-moon-l5', 'Truncheon flight', 6, 3, 2);
  flight('sun-jupiter-l4', 'Doorstop flight', 3, 2, 2);
  // The rescue tenders keep a beat as well, slowly, with the kettle on.
  flight('earth-moon-l4', 'Hot Water Bottle', 7, 1, 1);
  flight('sun-mars-l5', 'Bedside Manner', 4, 1, 1);
  flight('sun-jupiter-l5', 'Chicken Soup', 2, 1, 1);
  // What has to arrive goes with the Watch.
  line('Strong Room', 'courier', 'earth', 'earth-moon-l5', 1, [hour, 4 * hour], 23 * hour, 'Chaperone flight');
  line('No Visitors', 'courier', 'mars', 'sun-mars-l5', 1, [2 * hour, 7 * hour], 12 * 24 * hour);
  // Trade, and people who have come to look at it.
  line('Heavy Horses', 'freighter', 'earth', 'earth-moon-l5', 0.7, [2 * hour, 6 * hour], 37 * hour);
  line('Sugar Lump', 'freighter', 'earth-moon-l4', 'earth-moon-l5', 0.5, [2 * hour, 6 * hour], 52 * hour);
  line('Nosebag', 'freighter', 'mars', 'sun-mars-l5', 0.8, [3 * hour, 9 * hour], 24 * 24 * hour);
  line('Second Hump', 'freighter', 'moon', 'earth-moon-l2', 0.7, [hour, 4 * hour], 14 * hour);
  line('Last Straw', 'freighter', 'earth', 'earth-moon-l1', 0.7, [hour, 4 * hour], 25 * hour);
  line('Oasis', 'freighter', 'jupiter', 'sun-jupiter-l4', 0.8, [4 * hour, 12 * hour], 61 * 24 * hour);
  line('Day Return', 'shuttle', 'moon', 'earth-moon-l5', 1, [30 * 60, 2 * hour], 18 * hour);
  line('Weekend Away', 'shuttle', 'earth', 'earth-moon-l4', 1, [hour, 3 * hour], 29 * hour);
  line('Window Seat', 'shuttle', 'earth', 'earth-moon-l1', 1, [30 * 60, 2 * hour], 8 * hour);
  line('Mystery Tour', 'shuttle', 'earth', 'sun-earth-l1', 1, [2 * hour, 5 * hour], 46 * hour);
  line('Are We There Yet', 'shuttle', 'earth', 'sun-mars-l5', 1, [3 * hour, 9 * hour], 31 * 24 * hour);
  line('Special Delivery', 'freighter', 'earth', 'sun-earth-l5', 0.8, [3 * hour, 9 * hour], 20 * 24 * hour);
  line('Mind the Corners', 'freighter', 'earth-moon-l5', 'earth-moon-l3', 0.6, [2 * hour, 6 * hour], 58 * hour);
  line('Sorry You Were Out', 'courier', 'earth', 'sun-earth-l2', 1.5, [30 * 60, 2 * hour], 34 * hour);
  line('Left With a Neighbor', 'courier', 'moon', 'earth-moon-l4', 1.5, [20 * 60, hour], 11 * hour);
  for (const runner of runners) runner.craft = craftOf.get(runner.name);
  return runners;
}

// Who keeps the peace at a world and who breaks it: the cutters and raiders
// that work from it, and the hostile hulls that hold its orbit.
const hostileAt = new Map<string, number>();
export function musterAt(host: string, runners: readonly Runner[]): Muster {
  const muster: Muster = {};
  for (const runner of runners) {
    const force = kindForce[runner.kind];
    if (force && host in runner.calls) muster[force] = (muster[force] ?? 0) + (runner.count ?? 1);
  }
  // The fleet table never changes, so each world is counted once.
  let hostile = hostileAt.get(host);
  if (hostile === undefined) {
    hostile = rosterFor(host).filter((vessel) => vessel.authority === 'hostile').length;
    hostileAt.set(host, hostile);
  }
  if (hostile) muster.hostile = hostile;
  return muster;
}

// Raiders that were brought in: each with the clock time her haven is worked
// again. Until then she is on no chart, and no world musters her. The flight
// keeps the record. Whoever holds it says so here.
let lyingLow: Readonly<Record<string, number>> = {};
export function quietRaiders(until: Readonly<Record<string, number>>) {
  lyingLow = until;
}
const low = (id: string, time: number) => (lyingLow[id] ?? 0) > time;

// A leg of a run, sampled once: where the ship is at each of its times, in
// km from one world's centre at that time.
export interface Track {
  from: number;
  until: number;
  points: Vec3[];
}
const trackSteps = 72;
// Seconds ahead that tell which way a ship is making.
export const lookAhead = 20;
const runsByKey = new Map(fleetRuns.map((ship) => [fleetKey(ship), ship]));
// A ship of the fleet on her run, as the chart of one world sees her: where
// she is from its centre, in km, and that far again along the way she makes.
export interface FleetContact {
  ship: FleetRun;
  seen: Sighting;
  offset: Vec3;
  ahead: Vec3;
}

export class Harbour {
  readonly world: World;
  readonly schedule: TrafficSchedule;
  time = 0;
  private seen?: { time: number; quiet: typeof lyingLow; list: Sighting[] };
  private readonly tracks = new Map<string, Track>();
  private readonly placeById = new Map<string, Place>();

  constructor(
    readonly epoch: number,
    s: HarbourClock,
  ) {
    this.world = new World(epoch, s);
    this.schedule = new TrafficSchedule(this.world, roster(this.world));
    for (const host of this.world.hosts) for (const place of host.places) this.placeById.set(place.id, place);
  }

  update(s: HarbourClock) {
    this.time = s.state.elapsed;
    this.world.update(s);
    return this;
  }

  place(id: string) {
    return this.placeById.get(id);
  }

  private readonly musters = new Map<string, Muster>();
  // The roster is fixed for the voyage, so a world's muster is too.
  muster(host: string): Muster {
    let muster = this.musters.get(host);
    if (!muster) this.musters.set(host, (muster = musterAt(host, this.schedule.runners)));
    if (!muster.pirate) return muster;
    // A crew that was brought in is not counted while her haven lies empty.
    let gone = 0;
    for (const runner of this.schedule.runners)
      if (runner.kind === 'pirate' && host in runner.calls && low(runner.id, this.time)) gone += runner.count ?? 1;
    if (!gone) return muster;
    const { pirate, ...rest } = muster;
    return pirate > gone ? { ...rest, pirate: pirate - gone } : rest;
  }

  // Every ship at the deck's clock time. One frame asks several times.
  get sightings() {
    if (this.seen?.time !== this.time || this.seen.quiet !== lyingLow) {
      const list = this.schedule.sightings(this.time);
      const time = this.time;
      this.seen = {
        time,
        quiet: lyingLow,
        list: list.some((seen) => low(seen.id, time)) ? list.filter((seen) => !low(seen.id, time)) : list,
      };
    }
    return this.seen.list;
  }

  // A sighting's place from another world's centre, in km.
  from(seen: Sighting, host: string, offset = seen.offset): Vec3 {
    if (seen.host === host) return offset;
    const a = this.world.centre(seen.host, this.time),
      b = this.world.centre(host, this.time);
    return [offset[0] + a[0] - b[0], offset[1] + a[1] - b[1], offset[2] + a[2] - b[2]];
  }

  // Where a ship is and where she will be a moment on, from one world's
  // centre at each time: two points that give the way she makes there.
  making(seen: Sighting, host: string): [Vec3, Vec3] {
    const soon = this.schedule.sighting(seen.id, this.time + lookAhead);
    const a = this.world.centre(soon.host, this.time + lookAhead),
      b = this.world.centre(host, this.time + lookAhead);
    return [
      this.from(seen, host),
      soon.host === host ? soon.offset : (soon.offset.map((x, i) => x + a[i] - b[i]) as Vec3),
    ];
  }

  // Where one of those ships is and the way she is making, from the world she
  // is at: the nearer of the two while she is under way between them.
  fix(ship: FleetRun) {
    const seen = this.schedule.sighting(fleetKey(ship), this.time);
    const [offset, next] = this.making(seen, seen.host);
    const velocity = next.map((x, i) => (x - offset[i]) / lookAhead) as Vec3;
    return { seen, host: seen.host, offset, velocity };
  }

  // The ships of the fleet that a chart of `host` can see on their runs: on
  // station there, or under way to it or from it.
  fleet(host: string): FleetContact[] {
    const list: FleetContact[] = [];
    for (const seen of this.sightings) {
      const ship = runsByKey.get(seen.id);
      if (!ship || (seen.host !== host && !seen.between?.includes(host))) continue;
      const [offset, next] = this.making(seen, host);
      list.push({ ship, seen, offset, ahead: next.map((x, i) => x - offset[i]) as Vec3 });
    }
    return list;
  }

  // The same place from the Sun.
  solar(seen: Sighting): Vec3 {
    const a = this.world.centre(seen.host, this.time);
    return [seen.offset[0] + a[0], seen.offset[1] + a[1], seen.offset[2] + a[2]];
  }

  // The whole of the leg a ship is on, as a chart of `host` draws it.
  track(seen: Sighting, host: string): Track | undefined {
    if (seen.place || !seen.bound) return;
    const key = seen.id + '|' + host;
    const kept = this.tracks.get(key);
    if (kept?.from === seen.from && kept.until === seen.until) return kept;
    const track = {
      from: seen.from,
      until: seen.until,
      points: this.schedule.course(seen.id, seen.from, host, trackSteps),
    };
    if (track.points.length) this.tracks.set(key, track);
    return track.points.length ? track : undefined;
  }

  // A run between worlds from the Sun: the chart of the whole system draws it.
  solarTrack(seen: Sighting): Track | undefined {
    const first = seen.between?.[0];
    const track = first && this.track(seen, first);
    if (!first || !track) return;
    const key = seen.id + '|sun';
    const kept = this.tracks.get(key);
    if (kept?.from === track.from && kept.until === track.until) return kept;
    const span = track.until - track.from;
    const solar = {
      from: track.from,
      until: track.until,
      points: track.points.map((point, i) => {
        const centre = this.world.centre(first, Math.min(track.until - 1e-3, track.from + (span * i) / trackSteps));
        return [point[0] + centre[0], point[1] + centre[1], point[2] + centre[2]] as Vec3;
      }),
    };
    this.tracks.set(key, solar);
    return solar;
  }

  // The part of a leg still to fly from the deck's clock time, and the part
  // just flown: the course ahead and a short wake.
  legs(seen: Sighting, host: string, wake = 0.08) {
    const track = this.track(seen, host);
    if (!track) return;
    const here = this.from(seen, host);
    const span = track.until - track.from;
    const at = ((this.time - track.from) / span) * trackSteps;
    const next = Math.min(trackSteps, Math.floor(at) + 1);
    const first = Math.max(0, Math.ceil(at - wake * trackSteps));
    return {
      ahead: [here, ...track.points.slice(next)],
      astern: [...track.points.slice(first, next), here],
      // The way she is heading, as two points to project.
      heading: [track.points[Math.max(0, next - 1)], track.points[next]] as [Vec3, Vec3],
    };
  }

  // A station's own boats, and the runners on a call there.
  about(placeId: string, time = this.time) {
    const place = this.placeById.get(placeId);
    if (!place) return { boats: [], callers: [] };
    const seen = time === this.time ? this.sightings : this.schedule.sightings(time);
    return {
      boats: stationBoats(place, time),
      callers: seen.filter((ship) => ship.place === placeId && ship.berth),
    };
  }
}

let open: Harbour | undefined;
// The harbour for this deck. A new voyage, with a new epoch, plans its own.
export function harbour(s: HarbourClock) {
  const epoch = s.jd - s.state.elapsed / SECONDS_PER_DAY;
  if (!open || Math.abs(open.epoch - epoch) > 1e-6) open = new Harbour(epoch, s);
  return open.update(s);
}

/**
 * While no chart asks for them, work out where the other ships have got to, a little in every frame.
 * Opening the chart of Sol in a long game used to do all of it at once, and the page stood still.
 */
export const harbourAhead = (s: HarbourClock, ms = 2) => harbour(s).schedule.ahead(s.state.elapsed, ms);
