import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { Exchange } from '../economy/dispatch';
import { profile } from '../economy/delivery';
import { terminals, type Broadcast } from '../economy/traffic';
import { availableDeltaV, propellant, fuelAt } from '../flight/fuel';
import {
  NoCourseError,
  planCourse,
  stationAt,
  type Course,
  type Order,
} from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { registry } from '../flight/registry';
import { buildShips, openYards, type Yard } from './shipbuilding';
import { recordClose, recordSale, type TradeRecords } from './trade-records';
import { BASE, BUILD_PRICE, BUYERS, keyOf, type Outpost, type OutpostCommand, type BeltCommand } from './belt';
import {
  buildIssue,
  install,
  haulIssue,
  loadLimit,
  planShuttle,
  positionShuttle,
  releaseShuttle,
  shuttleCourse,
  siteFor,
  turnaround,
  type Freighter,
} from './outposts';
import { Mining } from './mining';
import { bestHaul } from './haul';
import { FLEET_LIMIT, HULLS, hasYard, hullPrice, routeIssue, type FleetCommand } from './fleet';
import { ownShipWaits } from './aboard';
import { addLog, type Career, type OwnedShip } from './career';
import { PORTS, type PortId } from './ports';
import { resumeSaved } from './saved-course';
import { livingSol } from './system';
import {
  availableOre,
  loadTonnes,
  maximum,
  portId,
  emptyFreight,
  terminalIndex,
  totalPrice,
  type Command,
  type Freight,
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
  handled?: Command['kind'];
  purchased?: string;
  beltCourse?: Course | null;
  beltNotice?: string;
  // Only a manually piloted arrival should interrupt fast forward.
  arrivals: string[];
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
  private readonly fleet: Freighter[] = [];
  private readonly changes = new Set<Broadcast>();
  private initial = true;
  private readonly mining: Mining;
  private readonly records: TradeRecords;
  private readonly yards: Yard[];

  protected override runShift() {
    super.runShift();
    for (const yard of this.yards) {
      const built = buildShips(yard, this.markets[terminalIndex(yard.port)]);
      if (built) this.log(PORTS[yard.port].name + ' finished a ' + built + '. Ready to buy.');
    }
  }

  constructor(career: Career) {
    const save = career.trade,
      epoch = save?.epoch ?? career.clock.jd;
    super(epoch, save?.time ?? -15 * DAY);
    this.cursor = new Propagator(livingSol, epoch);
    this.career = career;
    this.mining = new Mining(career.id, epoch, save?.belt);
    this.records = structuredClone(save?.records ?? { since: save?.time ?? 0, quotes: [], sales: [] });
    this.yards = save ? structuredClone(save.yards) : openYards();
    // The opening fortnight starts with working factories and a buffer
    // of water at the lunar refinery. Older saves keep their actual stocks.
    if (!save) {
      for (const bins of this.markets) for (const b of bins) if (b.rate > 0) b.stock = 130;
      this.markets[terminalIndex('shackleton')].find((b) => b.good === 'Water')!.stock = 150;
    }
    if (save) {
      this.nextDispatch = save.auction;
      this.nextTick = save.production;
      this.delivered = save.delivered;
      for (const [from, to, until] of save.retry) this.retry.set(terminalIndex(from) + '-' + terminalIndex(to), until);
      for (const [i, bins] of this.markets.entries())
        for (const [j, bin] of bins.entries()) bin.stock = save.stocks[i][j];
      if (!save.records) recordClose(this.records, save.time, this.markets);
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
    }
    for (const s of this.ships) this.changes.add(s);
    for (const [i, owner] of career.ships.entries()) {
      this.enlist(owner, structuredClone(save?.fleet[i] ?? emptyFreight(owner.id)));
    }
  }

  private enlist(owner: OwnedShip, state: Freight) {
    const from = terminalIndex(state.trip?.from ?? owner.dockedAt ?? BASE);
    const vessel: Broadcast = {
      id: this.ships.length + 1 + this.fleet.length,
      owned: true,
      name: owner.name,
      hull: owner.class,
      operator: this.career.captain.name,
      from,
      to: from,
      course: null,
      cargo: state.cargo[0]?.good ?? null,
      tonnes: loadTonnes(state.cargo),
      patrol: false,
      ready: 0,
    };
    if (state.trip) {
      this.restore(vessel, state.trip);
      if (state.service) this.reserve(vessel, state, 1);
    }
    const ship = { owner, state, vessel };
    if (state.shuttle) {
      const site = siteFor(this.mining.state!, state.shuttle);
      positionShuttle(this.career.id, this.cursor.epoch, site, ship);
      if (state.shuttle.flight) vessel.course = shuttleCourse(this.career.id, this.cursor.epoch, site, ship, this.time);
      if (state.shuttle.phase === 'delivery') this.reserve(vessel, state, 1);
    }
    this.fleet.push(ship);
    this.changes.add(vessel);
  }

  private reserve(s: Broadcast, state: Freight, sign: 1 | -1) {
    for (const item of state.cargo) this.markets[s.to].find((b) => b.good === item.good)!.inbound += sign * item.tonnes;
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
    s.course = resumeSaved(this.cursor, this.order(s, plan.to, plan.at, plan.drive, plan.longCoast), plan);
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
    return {
      epoch: this.cursor.epoch,
      time: this.time,
      production: this.nextTick,
      auction: this.nextDispatch,
      retry,
      ...(this.mining.state ? { belt: structuredClone(this.mining.state) } : {}),
      yards: structuredClone(this.yards),
      records: structuredClone(this.records),
      stocks: this.markets.map((bins) => bins.map((b) => b.stock)),
      delivered: this.delivered,
      docks,
      routes,
      fleet: this.fleet.map(({ state, vessel: s }) => ({
        ...structuredClone(state),
        trip: s.course && !state.shuttle ? pack(s.course, s.from, s.to) : null,
      })),
    };
  }

  private log(text: string, at = this.time) {
    this.career = addLog(this.career, this.cursor.epoch + at / DAY, text);
    return text;
  }

  private trade(ship: Freighter, order: TradeOrder) {
    const { state, vessel, owner } = ship;
    const { kind, good, tonnes, total } = order;
    const bin = this.markets[vessel.from].find((b) => b.good === good);
    if (
      !bin ||
      !Number.isInteger(tonnes) ||
      tonnes < 1 ||
      tonnes > maximum(bin, kind, state.cargo, this.career.credits, registry[owner.class].hold)
    )
      return 'Order unavailable. Check stock, hold space and credits.';
    if (total !== totalPrice(bin, kind, tonnes)) return 'The price changed. Review the new total.';
    const item = state.cargo.find((c) => c.good === good);
    let result = '';
    if (kind === 'buy') {
      bin.stock -= tonnes;
      if (item) {
        item.tonnes += tonnes;
        item.cost += total;
      } else state.cargo.push({ good, tonnes, cost: total });
    } else {
      const cost = Math.round((item!.cost * tonnes) / item!.tonnes);
      bin.stock += tonnes;
      item!.tonnes -= tonnes;
      item!.cost -= cost;
      state.cargo = state.cargo.filter((c) => c.tonnes > 0);
      state.profit += total - cost;
      state.delivered += tonnes;
      recordSale(this.records, this.time, this.fleet.indexOf(ship), tonnes, total, cost);
      result = ' · ' + (total >= cost ? '+' : '') + (total - cost) + ' cr net';
    }
    this.career = { ...this.career, credits: this.career.credits + (kind === 'buy' ? -total : total) };
    vessel.tonnes = loadTonnes(state.cargo);
    vessel.cargo = state.cargo[0]?.good ?? null;
    this.changes.add(vessel);
    return this.log(
      owner.name +
        ' · ' +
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

  private purchase(order: Extract<FleetCommand, { kind: 'purchase' }>) {
    const { hull, port } = order;
    if (
      !PORTS[port] ||
      !hasYard(port) ||
      !this.fleet.some(
        ({ vessel: s, owner }) =>
          !s.course && !s.anchorage && owner.id !== this.mining.state?.run?.shipId && portId(s.from) === port,
      )
    )
      return 'Dock a ship at a working shipyard first.';
    if (!HULLS.includes(hull) || order.price !== hullPrice(hull)) return 'Check the shipyard quote.';
    if (this.fleet.length >= FLEET_LIMIT) return 'Fleet capacity reached.';
    if (this.career.credits < order.price) return 'Insufficient credits.';
    const name = order.name.trim();
    if (!name || name.length > 32 || this.fleet.some(({ owner }) => owner.name.toLowerCase() === name.toLowerCase()))
      return 'Choose a unique ship name up to 32 characters.';
    const yard = this.yards.find((y) => y.port === port)!;
    if (yard.queue.includes(hull)) return 'No ready ' + hull + ' here. Check the shipyard for progress.';
    yard.queue.push(hull);
    let n = this.fleet.length + 1;
    while (this.fleet.some((s) => s.owner.id === 'ship-' + n)) n++;
    const id = 'ship-' + n;
    this.career = { ...this.career, credits: this.career.credits - order.price };
    this.enlist(
      {
        id,
        name,
        class: hull,
        fuelKg: registry[hull].tank * 1000,
        drive: 3,
        dockedAt: port,
        allegiance: { faction: 'independents', transponder: true },
      },
      emptyFreight(id),
    );
    return this.log('Bought ' + name + ' · ' + hull + ' at ' + PORTS[port].name + ' for ' + order.price + ' cr.');
  }

  private beltCommand(order: BeltCommand) {
    const b = this.mining.state;
    const run = b?.run;
    if (order.action === 'sell') {
      if (!b || !run || run.phase !== 'sale' || !run.port || run.port === BASE) return 'Dock at an ore buyer first.';
      const bin = this.markets[terminalIndex(run.port)].find((item) => item.good === 'Ore')!;
      const tonnes = run.tonnes;
      const revenue = totalPrice(bin, 'sell', tonnes);
      if (order.tonnes !== tonnes || order.total !== revenue || tonnes + bin.stock + bin.inbound > 2 * bin.target)
        return 'Buyer stock changed. Check the latest quote and storage.';
      bin.stock += tonnes;
      this.career = { ...this.career, credits: this.career.credits + revenue };
      if (run.shipId) {
        const index = this.fleet.findIndex((s) => s.owner.id === run.shipId);
        const ship = this.fleet[index];
        ship.state.profit += revenue;
        ship.state.delivered += tonnes;
        recordSale(this.records, this.time, index, tonnes, revenue, 0);
        this.releaseProspector(run.shipId, terminalIndex(run.port));
      }
      b.receipt = { port: run.port, tonnes, revenue, at: this.time };
      b.run = null;
      return this.log(
        'Sold ' +
          tonnes +
          ' t of mined ore to ' +
          PORTS[run.port].name +
          ' · +' +
          revenue +
          ' cr. ' +
          (run.shipId ? 'Prospector released to fleet.' : 'Loan ship returned to Halden.'),
      );
    }
    if (order.action === 'approach' && order.shipId !== null) {
      const ship = this.fleet.find((s) => s.owner.id === order.shipId);
      if (
        !ship ||
        ship.owner.class !== 'Prospector' ||
        ship.vessel.course ||
        ship.state.service ||
        ship.vessel.tonnes ||
        portId(ship.vessel.from) !== BASE
      )
        return 'Dock an idle, empty Prospector at Rheasilvia Works.';
    }
    return this.log(this.mining.command(order, this.time, this.cursor, this.ships));
  }

  private releaseProspector(id: string, dock: number) {
    const { vessel } = this.fleet.find((s) => s.owner.id === id)!;
    vessel.from = vessel.to = dock;
    this.changes.add(vessel);
  }

  private freeOre(site: Outpost) {
    return availableOre(
      site,
      this.fleet.map((f) => f.state),
    );
  }

  private outpostCommand(order: OutpostCommand) {
    const b = this.mining.state;
    if (!b) return 'Survey and stake an asteroid first.';
    if (order.action === 'build') {
      if (order.batch !== b.batch || b.run?.index !== order.index) return 'Select the current claim.';
      const issue = buildIssue(b, this.time, this.career.credits);
      if (issue) return issue;
      const site = install(b, this.time);
      this.career = { ...this.career, credits: this.career.credits - BUILD_PRICE };
      return this.log('Outpost ' + keyOf(site) + ' · Construction started. −' + BUILD_PRICE + ' cr.');
    }
    if (order.action === 'retire') {
      const site = b.outposts?.find((o) => keyOf(o) === order.site);
      if (!site || site.remaining || site.stock || this.fleet.some((f) => f.state.shuttle?.site === order.site))
        return 'Complete all extraction and deliveries first.';
      b.outposts = b.outposts!.filter((o) => o !== site);
      return this.log('Retired outpost ' + order.site + ' after ' + site.sold + ' t delivered.');
    }
    const index = this.fleet.findIndex((f) => f.owner.id === order.shipId);
    if (index < 0) return 'Unknown ship.';
    const ship = this.fleet[index],
      { owner, state, vessel } = ship;
    if (order.action === 'assign') {
      const site = b.outposts?.find((o) => keyOf(o) === order.site);
      if (!site || !this.freeOre(site)) return 'No unassigned ore at this outpost.';
      if (
        !BUYERS.includes(order.buyer) ||
        !Number.isInteger(order.limit) ||
        order.limit < 1 ||
        order.limit > loadLimit(owner)
      )
        return 'Check the ore buyer and load limit.';
      const issue = haulIssue(this.career, index, state);
      if (issue) return issue;
      state.shuttle = {
        site: order.site,
        from: portId(vessel.from),
        buyer: order.buyer,
        limit: order.limit,
        lot: 0,
        phase: 'berth',
        next: this.time,
        stop: false,
        reason: '',
        flight: null,
      };
      this.dispatchShuttle(ship);
      return this.log(owner.name + ' · Assigned to outpost ' + order.site + ' for ' + PORTS[order.buyer].name + '.');
    }
    if (!state.shuttle) return 'No ore route assigned.';
    if (order.action === 'release' && state.shuttle.phase === 'berth') {
      releaseShuttle(ship);
      this.changes.add(vessel);
      return this.log(owner.name + ' · Released from ore duty.');
    }
    state.shuttle.stop = order.action === 'release';
    return this.log(
      owner.name + (state.shuttle.stop ? ' · Releasing after this delivery.' : ' · Repeating ore deliveries.'),
    );
  }

  private dispatchShuttle(ship: Freighter) {
    const { state, vessel } = ship;
    const route = state.shuttle!;
    const site = siteFor(this.mining.state!, route);
    const bin = this.markets[terminalIndex(route.buyer)].find((b) => b.good === 'Ore')!;
    planShuttle(
      this.career.id,
      this.cursor.epoch,
      site,
      ship,
      this.time,
      this.freeOre(site),
      Math.floor(2 * bin.target - bin.stock - bin.inbound),
    );
    if (route.phase === 'delivery') this.reserve(vessel, state, 1);
    this.changes.add(vessel);
  }

  private dockShuttle(ship: Freighter) {
    const { state, vessel } = ship;
    const r = state.shuttle!;
    const site = siteFor(this.mining.state!, r);
    vessel.course = null;
    r.flight = null;
    this.changes.add(vessel);
    if (r.phase === 'pickup') {
      r.phase = 'loading';
      r.next = Math.max(this.time, site.ready);
      positionShuttle(this.career.id, this.cursor.epoch, site, ship);
      return;
    }
    // Remove this shipment's reservation first, then use the same sale
    // and performance ledger as every other automated trade.
    vessel.from = vessel.to;
    this.reserve(vessel, state, -1);
    const bin = this.markets[vessel.to].find((b) => b.good === 'Ore')!;
    const total = totalPrice(bin, 'sell', r.lot);
    this.trade(ship, { kind: 'sell', good: 'Ore', tonnes: r.lot, port: r.buyer, total });
    site.sold += r.lot;
    site.revenue += total;
    if (r.stop || !this.freeOre(site)) releaseShuttle(ship);
    else turnaround(r, this.time);
  }

  private command(order: Command) {
    if (order.kind === 'outpost') return this.outpostCommand(order);
    if (order.kind === 'belt') return this.beltCommand(order);
    if (order.kind === 'purchase') return this.purchase(order);
    const ship = order.shipId === undefined ? this.fleet[0] : this.fleet.find((s) => s.owner.id === order.shipId);
    if (!ship) return 'Unknown ship.';
    if (ship === this.fleet[0] && ownShipWaits(this.career)) return ownShipWaits(this.career);
    if (ship.state.shuttle) return 'Release this ship from its outpost route first.';
    if (ship.owner.id === this.mining.state?.run?.shipId) return 'This Prospector is on a Belt run.';
    const { owner, state, vessel: s } = ship,
      from = portId(s.from);
    const route = state.service;
    if (order.kind === 'pause' || order.kind === 'resume' || order.kind === 'cancel') {
      if (!route) return 'This ship has no route.';
      if (order.kind === 'cancel') {
        if (s.course) this.reserve(s, state, -1);
        state.service = null;
        return this.log(
          owner.name +
            ' · Route removed. ' +
            (s.course ? 'Finish the current flight and sell manually.' : 'Ready for manual trade.'),
        );
      }
      route.paused = order.kind === 'pause';
      if (!route.paused && !s.course) route.next = Math.max(this.time, route.next);
      return this.log(
        owner.name +
          (route.paused ? (s.course ? ' · Pausing after delivery.' : ' · Route paused.') : ' · Route resumed.'),
      );
    }
    if (s.course) return 'Ship is in flight.';
    if (order.kind === 'assign') {
      if (s.tonnes) return 'Sell the remaining cargo before assigning a route.';
      const issue = routeIssue(order.schedule, owner.class, owner.drive);
      if (issue) return issue;
      if (order.schedule.stops[0].port !== from) return 'Start the route at the current dock.';
      state.service = { ...structuredClone(order.schedule), index: 0, paused: false, next: this.time, reason: '' };
      return this.log(owner.name + ' · Started a repeating route from ' + PORTS[from].name + '.');
    }
    if (route) return 'Remove the route before taking manual control.';
    if (order.kind === 'buy' || order.kind === 'sell') {
      if (from !== order.port) return 'Dock at that station first.';
      return this.trade(ship, order);
    }
    if (
      order.kind !== 'fly' ||
      from !== order.from ||
      order.to === from ||
      !PORTS[order.to] ||
      ![1, 2, 3].includes(order.drive) ||
      order.drive > owner.drive
    )
      return 'Choose another station and a valid drive setting.';
    try {
      s.course = planCourse(livingSol, this.order(s, order.to, this.time, order.drive, order.longCoast));
    } catch (error) {
      if (error instanceof NoCourseError)
        return 'No safe course. Try a longer coast, another thrust setting or a later launch.';
      throw error;
    }
    s.to = terminalIndex(order.to);
    this.changes.add(s);
    return this.log(
      owner.name +
        ' · Departing ' +
        PORTS[from].name +
        ' for ' +
        PORTS[order.to].name +
        ' with ' +
        s.tonnes +
        ' t aboard.',
    );
  }

  private dispatchOwned(ship: Freighter) {
    const { owner, state, vessel: s } = ship,
      route = state.service!;
    const stop = route.stops[route.index],
      to = route.stops[(route.index + 1) % route.stops.length].port;
    const dest = terminalIndex(to);
    const retry = (reason: string) => {
      route.reason = reason;
      route.next = this.time + DAY / 4;
    };
    const load = bestHaul(this.markets, route, route.index, owner.class, this.career.credits);
    if (stop.load !== 'empty' && !load) {
      retry(this.career.credits <= route.reserve ? 'Waiting for credits' : 'Waiting for profitable cargo');
      return;
    }
    // A torch holds constant acceleration as mass changes. Solve the empty
    // trajectory once, then fit a load inside its exact fuel budget.
    let course: Course;
    try {
      course = planCourse(livingSol, this.order(s, to, this.time, route.drive, !(s.from < 2 && dest < 2)));
    } catch (error) {
      if (!(error instanceof NoCourseError)) throw error;
      retry('Waiting for a safe launch window');
      return;
    }
    if (load) {
      let tonnes = load.tonnes;
      while (tonnes > 0 && availableDeltaV(course.startFuel, profile(s.hull, tonnes)) < course.deltaV) tonnes--;
      if (!tonnes) {
        retry('Waiting for a lower fuel cost');
        return;
      }
      course.mass = profile(s.hull, tonnes);
      course.fuelUsed = propellant(course.startFuel, course.deltaV, course.mass);
      const bin = this.markets[s.from].find((b) => b.good === load.good)!;
      this.trade(ship, {
        kind: 'buy',
        port: stop.port,
        good: load.good,
        tonnes,
        total: totalPrice(bin, 'buy', tonnes),
      });
    }
    s.to = dest;
    s.course = course;
    this.reserve(s, state, 1);
    route.reason = '';
    route.next = course.arrival;
    this.changes.add(s);
  }

  private dock(ship: Freighter) {
    const { state, vessel: s } = ship,
      route = state.service;
    s.course = null;
    s.from = s.to;
    this.changes.add(s);
    if (!route)
      return this.log(
        s.name +
          ' · Docked at ' +
          PORTS[portId(s.to)].name +
          '. Tanks refilled.' +
          (s.tonnes ? ' Cargo ready to sell.' : ''),
      );
    this.reserve(s, state, -1);
    for (const item of state.cargo) {
      const bin = this.markets[s.to].find((b) => b.good === item.good)!;
      this.trade(ship, {
        kind: 'sell',
        port: portId(s.to),
        good: item.good,
        tonnes: item.tonnes,
        total: totalPrice(bin, 'sell', item.tonnes),
      });
    }
    route.index = (route.index + 1) % route.stops.length;
    route.next = this.time + DAY / 4;
    route.reason = 'Loading after turnaround';
  }

  private fleetEvent() {
    let next = Infinity;
    for (const { vessel, state } of this.fleet) {
      const route = state.service;
      if (state.shuttle) next = Math.min(next, state.shuttle.next);
      else if (vessel.course) next = Math.min(next, vessel.course.arrival);
      else if (route && !route.paused) next = Math.min(next, route.next);
    }
    return next;
  }

  /** Contracts settle beside the exchange (desk.ts): carry on from the career they settled. */
  adopt(career: Career) {
    this.career = career;
  }

  advance(until: number, command?: Command): Report {
    if (!Number.isFinite(until) || until < this.time) throw new Error('Invalid career time.');
    const arrivals: string[] = [];
    const size = this.fleet.length;
    const oldCourse = this.mining.course;
    let beltNotice = '';
    let message = '',
      save = this.initial || !!command;
    // Process every boundary, even during offline catch-up. At a tie, settle
    // market events then all owned arrivals before spending shared credits.
    while (true) {
      const event = Math.min(this.nextEvent, this.fleetEvent(), this.mining.next);
      if (event > until) break;
      const close = event === this.nextTick;
      if (event === this.nextEvent) {
        for (const s of this.step().changes) {
          this.changes.add(this.ships[s.id - 1]);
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
      this.time = event;
      if (event === this.mining.next) {
        const note = this.mining.step(event);
        const b = this.mining.state!;
        if (b.run?.phase === 'sale' && b.run.port === BASE) {
          if (b.run.shipId) this.releaseProspector(b.run.shipId, terminalIndex(BASE));
          b.run = null;
        }
        if (note) beltNotice = this.log(note);
        save = true;
      }
      for (const ship of this.fleet)
        if (ship.vessel.course?.arrival === event) {
          if (ship.state.shuttle) {
            this.dockShuttle(ship);
            save = true;
            continue;
          }
          const note = this.dock(ship);
          if (note) {
            message = note;
            arrivals.push(ship.owner.id);
          }
          save = true;
        }
      for (const ship of this.fleet) {
        if (ship.state.shuttle && ship.state.shuttle.next <= event) {
          this.dispatchShuttle(ship);
          save = true;
        }
        const route = ship.state.service;
        if (!ship.vessel.course && route && !route.paused && route.next <= event) {
          this.dispatchOwned(ship);
          save = true;
        }
      }
      if (close) recordClose(this.records, event, this.markets);
    }
    this.time = until;
    if (command) {
      message = this.command(command);
      // A new route can depart immediately, but never before its purchase.
      for (const ship of this.fleet) {
        const route = ship.state.service;
        if (!ship.vessel.course && route && !route.paused && route.next <= until) this.dispatchOwned(ship);
      }
    }
    // Commit construction boundaries immediately, even when no player
    // order or vessel arrival triggered this worker report.
    if (
      this.yards.some((yard, i) => {
        const before = this.career.trade?.yards[i];
        return !before || yard.queue.length !== before.queue.length || (!before.remaining && !!yard.remaining);
      })
    )
      save = true;
    const run = this.mining.state?.run;
    const ships = this.fleet.map(({ owner, vessel: s }) =>
      run?.shipId === owner.id
        ? {
            ...owner,
            dockedAt: null,
            fuelKg: this.mining.course ? fuelAt(this.mining.course, until) : run.fuel,
          }
        : {
            ...owner,
            dockedAt: s.course || s.anchorage ? null : portId(s.from),
            fuelKg: s.course ? fuelAt(s.course, until) : registry[owner.class].tank * 1000,
          },
    );
    this.career = {
      ...this.career,
      ships,
      trade: this.snapshot(),
      clock: { ...this.career.clock, jd: this.cursor.epoch + until / DAY },
    };
    const changes = Array.from(this.changes, (s) => ({ ...s }));
    this.changes.clear();
    const sendCourse = this.initial || oldCourse !== this.mining.course;
    this.initial = false;
    return {
      career: this.career,
      changes,
      next: Math.min(this.nextEvent, this.fleetEvent(), this.mining.next),
      message,
      save,
      arrivals,
      ...(sendCourse ? { beltCourse: this.mining.course } : {}),
      beltNotice,
      handled: command?.kind,
      purchased: this.fleet.length > size ? ships.at(-1)!.id : undefined,
    };
  }
}
