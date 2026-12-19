import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { EXHAUST_SPEED } from '../flight/fuel';
import { NoCourseError, planCourse, stationAt, type Order } from '../flight/navigation';
import { Propagator, subtract } from '../flight/propagator';
import { registry } from '../flight/registry';
import { livingSol } from '../world/system';
import { produce } from './production';
import { profile } from './delivery';
import {
  createMarkets,
  price,
  shortage,
  terminals,
  transponders,
  type Bin,
  type Broadcast,
  type Frame,
  type Receipt,
} from './traffic';

interface Offer {
  from: number;
  to: number;
  source: Bin;
  buyer: Bin;
  ship: Broadcast;
  tonnes: number;
  score: number;
}

// Keep long-haul loads within a conservative delta-v budget. The planner still
// has final say after solving departure and braking at the two moving berths.
function capacity(ship: Broadcast, local: boolean) {
  const { hold, tank, dry } = registry[ship.hull];
  return local ? hold : Math.min(hold, Math.floor(tank / Math.expm1(145 / EXHAUST_SPEED) - dry));
}

export class Exchange {
  readonly ships = transponders();
  readonly markets = createMarkets();
  private gravity: Propagator;
  protected nextDispatch: number;
  protected nextTick: number;
  protected retry = new Map<string, number>();
  protected delivered = 0;
  protected last?: Receipt;
  time: number;

  constructor(epoch: number, start = -45 * DAY) {
    this.time = this.nextDispatch = start;
    this.nextTick = start + DAY / 4;
    this.gravity = new Propagator(livingSol, epoch);
  }

  get nextEvent() {
    return Math.min(this.nextTick, this.nextDispatch, ...this.ships.map((s) => s.course?.arrival ?? Infinity));
  }

  bestOffer(): Offer | undefined {
    const gravity = this.gravity;
    gravity.seek(this.time);
    const positions = terminals.map((p) => gravity.position(3 * gravity.layout.indexOf(p.body)));
    let best: Offer | undefined;
    for (const [from, market] of this.markets.entries()) {
      const idle = this.ships
        .filter((s) => !s.patrol && !s.course && s.from === from && s.ready <= this.time)
        .sort((a, b) => a.ready - b.ready);
      if (!idle.length) continue;
      for (const source of market) {
        const surplus = Math.floor(source.stock - source.target);
        if (source.rate <= 0 || surplus < 1) continue;
        for (const [to, imports] of this.markets.entries()) {
          const buyer = imports.find((b) => b.good === source.good && b.rate < 0);
          if (!buyer || !shortage(buyer) || (this.retry.get(from + '-' + to) ?? -Infinity) > this.time) continue;
          const distance = Math.hypot(...subtract(positions[from], positions[to]));
          const available = Math.min(surplus, shortage(buyer));
          // Compare relative margins so inexpensive staples can outbid machinery.
          // Inbound freight closes the bid immediately, but only docking fills the shelves.
          const urgency = shortage(buyer) / buyer.target;
          const margin = price(buyer) / price(source) - 1;
          for (const ship of idle) {
            if (ship.hull === 'Tanker' && !['Water', 'Propellant'].includes(source.good)) continue;
            if (ship.hull === 'Prospector' && !['Ore', 'Metals'].includes(source.good)) continue;
            const tonnes = Math.min(available, capacity(ship, distance < 1e6));
            const score = (urgency * (1 + margin) * Math.sqrt(tonnes)) / (1 + (0.11 * distance) / AU_KM);
            if (tonnes > 0 && (!best || score > best.score)) best = { from, to, source, buyer, ship, tonnes, score };
          }
        }
      }
    }
    return best;
  }

  private dispatch() {
    const offer = this.bestOffer();
    if (!offer) return;
    const { from, to, source, buyer, ship, tonnes } = offer;
    const origin = terminals[from],
      target = terminals[to];
    const mass = profile(ship.hull, tonnes);
    const state = stationAt(this.gravity, origin.body, this.time, [0, 0, 0], origin.slot).state;
    // Bid for this instant only. A blocked window goes back on the board
    // instead of holding a ship, loading inventory or claiming a future sale.
    const order: Order = {
      epoch: this.gravity.epoch,
      origin: origin.body,
      target: target.body,
      state,
      drive: 1,
      longCoast: !(from < 2 && to < 2),
      destinationSlot: target.slot,
      mass,
      fuel: mass.tankKg,
    };
    try {
      ship.course = planCourse(livingSol, order);
    } catch (error) {
      if (!(error instanceof NoCourseError)) throw error;
      this.retry.set(from + '-' + to, this.time + 5 * DAY);
      return;
    }
    this.retry.set(from + '-' + to, this.time + 4 * DAY);
    source.stock -= tonnes;
    buyer.inbound += tonnes;
    ship.to = to;
    ship.tonnes = tonnes;
    ship.cargo = source.good;
    return ship;
  }

  protected runShift() {
    this.markets.forEach((bins, i) => produce(i, bins));
  }

  // This world runs ahead of playback in the worker. Step to the next event,
  // processing simultaneous arrivals before production and the next auction.
  step(): Frame {
    this.time = this.nextEvent;
    const changes: Broadcast[] = [];
    for (const s of this.ships) {
      if (!s.course || s.course.arrival > this.time) continue;
      const bin = this.markets[s.to].find((b) => b.good === s.cargo)!;
      bin.inbound -= s.tonnes;
      bin.stock += s.tonnes;
      this.delivered += s.tonnes;
      this.last = { ship: s.id, to: s.to, cargo: bin.good, tonnes: s.tonnes, time: this.time };
      s.from = s.to;
      s.ready = this.time + DAY / 4;
      s.course = null;
      s.cargo = null;
      s.tonnes = 0;
      changes.push(s);
    }
    if (this.time === this.nextTick) {
      this.nextTick += DAY / 4;
      this.runShift();
    }
    if (this.time === this.nextDispatch) {
      // Seed a few genuine flights before the opening date, then open a
      // launch window every 18 hours. No invented mid-course positions.
      const s = this.dispatch();
      this.nextDispatch += this.time < 0 && s ? 3 * DAY : DAY * 0.75;
      if (s) changes.push(s);
    }
    return {
      time: this.time,
      markets: this.markets.map((bins) => bins.map((bin) => ({ ...bin }))),
      changes: changes.map((s) => ({ ...s })),
      delivered: this.delivered,
      last: this.last,
    };
  }
}
