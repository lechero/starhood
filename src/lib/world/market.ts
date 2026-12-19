import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { Exchange } from '../economy/dispatch';
import { profile } from '../economy/delivery';
import { terminals, type Broadcast } from '../economy/traffic';
import { fuelAt } from '../flight/fuel';
import {
  NoCourseError,
  planCourse,
  resumeStationCourse,
  stationAt,
  type Course,
  type Order,
} from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { addLog, type Career } from './career';
import { PORTS, type PortId } from './ports';
import { livingSol } from './system';
import {
  loadTonnes,
  maximum,
  portId,
  tankKg,
  terminalIndex,
  totalPrice,
  type Command,
  type Manifest,
  type TradeOrder,
  type TradeSave,
  type Trip,
} from './trading';

function pack(course: Course, from: number, to: number): Trip {
  const { drive, longCoast, departure, cutoff, brake, arrival, outbound, inbound } = course;
  return {
    from: portId(from),
    to: portId(to),
    at: course.samples[0].elapsed,
    drive,
    longCoast,
    departure,
    cutoff,
    brake,
    arrival,
    outbound,
    inbound,
  };
}

export interface Report {
  career: Career;
  changes: Broadcast[];
  next: number;
  message: string;
  save: boolean;
}

// The exchange in a career never runs ahead of the captain. A purchase
// immediately removes inventory from the next NPC auction, and vice versa.
export class LivingMarket extends Exchange {
  private cursor: Propagator;
  private career: Career;
  private cargo: Manifest;
  private player: Broadcast;
  private readonly changes = new Set<Broadcast>();
  private initial = true;

  constructor(career: Career) {
    const save = career.trade,
      epoch = save?.epoch ?? career.clock.jd;
    super(epoch, save?.time ?? -15 * DAY);
    this.cursor = new Propagator(livingSol, epoch);
    this.career = career;
    this.cargo = save?.cargo.map((item) => ({ ...item })) ?? [];
    const owner = career.ships[0];
    const from = terminalIndex(save?.trip?.from ?? owner.dockedAt!);
    this.player = {
      id: this.ships.length + 1,
      name: owner.name,
      hull: owner.class,
      operator: career.captain.name,
      from,
      to: from,
      course: null,
      cargo: null,
      tonnes: loadTonnes(this.cargo),
      patrol: false,
      ready: 0,
    };

    if (save) {
      this.nextDispatch = save.auction;
      this.nextTick = save.production;
      this.delivered = save.delivered;
      for (const [from, to, until] of save.retry) this.retry.set(terminalIndex(from) + '-' + terminalIndex(to), until);
      for (const [i, bins] of this.markets.entries())
        for (const [j, bin] of bins.entries()) bin.stock = save.stocks[i][j];
      for (const [id, dock, ready] of save.docks) {
        const s = this.ships[id - 1];
        s.from = s.to = terminalIndex(dock);
        s.ready = ready;
      }
      for (const route of save.routes) {
        const s = this.ships[route.id - 1];
        s.tonnes = route.tonnes;
        s.cargo = route.good;
        this.restore(s, route.plan);
        this.markets[s.to].find((b) => b.good === s.cargo)!.inbound += s.tonnes;
      }
      if (save.trip) this.restore(this.player, save.trip);
    }
    for (const s of this.ships) this.changes.add(s);
  }

  private order(s: Broadcast, to: PortId, time: number, drive: number, longCoast: boolean): Order {
    const origin = terminals[s.from],
      dest = terminals[terminalIndex(to)];
    const mass = profile(s.hull, s.tonnes);
    return {
      epoch: this.cursor.epoch,
      state: stationAt(this.cursor, origin.body, time, [0, 0, 0], origin.slot).state,
      origin: origin.body,
      target: dest.body,
      stationSlot: origin.slot,
      destinationSlot: dest.slot,
      drive,
      longCoast,
      mass,
      fuel: mass.tankKg,
    };
  }

  private restore(s: Broadcast, plan: Trip) {
    s.from = terminalIndex(plan.from);
    s.to = terminalIndex(plan.to);
    s.course = resumeStationCourse(this.cursor, this.order(s, plan.to, plan.at, plan.drive, plan.longCoast), plan);
  }

  private snapshot(): TradeSave {
    const routes: TradeSave['routes'] = [],
      docks: TradeSave['docks'] = [],
      retry: TradeSave['retry'] = [];
    for (const s of this.ships) {
      if (s.course) routes.push({ id: s.id, good: s.cargo!, tonnes: s.tonnes, plan: pack(s.course, s.from, s.to) });
      else if (Number.isFinite(s.ready)) docks.push([s.id, portId(s.from), s.ready]);
    }
    for (const [pair, until] of this.retry)
      if (until > this.time) {
        const [a, b] = pair.split('-').map(Number);
        retry.push([portId(a), portId(b), until]);
      }
    const p = this.player;
    return {
      epoch: this.cursor.epoch,
      time: this.time,
      production: this.nextTick,
      auction: this.nextDispatch,
      retry,
      stocks: this.markets.map((bins) => bins.map((b) => b.stock)),
      delivered: this.delivered,
      docks,
      routes,
      cargo: this.cargo.map((item) => ({ ...item })),
      trip: p.course ? pack(p.course, p.from, p.to) : null,
    };
  }

  private log(text: string, at = this.time) {
    this.career = addLog(this.career, this.cursor.epoch + at / DAY, text);
    return text;
  }

  private trade(order: TradeOrder) {
    const { kind, good, tonnes, total } = order;
    const bin = this.markets[this.player.from].find((b) => b.good === good);
    if (!bin || !Number.isInteger(tonnes) || tonnes < 1 || tonnes > maximum(bin, kind, this.cargo, this.career.credits))
      return 'Order unavailable. Check stock, hold space and credits.';
    if (total !== totalPrice(bin, kind, tonnes)) return 'The price changed. Review the new total.';
    const item = this.cargo.find((c) => c.good === good);
    let result = '';
    if (kind === 'buy') {
      bin.stock -= tonnes;
      if (item) {
        item.tonnes += tonnes;
        item.cost += total;
      } else this.cargo.push({ good, tonnes, cost: total });
    } else {
      const cost = Math.round((item!.cost * tonnes) / item!.tonnes);
      bin.stock += tonnes;
      item!.tonnes -= tonnes;
      item!.cost -= cost;
      this.cargo = this.cargo.filter((c) => c.tonnes > 0);
      result = ' · ' + (total >= cost ? '+' : '') + (total - cost) + ' cr net';
    }
    this.career = { ...this.career, credits: this.career.credits + (kind === 'buy' ? -total : total) };
    this.player.tonnes = loadTonnes(this.cargo);
    return this.log(
      (kind === 'buy' ? 'Bought ' : 'Sold ') +
        tonnes +
        ' t ' +
        good +
        ' at ' +
        PORTS[order.port].name +
        ' for ' +
        total +
        ' cr' +
        result,
    );
  }

  private execute(order: Command) {
    const p = this.player,
      from = portId(p.from);
    if (p.course || from !== (order.kind === 'fly' ? order.from : order.port)) return 'Dock at that station first.';
    if (order.kind !== 'fly') return this.trade(order);
    if (
      order.to === from ||
      !PORTS[order.to] ||
      ![1, 2, 3].includes(order.drive) ||
      order.drive > this.career.ships[0].drive
    )
      return 'Choose another station and a valid drive setting.';
    const request = this.order(p, order.to, this.time, order.drive, order.longCoast);
    try {
      p.course = planCourse(livingSol, request);
    } catch (error) {
      if (error instanceof NoCourseError)
        return 'No safe course. Try a longer coast, another thrust setting or a later launch.';
      throw error;
    }
    p.to = terminalIndex(order.to);
    return this.log(
      'Departing ' + PORTS[from].name + ' for ' + PORTS[order.to].name + ' with ' + p.tonnes + ' t aboard.',
    );
  }

  advance(until: number, command?: Command): Report {
    if (!Number.isFinite(until) || until < this.time) throw new Error('Invalid career time.');
    const player = this.player;
    let message = '',
      save = this.initial || !!command;
    // At a shared timestamp, settle freight before accepting the next spot order.
    const settleFreight = (through: number) => {
      while (this.nextEvent <= through) {
        const event = this.step();
        for (const s of event.changes) {
          const ship = this.ships[s.id - 1];
          this.changes.add(ship);
          if (!s.course && this.last?.ship === s.id && this.time >= 0)
            this.log(
              s.name +
                ' delivered ' +
                this.last.tonnes +
                ' t ' +
                this.last.cargo +
                ' to ' +
                PORTS[portId(s.to)].name +
                '.',
            );
        }
      }
    };
    if (player.course && player.course.arrival <= until) {
      const at = player.course.arrival;
      settleFreight(at);
      player.course = null;
      player.from = player.to;
      message = this.log(
        'Docked at ' +
          PORTS[portId(player.to)].name +
          '. Tanks refilled.' +
          (player.tonnes ? ' Cargo ready to sell.' : ''),
        at,
      );
      save = true;
    }
    settleFreight(until);
    this.time = until;
    if (command) message = this.execute(command);
    if (save) this.changes.add(player);
    const ship = {
      ...this.career.ships[0],
      dockedAt: player.course ? null : portId(player.from),
      fuelKg: player.course ? fuelAt(player.course, until) : tankKg,
    };
    this.career = {
      ...this.career,
      ships: [ship, ...this.career.ships.slice(1)],
      trade: this.snapshot(),
      clock: { ...this.career.clock, jd: this.cursor.epoch + until / DAY },
    };
    const changes = Array.from(this.changes, (s) => ({ ...s }));
    this.changes.clear();
    this.initial = false;
    return {
      career: this.career,
      changes,
      next: Math.min(this.nextEvent, player.course?.arrival ?? Infinity),
      message,
      save,
    };
  }
}
