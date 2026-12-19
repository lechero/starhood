import { orbitPosition, type Vec3 } from '../astro/kepler';
import type { Orbit } from '../astro/types';
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { type Course, stationOrbitAt, sampleCourse } from '../flight/navigation';
import { type Propagator } from '../flight/propagator';
import { type Class, registry, isMerchant } from '../flight/registry';
import { ports } from './delivery';

// A public transponder carries a class and manifest, never a weapons fit.
// Each signed rate is potential local production (+) or input use (-)
// in tonnes/day. A line with missing materials or full storage idles.
const base = { Water: 200, Ore: 50, Food: 400, Metals: 450, Propellant: 100, Machinery: 1600 };
export type Good = keyof typeof base;
export const GOODS = Object.keys(base) as Good[];
interface Terminal {
  name: string;
  body: string;
  slot: number;
  flag: string;
  rates: Partial<Record<Good, number>>;
  /** Additional imports consumed only by the slipway. Append after legacy bins. */
  yardImports?: Good[];
}
export const terminals: Terminal[] = [
  { ...ports.earth, body: 'earth', flag: 'Earth Navy', rates: { Machinery: 4, Water: 3, Metals: -4, Propellant: -1 } },
  {
    ...ports.moon,
    body: 'moon',
    flag: 'Selene Combine',
    rates: { Propellant: 6, Water: -6, Ore: -1 },
    yardImports: ['Metals', 'Machinery'],
  },
  {
    name: 'Phobos Yard',
    body: 'mars',
    slot: 2,
    flag: 'Mars Navy',
    rates: { Food: 3, Water: -2, Metals: -1 },
    yardImports: ['Machinery', 'Propellant'],
  },
  {
    name: 'Ishtar',
    body: 'venus',
    slot: 4,
    flag: 'Orbital Guard',
    rates: { Food: 3, Propellant: -1, Machinery: -0.5 },
  },
  { name: 'Terminator', body: 'mercury', slot: 5, flag: 'Earth Navy', rates: { Metals: 4, Food: -1, Ore: -4 } },
  {
    name: 'Occator',
    body: 'ceres',
    slot: 0,
    flag: 'Occator Water Company',
    rates: { Water: 5, Machinery: -0.5, Food: -1 },
  },
  { name: 'Rheasilvia', body: 'vesta', slot: 6, flag: 'Halden Ore', rates: { Ore: 4, Propellant: -1, Food: -0.5 } },
  {
    name: 'Psyche Deep',
    body: 'psyche',
    slot: 7,
    flag: 'Halden Ore',
    rates: { Metals: 3, Machinery: -0.5, Water: -1 },
  },
  { name: 'Pallas Freehold', body: 'pallas', slot: 2, flag: 'Freehold', rates: { Ore: 2, Food: -0.5, Propellant: -1 } },
];

export interface Bin {
  good: Good;
  rate: number;
  stock: number;
  target: number;
  inbound: number;
}
export const shortage = (bin: Bin) => Math.max(0, Math.floor(bin.target - bin.stock - bin.inbound));
export const price = (bin: Bin) => Math.round(base[bin.good] * (1 + 0.7 * (1 - bin.stock / bin.target)));
export const createMarkets = () =>
  terminals.map(({ rates, yardImports = [] }, i) =>
    [...(Object.keys(rates) as Good[]), ...yardImports].map((good, j): Bin => {
      const rate = rates[good] ?? -1;
      return {
        good,
        rate,
        stock: yardImports.includes(good) ? 180 : rate > 0 ? 175 : 40 + ((i * 41 + j * 13) % 82),
        target: rate > 0 ? 100 : 180,
        inbound: 0,
      };
    }),
  );

const fleet: [Class, number][] = [
  ['Liner', 8],
  ['Hauler', 33],
  ['Bulk freighter', 12],
  ['Tanker', 15],
  ['Prospector', 25],
  ['Destroyer', 6],
  ['Cruiser', 5],
  ['Carrier', 2],
  ['Frigate', 13],
  ['Cutter', 20],
  ['Courier', 24],
];

export interface Broadcast {
  /** Player ships can share a berth but remain individually selectable. */
  owned?: boolean;
  /** A loading berth at a moving Belt outpost. */
  anchorage?: Orbit;
  id: number;
  name: string;
  hull: Class;
  operator: string;
  from: number;
  to: number;
  course: Course | null;
  cargo: Good | null;
  tonnes: number;
  patrol: boolean;
  ready: number;
}
const names = [
  'Vesper',
  'Orion',
  'Calypso',
  'Meridian',
  'Aster',
  'Indigo',
  'Cobalt',
  'Cirrus',
  'Nadir',
  'Nova',
  'Pioneer',
  'Sable',
  'Solis',
  'Rhea',
  'Echo',
  'Aquila',
];

export function transponders() {
  const ships: Broadcast[] = [];
  for (const [hull, n] of fleet)
    for (let j = 0; j < n; j++) {
      const id = ships.length + 1;
      const patrol = !isMerchant(hull);
      const from =
        hull === 'Tanker'
          ? 1
          : hull === 'Prospector'
            ? 6
            : hull === 'Bulk freighter'
              ? 5
              : hull === 'Liner'
                ? j % 4
                : patrol && hull !== 'Cutter'
                  ? (j % 2) * 2
                  : hull === 'Courier' && j % 4 === 0
                    ? 8
                    : (id * 3) % 8;
      const operator = patrol && hull !== 'Frigate' ? terminals[from].flag : registry[hull].operator;

      ships.push({
        id,
        name: names[id % names.length] + ' ' + String(id).padStart(3, '0'),
        hull,
        operator,
        from,
        to: from,
        course: null,
        cargo: null,
        tonnes: 0,
        patrol,
        ready: -Infinity,
      });
    }
  return ships;
}

export const flights = (ships: Broadcast[]) =>
  ships.filter((s) => s.course).sort((a, b) => a.course!.departure - b.course!.departure);

export function berth(gravity: Propagator, port: number, time: number, patrol?: number) {
  const { body, slot } = terminals[port];
  return stationOrbitAt(gravity, body, time, [0, 0, 0], patrol === undefined ? slot : (slot + 1 + (patrol % 7)) % 8);
}

export function locationAt(gravity: Propagator, ship: Broadcast, time: number) {
  if (ship.course) return sampleCourse(ship.course, time);
  if (ship.anchorage) {
    const p = orbitPosition(ship.anchorage, gravity.epoch + time / DAY);
    return { position: p.map((x) => x * AU_KM) as Vec3, velocity: [0, 0, 0] as Vec3 };
  }
  const dock = berth(gravity, ship.from, time, ship.patrol ? ship.id : undefined);
  return { position: dock.position, velocity: dock.orbitalVelocity };
}

export interface Receipt {
  ship: number;
  to: number;
  tonnes: number;
  cargo: Good;
  time: number;
}
export interface Frame {
  time: number;
  markets: Bin[][];
  changes: Broadcast[];
  delivered: number;
  last?: Receipt;
}

// Consume an ordered stream of dispatches, production ticks and exact arrival events.
// The renderer can interpolate up to the next event, never beyond an unsolved order.
export class Lanes {
  readonly ships = transponders();
  revision = 0;
  markets = createMarkets();
  time = 0;
  delivered = 0;
  last?: Receipt;
  private queue: Frame[] = [];
  horizon = -Infinity;

  receive(frame: Frame) {
    this.horizon = frame.time;
    this.queue.push(frame);
    this.advance(0);
  }
  advance(days: number) {
    if (!Number.isFinite(days) || days < 0 || this.horizon < this.time) return;
    this.time = Math.min(this.horizon, this.time + days * DAY);
    while (this.queue.length && this.queue[0].time <= this.time) {
      const f = this.queue.shift()!;
      this.markets = f.markets;
      this.delivered = f.delivered;
      this.last = f.last;
      if (f.changes.length) this.revision++;
      for (const s of f.changes) this.ships[s.id - 1] = s;
    }
  }
}
