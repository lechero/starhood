import { burns, fix, legAt, phasingWait, transfer, type Circle, type Fix, type Leg } from './track';

// Standing orders for ships that circle one host. A ship without an entry
// stays on its charted orbit, so the book only ever holds the exceptions.
export type Order = { kind: 'orbit'; radius: number } | { kind: 'rendezvous'; target: string };
// The station ring the fleet is measured against: seconds per turn, km/s, km.
export type Ring = { period: number; speed: number; radius: number };
export type Plan = {
  order: Order;
  depart: number;
  arrive: number;
  // Leaving and arriving burn in km/s.
  deltaV: [number, number];
  legs: Leg[];
};
export type Quote = ({ ok: true } & Plan) | { ok: false; reason: string };
export type Standing = Plan & { hull: string; issued: number };
export type OrderPhase = 'holding' | 'waiting' | 'transfer' | 'arrived';
// How an order that no longer stands ended.
export type Ending = 'flown' | 'replaced' | 'withdrawn';
export type Logged = Standing & { state: Exclude<OrderPhase, 'holding'> | Ending };
export type QuoteOptions = {
  // Engine Δv the class carries for orbit work, in km/s.
  budget?: number;
  // Angle to arrive behind a rendezvous target, in radians.
  trail?: number;
  name?: (hull: string) => string;
};

// Inside the ring the yards are in the way. Past the outer limit the charts
// stop drawing the fleet.
export const orbitLimits = { min: 1.08, max: 1.92 };
// Closer than this two orbits count as one, about 40 km at Earth.
const sameOrbit = 0.003;
// One second in days. A flight that was reset starts a new epoch.
const epochSlack = 1 / 86400;
// Orders the log remembers after they end.
const remembered = 24;

export const totalDeltaV = (plan: Pick<Plan, 'deltaV'>) => plan.deltaV[0] + plan.deltaV[1];
const refused = (reason: string): Quote => ({ ok: false, reason });

export class OrderBook {
  private orders = new Map<string, Standing>();
  // Orbits that withdrawn orders left ships on.
  private stations = new Map<string, Circle>();
  private used = new Map<string, number>();
  // Orders that ended, newest first.
  private past: (Standing & { state: Ending })[] = [];
  private epoch?: number;
  private readonly listeners = new Set<() => void>();

  standing(hull: string) {
    return this.orders.get(hull);
  }

  all() {
    return [...this.orders.values()];
  }

  // Every order given this flight, newest first.
  log(now: number): Logged[] {
    const standing = this.all().map((order) => ({ ...order, state: this.phase(order.hull, now) as Logged['state'] }));
    return [...standing, ...this.past].sort((a, b) => b.issued - a.issued || b.arrive - a.arrive);
  }

  private file(order: Standing, state: Ending) {
    this.past = [{ ...order, state }, ...this.past].slice(0, remembered);
  }

  // Engine Δv this ship has committed to orders, in km/s.
  spent(hull: string) {
    return this.used.get(hull) ?? 0;
  }

  phase(hull: string, now: number): OrderPhase {
    const order = this.orders.get(hull);
    if (!order) return 'holding';
    return now < order.depart ? 'waiting' : now < order.arrive ? 'transfer' : 'arrived';
  }

  // Where an ordered ship is. Undefined leaves it on its charted orbit. A
  // different epoch means the flight was reset, and its orders went with it.
  fix(hull: string, time: number, ring: number, epoch?: number): Fix | undefined {
    if (epoch !== undefined && this.epoch !== undefined && Math.abs(epoch - this.epoch) > epochSlack) this.clear();
    const order = this.orders.get(hull);
    const leg = order ? legAt(order.legs, time) : this.stations.get(hull);
    return leg && fix(leg, time, ring);
  }

  // The next burn any hull has to make.
  next(now: number): { hull: string; time: number; burn: 'first' | 'second' } | undefined {
    return this.all()
      .map((order) =>
        now < order.depart
          ? { hull: order.hull, time: order.depart, burn: 'first' as const }
          : { hull: order.hull, time: order.arrive, burn: 'second' as const },
      )
      .filter((burn) => burn.time > now)
      .sort((a, b) => a.time - b.time)[0];
  }

  // What is left of an order: the transfer still to fly, the burns still to
  // make and the orbit she will hold. Undefined with no order in flight.
  course(hull: string, now: number, ring: number, steps = 48) {
    const order = this.orders.get(hull);
    if (!order || now >= order.arrive) return;
    const from = Math.max(now, order.depart);
    const at = (time: number) => fix(order.legs[1], time, ring);
    return {
      path: Array.from({ length: steps + 1 }, (_, i) => at(from + ((order.arrive - from) * i) / steps)),
      burns: [...(now < order.depart ? [at(order.depart)] : []), at(order.arrive)],
      radius: (order.legs[2] as Circle).radius,
    };
  }

  // The orbit a ship holds now. Undefined between the two burns.
  private holding(hull: string, charted: Circle, now: number) {
    const order = this.orders.get(hull);
    if (!order) return this.stations.get(hull) ?? charted;
    if (now < order.depart) return order.legs[0] as Circle;
    if (now >= order.arrive) return order.legs.at(-1) as Circle;
  }

  // Burns not yet made are handed back when an order is replaced.
  private refund(hull: string, now: number) {
    const order = this.orders.get(hull);
    return order && now < order.depart ? totalDeltaV(order) : 0;
  }

  quote(
    hull: string,
    order: Order,
    now: number,
    ring: Ring,
    chart: (hull: string) => Circle | undefined,
    options: QuoteOptions = {},
  ): Quote {
    const name = options.name ?? ((id: string) => id);
    const charted = chart(hull);
    if (!charted) return refused('Not in orbit here');
    const from = this.holding(hull, charted, now);
    if (!from) return refused('Committed until the second burn');
    let depart = now;
    let radius: number;
    if (order.kind === 'orbit') {
      radius = order.radius;
      if (!(radius >= orbitLimits.min && radius <= orbitLimits.max)) return refused('Outside the fleet’s orbits');
      if (Math.abs(radius - from.radius) < sameOrbit) return refused('Already holds this orbit');
    } else {
      const theirs = order.target === hull ? undefined : chart(order.target);
      if (!theirs) return refused(order.target === hull ? 'Cannot meet herself' : 'Target is not in orbit here');
      const moving = this.orders.get(order.target);
      const target = moving ? (moving.legs.at(-1) as Circle) : (this.stations.get(order.target) ?? theirs);
      radius = target.radius;
      if (Math.abs(radius - from.radius) < sameOrbit)
        return refused('Shares ' + name(order.target) + '’s orbit. Change orbit first to close the gap');
      const wait = phasingWait(from, target, now, ring.period, options.trail, moving?.arrive);
      if (wait === undefined) return refused('No transfer window to ' + name(order.target));
      depart = now + wait;
    }
    const deltaV = burns(from.radius, radius).map((burn) => burn * ring.speed) as [number, number];
    const left = (options.budget ?? Infinity) - this.spent(hull) + this.refund(hull, now);
    if (totalDeltaV({ deltaV }) > left)
      return refused('Needs ' + totalDeltaV({ deltaV }).toFixed(2) + ' km/s, ' + Math.max(0, left).toFixed(2) + ' left');
    const here: Circle = { kind: 'circle', from: now, radius: from.radius, angle: fix(from, now, ring.period).angle };
    const [ellipse, circle] = transfer(here, radius, depart, ring.period);
    return { ok: true, order, depart, arrive: ellipse.until, deltaV, legs: [here, ellipse, circle] };
  }

  issue(hull: string, plan: Plan, now: number, epoch?: number) {
    if (this.phase(hull, now) === 'transfer') return false;
    const before = this.orders.get(hull);
    if (before) this.file(before, now < before.depart ? 'replaced' : 'flown');
    this.used.set(hull, this.spent(hull) - this.refund(hull, now) + totalDeltaV(plan));
    const { order, depart, arrive, deltaV, legs } = plan;
    this.orders.set(hull, { hull, issued: now, order, depart, arrive, deltaV, legs });
    if (epoch !== undefined) this.epoch = epoch;
    this.changed();
    return true;
  }

  // Only before the first burn. The ship keeps the orbit she is on.
  cancel(hull: string, now: number) {
    const order = this.orders.get(hull);
    if (!order || now >= order.depart) return false;
    this.used.set(hull, this.spent(hull) - totalDeltaV(order));
    this.stations.set(hull, order.legs[0] as Circle);
    this.orders.delete(hull);
    this.file(order, 'withdrawn');
    this.changed();
    return true;
  }

  clear() {
    if (!this.orders.size && !this.stations.size && !this.used.size && !this.past.length) return;
    this.orders = new Map();
    this.stations = new Map();
    this.used = new Map();
    this.past = [];
    this.epoch = undefined;
    this.changed();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  save() {
    return JSON.stringify({
      v: 1,
      epoch: this.epoch,
      orders: this.all(),
      stations: [...this.stations],
      used: [...this.used],
      past: this.past,
    });
  }

  // A save this version cannot read is dropped. The ships fall back to
  // their charted orbits, which is always a valid fleet.
  restore(raw: string | null, notify = false) {
    this.read(raw);
    if (notify) this.changed();
  }

  private read(raw: string | null) {
    this.orders = new Map();
    this.stations = new Map();
    this.used = new Map();
    this.past = [];
    this.epoch = undefined;
    try {
      const data = raw && JSON.parse(raw);
      if (data?.v !== 1) return;
      this.orders = new Map(data.orders.map((order: Standing) => [order.hull, order]));
      this.stations = new Map(data.stations);
      this.used = new Map(data.used);
      this.past = data.past ?? [];
      this.epoch = data.epoch;
    } catch {
      this.orders = new Map();
    }
  }
}
