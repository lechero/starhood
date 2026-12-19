import type { Class } from '../flight/registry';
import { registry } from '../flight/registry';

// Port positions are a lane diagram. Schedule times are in simulation days.
// A public transponder carries a class and manifest, never a weapons fit.
export const terminals = [
  { name: 'Highport', body: 'Earth', x: 38, y: 47, export: 'Machinery', need: 'Metals', flag: 'Earth Navy' },
  { name: 'Shackleton', body: 'Moon', x: 54, y: 34, export: 'Propellant', need: 'Ore', flag: 'Selene Combine' },
  { name: 'Phobos Yard', body: 'Mars', x: 75, y: 53, export: 'Food', need: 'Water', flag: 'Mars Navy' },
  { name: 'Ishtar', body: 'Venus', x: 21, y: 68, export: 'Food', need: 'Propellant', flag: 'Orbital Guard' },
  { name: 'Terminator', body: 'Mercury', x: 45, y: 83, export: 'Metals', need: 'Food', flag: 'Earth Navy' },
  { name: 'Occator', body: 'Ceres', x: 26, y: 19, export: 'Water', need: 'Machinery', flag: 'Occator Water Company' },
  { name: 'Rheasilvia', body: 'Vesta', x: 76, y: 14, export: 'Ore', need: 'Propellant', flag: 'Halden Ore' },
  { name: 'Psyche Deep', body: 'Psyche', x: 84, y: 81, export: 'Metals', need: 'Machinery', flag: 'Halden Ore' },
] as const;
type Good = (typeof terminals)[number]['export'];
const base: Record<Good, number> = { Water: 40, Ore: 50, Food: 400, Metals: 450, Propellant: 100, Machinery: 1600 };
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
  id: number;
  name: string;
  hull: Class;
  operator: string;
  from: number;
  to: number;
  start: number;
  end: number;
  cargo: Good | null;
  tonnes: number;
  patrol: boolean;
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
export class Lanes {
  readonly ships: Broadcast[] = [];
  readonly markets = terminals.map((p, i) => ({
    stock: 240 + (i % 3) * 80,
    reserve: 100 + 17 * i,
    inbound: 0,
    consumed: 0,
    price: base[p.need],
  }));
  private tick = 0;
  time = 0;
  constructor() {
    for (const [hull, n] of fleet)
      for (let j = 0; j < n; j++) {
        const id = this.ships.length + 1;
        const patrol = ['Destroyer', 'Cruiser', 'Carrier', 'Frigate', 'Cutter'].includes(hull);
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
                    : (id * 3) % terminals.length;
        const operator = patrol && hull !== 'Frigate' ? terminals[from].flag : registry[hull].operator;
        const s: Broadcast = {
          id,
          name: names[id % 16] + ' ' + String(id).padStart(3, '0'),
          hull,
          operator,
          from,
          to: from,
          start: 0,
          end: 0,
          cargo: null,
          tonnes: 0,
          patrol,
        };
        this.ships.push(s);
        this.dispatch(s, 0);
        const offset = ((s.end - s.start) * ((id * 137) % 201)) / 201;
        s.start -= offset;
        s.end -= offset;
      }
  }
  private dispatch(s: Broadcast, time: number) {
    const from = (s.from = s.to),
      p = terminals[from],
      market = this.markets[from];
    s.start = time;
    s.tonnes = 0;
    s.cargo = null;
    if (s.patrol) {
      s.end = time + 2 + (s.id % 4);
      return;
    }
    if (s.hull === 'Liner') s.to = (from + 1) % 4;
    else {
      // Rank importers by remaining shortage after cargo already on the way.
      let best = -Infinity;
      for (const [i, dest] of terminals.entries()) {
        if (i === from || dest.need !== p.export) continue;
        const m = this.markets[i],
          score = 250 - m.reserve - m.inbound;
        if (score > best) {
          best = score;
          s.to = i;
        }
      }
      if (s.hull === 'Tanker' && from !== 1) s.to = 1;
      else if (s.hull === 'Prospector' && from !== 6) s.to = 6;
      if (s.to === from) s.to = (from + 1) % terminals.length;
      if (terminals[s.to].need === p.export && best > 0) {
        s.tonnes = Math.min(registry[s.hull].hold, market.stock, Math.ceil(best));
        if (s.tonnes) s.cargo = p.export;
        market.stock -= s.tonnes;
        this.markets[s.to].inbound += s.tonnes;
      }
    }
    const q = terminals[s.to];
    const days = Math.hypot(q.x - p.x, q.y - p.y) * 0.65;
    s.end =
      time +
      ((from === 0 && s.to === 1) || (from === 1 && s.to === 0) ? 1.1 : days) * (s.hull === 'Courier' ? 0.74 : 1);
  }
  advance(days: number) {
    if (!Number.isFinite(days) || days <= 0) return;
    this.time += days;
    // Fixed six-hour production ticks keep market and dispatch order stable at warp.
    while ((this.tick + 1) / 4 <= this.time) {
      const day = ++this.tick / 4;
      for (const [i, m] of this.markets.entries()) {
        m.stock = Math.min(800, m.stock + 4);
        const consumed = Math.min(m.reserve, 2 + (i % 4));
        m.reserve -= consumed;
        m.consumed += consumed;
      }
      for (const s of this.ships)
        if (!s.patrol && day >= s.end) {
          const m = this.markets[s.to];
          m.inbound -= s.tonnes;
          m.reserve += s.tonnes;
          this.dispatch(s, day);
        }
      for (const [i, m] of this.markets.entries())
        m.price = Math.round(base[terminals[i].need] * (0.65 + 1.15 * Math.max(0, 1 - m.reserve / 250)));
    }
  }
}
export function locationAt(ship: Broadcast, time: number) {
  const a = terminals[ship.from],
    b = terminals[ship.to];
  const t = (time - ship.start) / (ship.end - ship.start);
  if (ship.patrol) {
    const phase = 2 * Math.PI * t,
      r = 3.4 + (ship.id % 5) * 0.66;
    return { x: a.x + Math.cos(phase) * r, y: a.y + Math.sin(phase) * r, heading: phase + Math.PI / 2 };
  }
  const u = Math.min(1, Math.max(0, t)),
    dx = b.x - a.x,
    dy = b.y - a.y;
  const shift = ((ship.id % 7) - 3) * 0.016;
  const v = 4 * u * (1 - u) * shift,
    d = 4 * (1 - 2 * u) * shift;
  return { x: a.x + dx * u - dy * v, y: a.y + dy * u + dx * v, heading: Math.atan2(dy + dx * d, dx - dy * d) };
}
