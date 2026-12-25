import { parseBook, validWaypoint } from './order-save';
import type { Waypoint } from './waypoint';
import type { Posture } from './signature';
import { burns, fix, legAt, phasing, phasingWait, transfer, type Circle, type Fix, type Leg } from './track';
import { TAU } from '../astro/constants';

// Interplanetary intercepts are timed on the voyage clock. An interceptor
// shadows one contact until recalled or the battle ends, then flies home.
export type InterceptOutcome = 'cleared' | 'disabled' | 'escaped';
export type Intercept = {
  engagement?: string;
  hull: string;
  world: string;
  target: string;
  name: string;
  issued: number;
  arrive: number;
  burn: number;
  returnLeg?: { depart: number; home: number; outcome?: InterceptOutcome };
};

// Shared by reinforcements, unique across repeat visits to the same contact.
export const engagementId = (o: Intercept) => o.engagement ?? [o.world, o.target, o.issued, o.hull].join(':');
export const deploymentId = (o: Intercept) => [o.hull, o.issued].join(':');

export function interceptPhase(order: Intercept, now: number) {
  if (now < order.issued) return 'home';
  const back = order.returnLeg;
  if (back && now >= back.depart) return now >= back.home ? 'home' : 'returning';
  return now < order.arrive ? 'outbound' : 'shadowing';
}

// Standing orders for ships that circle one host. A ship without an entry
// stays on its charted orbit, so the book only ever holds the exceptions.
export type Order = { kind: 'orbit'; radius: number } | { kind: 'rendezvous'; target: string };
// The station ring the fleet is measured against: seconds per turn, km/s, km.
export type Ring = { period: number; speed: number; radius: number };
// What a quote was priced on. The book keeps it to plan a rendezvous again
// when the ship to meet gets new orders.
export type Terms = {
  ring: Ring;
  // Engine Δv the class carries for orbit work, in km/s.
  budget?: number;
  // Angle to arrive behind a rendezvous target, in radians.
  trail?: number;
};
export type Plan = {
  order: Order;
  depart: number;
  arrive: number;
  // Leaving and arriving burn in km/s.
  deltaV: [number, number];
  legs: Leg[];
  terms?: Terms;
};
export type Quote = ({ ok: true } & Plan) | { ok: false; reason: string };
// `revised` is when the book last planned her rendezvous again. `supplied`
// is when she took on reaction mass at the station she was sent to.
export type Standing = Plan & { hull: string; issued: number; revised?: number; supplied?: number };
// The first burn is made when the clock moves past `depart`. Until then the
// order waits and can still be withdrawn.
export type OrderPhase = 'holding' | 'waiting' | 'transfer' | 'arrived';
// How an order that no longer stands ended. The book releases a rendezvous
// when the ship to meet moved somewhere this one cannot follow.
export type Ending = 'flown' | 'replaced' | 'withdrawn' | 'released';
export type Logged = Standing & { state: Exclude<OrderPhase, 'holding'> | Ending };
export type QuoteOptions = Omit<Terms, 'ring'> & { name?: (hull: string) => string };

// Inside the ring the yards are in the way. Past the outer limit the charts
// stop drawing the fleet.
export const orbitLimits = { min: 1.08, max: 1.92 };
// Closer than this two orbits count as one, about 40 km at Earth.
const sameOrbit = 0.003;
// Two ships truly share an orbit only when one was sent onto the other's.
// Laps of a phasing orbit bring a ship back to her own, so they close a gap
// along a shared orbit and no other.
const shared = 1e-9;
// Two ships on one orbit fly in company within this angle, about 140 km.
const nearby = 0.01;
// A ship this close to her place astern of another is there, about 3 km.
const inPlace = 0.0002;
// A phasing orbit may dip this low or swing this high, and take this many
// laps. Lower than the ring by a third still clears the air of the world.
const phasingLimits = { min: 0.62, max: 2.2, laps: 8 };
// One second in days. A flight that was reset starts a new epoch.
const epochSlack = 1 / 86400;
const apart = (a: number, b: number) => Math.abs(a - b) > epochSlack;
// Orders the log remembers after they end.
const remembered = 24;

export const totalDeltaV = (plan: Pick<Plan, 'deltaV'>) => plan.deltaV[0] + plan.deltaV[1];
// A station of the ring as the target of a rendezvous. The chart places it,
// as it places a hull. A ship alongside one can take on reaction mass.
export const berthId = (slot: number) => 'port:' + slot;
// More slots than any ring has. A chart leaves out the ones it does not draw.
const berthSlots = 32;
export const berthSlot = (id: string) => (/^port:\d+$/.test(id) ? Number(id.slice(5)) : undefined);
const refused = (reason: string): Quote => ({ ok: false, reason });

// What is left of a plan to fly, standing or only drafted: the transfer, the
// burns still to make and the orbit held afterwards. Undefined once flown.
export function courseOf(plan: Plan, now: number, ring: number, steps = 48) {
  if (now >= plan.arrive) return;
  const from = Math.max(now, plan.depart);
  const at = (time: number) => fix(plan.legs[1], time, ring);
  // Laps of a phasing orbit retrace one ellipse. Draw it once.
  const span = Math.min(plan.arrive - from, at(from).period);
  return {
    path: Array.from({ length: steps + 1 }, (_, i) => at(from + (span * i) / steps)),
    burns: [...(now <= plan.depart ? [at(plan.depart)] : []), at(plan.arrive)],
    radius: (plan.legs[2] as Circle).radius,
  };
}

export class OrderBook {
  private orders = new Map<string, Standing>();
  private patrols = new Map<string, Intercept>();
  private waypoints = new Map<string, Waypoint>();

  // Orbits that withdrawn orders left ships on.
  private stations = new Map<string, Circle>();
  private used = new Map<string, number>();
  // Where the book is saved, when it is: read before a flight change wipes it.
  source?: () => string | null;
  // What each hull was told to send. A hull without an entry keeps the habit of her flag.
  private emits = new Map<string, Posture>();
  // Orders that ended, newest first.
  private past: (Standing & { state: Ending })[] = [];
  private epoch?: number;
  // The flight this tab is on, as its views last reported it. Never saved.
  private flight?: number;
  private readonly listeners = new Set<(persist: boolean) => void>();

  intercept(hull: string, now: number) {
    const order = this.patrols.get(hull);
    return order && interceptPhase(order, now) !== 'home' ? order : undefined;
  }

  intercepts(now: number) {
    return [...this.patrols.values()].filter((order) => interceptPhase(order, now) !== 'home');
  }

  waypoint(hull: string, now: number) {
    const leg = this.waypoints.get(hull);
    return leg && now >= leg.start && (!leg.returning || now < leg.end) ? leg : undefined;
  }

  sendToBlock(leg: Waypoint, epoch: number, budget: number) {
    return this.sendToBlocks([{ leg, budget }], epoch);
  }

  // Validate the entire formation against the same snapshot. No ship burns
  // or gets saved until all its companions can accept their slots.
  sendToBlocks(orders: { leg: Waypoint; budget: number }[], epoch: number, transfer?: () => void) {
    if (!orders.length || !Number.isFinite(epoch)) return false;
    if (orders.some(({ leg, budget }) => !validWaypoint(leg) || !Number.isFinite(budget))) return false;
    if (new Set(orders.map(({ leg }) => leg.hull)).size !== orders.length) return false;
    this.sight(epoch);
    const first = orders[0].leg;
    for (const { leg, budget } of orders) {
      const { hull, start } = leg;
      if (start !== first.start || leg.host !== first.host || leg.returning !== first.returning) return false;
      const previous = this.waypoint(hull, start);
      if (previous && (previous.host !== leg.host || previous.reserve !== leg.reserve)) return false;
      if (previous?.returning || (!previous && (leg.returning || this.dispatchHold(hull, start)))) return false;
      if (this.spent(hull) + leg.burn > budget + 1e-8) return false;
    }
    transfer?.();
    this.epoch = epoch;
    for (const { leg } of orders) {
      this.waypoints.set(leg.hull, leg);
      this.used.set(leg.hull, this.spent(leg.hull) + leg.burn);
    }
    this.changed();
    return true;
  }

  takeWaypoint(leg: Waypoint) {
    if (this.waypoints.get(leg.hull) !== leg) return;
    this.waypoints.delete(leg.hull);
    this.changed();
  }

  dispatchHold(hull: string, now: number) {
    if (this.waypoint(hull, now)) return 'Recall from Local first';
    if (this.intercept(hull, now)) return 'On intercept duty';
    const phase = this.phase(hull, now);
    if (phase === 'waiting' || phase === 'transfer') return 'Committed to a burn';
    if (this.all().some(({ order, arrive }) => order.kind === 'rendezvous' && order.target === hull && arrive > now))
      return 'Awaiting rendezvous';
  }

  dispatch(order: Intercept, epoch: number) {
    return this.dispatchGroup([order], epoch);
  }

  dispatchGroup(orders: Intercept[], epoch: number) {
    if (!orders.length || new Set(orders.map((o) => o.hull)).size !== orders.length) return false;
    this.sight(epoch);
    const { world, issued, target } = orders[0];
    const existing = this.intercepts(issued).filter((o) => o.target === target && o.world === world);
    if (existing.some((o) => o.returnLeg?.outcome === 'cleared')) return false;
    for (const o of orders) {
      if (o.world !== world || o.target !== target || o.issued !== issued || o.returnLeg) return false;
      if (![issued, o.arrive, o.burn].every(Number.isFinite) || issued < 0 || o.arrive <= issued || o.burn <= 0)
        return false;
      if (this.dispatchHold(o.hull, issued)) return false;
    }
    const group = existing.find((o) => !o.returnLeg) ?? orders[0];
    const engagement = engagementId(group);
    this.epoch = epoch;
    for (const order of orders) {
      order.engagement = engagement;
      this.patrols.set(order.hull, order);
    }
    this.changed();
    return true;
  }

  // The outcome belongs to this deployment. A delayed battle result may
  // never turn around a new assignment for the same hull.
  finishIntercept(order: Intercept, now: number, outcome: InterceptOutcome, lost: readonly string[] = []) {
    if (!Number.isFinite(now) || this.intercept(order.hull, now) !== order || order.returnLeg || now < order.arrive)
      return false;
    for (const member of this.intercepts(now)) {
      if (member.returnLeg || engagementId(member) !== engagementId(order)) continue;
      // Recall reinforcements still in transit without awarding them a kill.
      const result = now < member.arrive ? undefined : lost.includes(deploymentId(member)) ? 'disabled' : outcome;
      this.returnHome(member, now, result);
    }
    this.changed();
    return true;
  }

  recall(hull: string, now: number) {
    const order = this.intercept(hull, now);
    if (!order || order.returnLeg) return false;
    this.returnHome(order, now);
    this.changed();
    return true;
  }

  private returnHome(order: Intercept, now: number, outcome?: InterceptOutcome) {
    const { hull } = order;
    // Before departure the order can simply be withdrawn. A ship that
    // turned early flies back only as far as she has gone.
    if (now === order.issued) this.patrols.delete(hull);
    else
      this.patrols.set(hull, {
        ...order,
        returnLeg: { depart: now, home: now + Math.min(now, order.arrive) - order.issued, outcome },
      });
  }

  standing(hull: string) {
    return this.orders.get(hull);
  }

  all() {
    return [...this.orders.values()];
  }

  // Every order given this flight, newest first.
  log(now: number): Logged[] {
    const standing = this.all().map((order) => ({ ...order, state: this.phase(order.hull, now) as Logged['state'] }));
    // The sort is stable. Of orders given at one instant the standing one
    // leads, then the one that ended last.
    return [...standing, ...this.past].sort((a, b) => b.issued - a.issued);
  }

  // The cap drops the order that ended longest ago, not the one given
  // longest ago: an old order that ends now must still be in the log.
  // A ship's heat and her company are read from the last order she flew, so
  // that one is kept however many orders have ended since.
  private file(order: Standing, state: Ending) {
    const flown = new Set<string>();
    this.past = [{ ...order, state }, ...this.past].filter((entry, i) => {
      const last = entry.state === 'flown' && !flown.has(entry.hull);
      if (last) flown.add(entry.hull);
      return i < remembered || last;
    });
  }

  // How a hull's latest ended order ended.
  ended(hull: string) {
    return this.past.find((order) => order.hull === hull);
  }

  // Engine Δv this ship has committed to orders, in km/s.
  spent(hull: string) {
    return this.used.get(hull) ?? 0;
  }

  phase(hull: string, now: number): OrderPhase {
    const order = this.orders.get(hull);
    if (!order) return 'holding';
    return now <= order.depart ? 'waiting' : now < order.arrive ? 'transfer' : 'arrived';
  }

  // Until the clock moves past her first burn she is still on the orbit she
  // held, at the instant of the burn included.
  private leg(hull: string, time: number) {
    const order = this.orders.get(hull);
    if (!order) return this.stations.get(hull);
    return time <= order.depart ? order.legs[0] : legAt(order.legs, time);
  }

  // Where an ordered ship is. Undefined leaves it on its charted orbit. A
  // view passes the epoch of the flight it draws.
  fix(hull: string, time: number, ring: number, epoch?: number): Fix | undefined {
    this.sight(epoch);
    const leg = this.leg(hull, time);
    return leg && fix(leg, time, ring);
  }

  // Orders from another flight are not this one's to fly. A flight reset in
  // this tab takes them out of the save as well. Orders that were only loaded
  // from another flight are forgotten here and left in the save, because the
  // tab that gave them may still be flying them.
  sight(epoch?: number) {
    if (epoch === undefined) return;
    const reset = this.flight !== undefined && apart(epoch, this.flight);
    this.flight = epoch;
    if (this.epoch === undefined || !apart(epoch, this.epoch)) return;
    // Another tab may have started this flight and given it orders already.
    // They are this tab's to fly, not to overwrite with an empty book.
    const stored = reset ? this.source?.() : undefined;
    const theirs = stored ? parseBook(stored)?.epoch : undefined;
    if (stored && theirs !== undefined && !apart(theirs, epoch)) return this.restore(stored, true);
    this.empty();
    if (reset) this.epoch = epoch;
    this.changed(reset);
  }

  // The ship a hull flies in company with: her rendezvous is flown and the
  // other ship is still where the order expected her.
  company(hull: string, now: number, ring: number, chart: (hull: string) => Circle | undefined) {
    if (this.waypoint(hull, now)) return;
    if (this.intercept(hull, now) || this.phase(hull, now) === 'transfer') return;
    // The order that brought her where she is: the standing one once it is
    // flown, else the last she flew. An order that still waits, or one given
    // and withdrawn since, has not moved her.
    const standing = this.orders.get(hull);
    const order =
      standing && now >= standing.arrive
        ? standing
        : this.past.find((entry) => entry.hull === hull && entry.state === 'flown');
    if (order?.order.kind !== 'rendezvous' || this.intercept(order.order.target, now)) return;
    if (this.waypoint(order.order.target, now)) return;
    const place = (id: string) => {
      const leg = this.leg(id, now) ?? chart(id);
      return leg && fix(leg, now, ring);
    };
    const [mine, theirs] = [place(hull), place(order.order.target)];
    if (!mine || !theirs || Math.abs(mine.radius - theirs.radius) > sameOrbit) return;
    const gap = theirs.angle - mine.angle;
    return Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) < nearby ? order.order.target : undefined;
  }

  // The station of the ring a ship lies alongside. It is judged from where
  // she is, not from the order that brought her: an order given and withdrawn
  // since does not move her.
  alongside(hull: string, now: number, ring: number, chart: (hull: string) => Circle | undefined) {
    if (this.waypoint(hull, now)) return;
    if (this.intercept(hull, now) || this.phase(hull, now) === 'transfer') return;
    const leg = this.leg(hull, now) ?? chart(hull);
    if (!leg) return;
    const mine = fix(leg, now, ring);
    for (let slot = 0; slot < berthSlots; slot++) {
      const berth = chart(berthId(slot));
      if (!berth) continue;
      const theirs = fix(berth, now, ring);
      if (Math.abs(mine.radius - theirs.radius) > shared) continue;
      const gap = theirs.angle - mine.angle;
      if (Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap))) < nearby) return berthId(slot);
    }
  }

  // Δv this ship has burned. What an order sets aside for a burn she has yet
  // to make comes back if the order is withdrawn, so it is not burned.
  burned(hull: string, now: number) {
    return this.spent(hull) - this.refund(hull, now);
  }

  // Alongside a station, a ship takes on reaction mass and her orbit reserve
  // is whole again. Returns the Δv restored, in km/s.
  resupply(hull: string, now: number, ring: number, chart: (hull: string) => Circle | undefined) {
    if (!this.alongside(hull, now, ring, chart)) return;
    const taken = this.burned(hull, now);
    if (!(taken > 0)) return;
    const kept = this.refund(hull, now);
    if (kept > 0) this.used.set(hull, kept);
    else this.used.delete(hull);
    const order = this.orders.get(hull);
    if (order && now >= order.arrive) this.orders.set(hull, { ...order, supplied: now });
    this.changed();
    return taken;
  }

  // What a tender in company can give a ship now, in km/s. The ship takes
  // back what she has burned, as far as `room`, the Δv the tender has left,
  // goes. Δv set aside for a burn she has yet to make is not burned. Neither
  // ship is between burns, and one of them flew a rendezvous to the other.
  offer(
    hull: string,
    tender: string,
    room: number,
    now: number,
    ring: number,
    chart: (hull: string) => Circle | undefined,
  ) {
    if (hull === tender) return 0;
    if (this.phase(hull, now) === 'transfer' || this.phase(tender, now) === 'transfer') return 0;
    if (this.company(hull, now, ring, chart) !== tender && this.company(tender, now, ring, chart) !== hull) return 0;
    return Math.max(0, Math.min(this.burned(hull, now), room));
  }

  // The tender gives it from her own reserve, km/s for km/s: a rule of the
  // game, not of rocketry. Returns the Δv given.
  replenish(
    hull: string,
    tender: string,
    room: number,
    now: number,
    ring: number,
    chart: (hull: string) => Circle | undefined,
  ) {
    const given = this.offer(hull, tender, room, now, ring, chart);
    if (!(given > 0)) return;
    this.used.set(hull, this.spent(hull) - given);
    this.used.set(tender, this.spent(tender) + given);
    const order = this.orders.get(hull);
    if (order && now >= order.arrive) this.orders.set(hull, { ...order, supplied: now });
    this.changed();
    return given;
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
    return order && courseOf(order, now, ring, steps);
  }

  // The orbit a ship holds now. Undefined between the two burns.
  private holding(hull: string, charted: Circle, now: number) {
    const order = this.orders.get(hull);
    if (!order) return this.stations.get(hull) ?? charted;
    if (now <= order.depart) return order.legs[0] as Circle;
    if (now >= order.arrive) return order.legs.at(-1) as Circle;
  }

  // Burns not yet made are handed back when an order is replaced.
  private refund(hull: string, now: number) {
    const order = this.orders.get(hull);
    return order && now <= order.depart ? totalDeltaV(order) : 0;
  }

  quote(
    hull: string,
    order: Order,
    now: number,
    ring: Ring,
    chart: (hull: string) => Circle | undefined,
    options: QuoteOptions = {},
  ): Quote {
    if (this.waypoint(hull, now)) return refused('Recall from Local first');
    if (order.kind === 'rendezvous' && this.waypoint(order.target, now)) return refused('Target on Local assignment');
    if (this.intercept(hull, now)) return refused('On intercept duty');
    if (order.kind === 'rendezvous' && this.intercept(order.target, now)) return refused('Target on intercept duty');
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
      if (this.awaits(order.target, hull, now))
        return refused(name(order.target) + ' is waiting to meet her. Withdraw that order first');
      const moving = this.orders.get(order.target);
      const target = moving ? (moving.legs.at(-1) as Circle) : (this.stations.get(order.target) ?? theirs);
      radius = target.radius;
      // Nearly the same orbit turns at nearly the same rate: the window to
      // cross is months off, and phasing would leave her on her own orbit.
      if (Math.abs(radius - from.radius) < sameOrbit && Math.abs(radius - from.radius) > shared)
        return refused('Too near ' + name(order.target) + '’s orbit for a window. Change orbit first');
      if (Math.abs(radius - from.radius) <= shared) {
        // She is on that orbit already. Laps of a phasing orbit close the gap along it.
        const ahead = fix(target, now, ring.period).angle - (options.trail ?? 0) - fix(from, now, ring.period).angle;
        const gap = ((ahead % TAU) + TAU) % TAU;
        if (Math.min(gap, TAU - gap) < inPlace)
          return refused(
            moving && now < moving.arrive
              ? name(order.target) + ' is already coming to her'
              : 'Already in company with ' + name(order.target),
          );
        const here: Circle = { kind: 'circle', from: now, radius: from.radius, angle: fix(from, now, ring.period).angle };
        const left = (options.budget ?? Infinity) - this.spent(hull) + this.refund(hull, now);
        // Gain the gap on a shorter lap or lose the rest of the turn on a
        // longer one, in as many laps as it takes to stay inside the limits.
        const ways = [gap, gap - TAU]
          .flatMap((shift) => Array.from({ length: phasingLimits.laps }, (_, i) => phasing(here, shift, i + 1, now, ring.period)))
          .filter(([ellipse]) => ellipse.r2 >= phasingLimits.min && ellipse.r2 <= phasingLimits.max)
          // The ship to meet may still be on her way to this orbit.
          .filter(([ellipse]) => ellipse.until >= (moving?.arrive ?? 0))
          .map((legs) => ({ legs, burn: burns(legs[0].r1, legs[0].r2)[0] * ring.speed }))
          // A shorter lap one more time round arrives with a longer lap: to
          // the second the two are one arrival, and the cheaper burn flies it.
          .sort((a, b) => Math.round(a.legs[0].until) - Math.round(b.legs[0].until) || a.burn - b.burn);
        if (!ways.length) return refused('No transfer window to ' + name(order.target));
        const way = ways.find((item) => 2 * item.burn <= left);
        if (!way) {
          const least = Math.min(...ways.map((item) => 2 * item.burn));
          return refused('Needs ' + least.toFixed(2) + ' km/s, ' + Math.max(0, left).toFixed(2) + ' left');
        }
        return {
          ok: true,
          order,
          depart: now,
          arrive: way.legs[0].until,
          deltaV: [way.burn, way.burn],
          legs: [here, ...way.legs],
          terms: this.terms(ring, options),
        };
      }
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
    return { ok: true, order, depart, arrive: ellipse.until, deltaV, legs: [here, ellipse, circle], terms: this.terms(ring, options) };
  }

  private terms(ring: Ring, options: QuoteOptions) {
    const terms: Terms = { ring: { period: ring.period, speed: ring.speed, radius: ring.radius } };
    if (options.budget !== undefined) terms.budget = options.budget;
    if (options.trail !== undefined) terms.trail = options.trail;
    return terms;
  }

  // Whether a ship's waiting rendezvous leads to this hull, directly or
  // through the ships she waits on. Two ships sent to meet each other would
  // each plan again for where the other is going and meet nowhere.
  private awaits(from: string, hull: string, now: number) {
    const seen = new Set<string>();
    for (let id = from; !seen.has(id); ) {
      seen.add(id);
      const order = this.orders.get(id);
      if (order?.order.kind !== 'rendezvous' || now > order.depart) return false;
      if (order.order.target === hull) return true;
      id = order.order.target;
    }
    return false;
  }

  issue(hull: string, plan: Plan, now: number, epoch?: number) {
    this.sight(epoch);
    if (this.waypoint(hull, now) || (plan.order.kind === 'rendezvous' && this.waypoint(plan.order.target, now))) return false;
    if (this.intercept(hull, now) || this.phase(hull, now) === 'transfer') return false;
    if (plan.order.kind === 'rendezvous' && this.intercept(plan.order.target, now)) return false;
    const before = this.orders.get(hull);
    if (before) this.file(before, now <= before.depart ? 'replaced' : 'flown');
    this.used.set(hull, this.spent(hull) - this.refund(hull, now) + totalDeltaV(plan));
    const { order, depart, arrive, deltaV, legs, terms } = plan;
    this.orders.set(hull, { hull, issued: now, order, depart, arrive, deltaV, legs, ...(terms && { terms }) });
    if (epoch !== undefined) this.epoch = epoch;
    this.follow(hull, now);
    this.changed();
    return true;
  }

  // Until the first burn is made. The ship keeps the orbit she is on.
  cancel(hull: string, now: number) {
    const order = this.orders.get(hull);
    if (!order || now > order.depart) return false;
    this.drop(order, 'withdrawn');
    this.follow(hull, now);
    this.changed();
    return true;
  }

  private drop(order: Standing, state: Ending) {
    this.used.set(order.hull, this.spent(order.hull) - totalDeltaV(order));
    this.stations.set(order.hull, order.legs[0] as Circle);
    this.orders.delete(order.hull);
    this.file(order, state);
  }

  // A rendezvous follows its target. When she gets new orders or loses them,
  // every ship still waiting to meet her plans again from the orbit she
  // holds, and so do the ships waiting on those. One that finds no window or
  // has not the Δv is released. A ship past her first burn cannot follow.
  private follow(target: string, now: number, seen = new Set<string>()) {
    if (seen.has(target)) return;
    seen.add(target);
    for (const order of this.all()) {
      if (order.order.kind !== 'rendezvous' || order.order.target !== target || now > order.depart) continue;
      const from = order.legs[0] as Circle;
      // The book already holds the target's orbit, so the chart only has to
      // say that both ships are here.
      const plan = order.terms && this.quote(order.hull, order.order, now, order.terms.ring, () => from, order.terms);
      if (plan?.ok) {
        this.used.set(order.hull, this.spent(order.hull) - totalDeltaV(order) + totalDeltaV(plan));
        const { depart, arrive, deltaV, legs } = plan;
        this.orders.set(order.hull, { ...order, depart, arrive, deltaV, legs, revised: now });
      } else this.drop(order, 'released');
      this.follow(order.hull, now, seen);
    }
  }

  private empty() {
    this.orders = new Map();
    this.patrols.clear();
    this.waypoints.clear();
    this.stations = new Map();
    this.used = new Map();
    this.emits = new Map();
    this.past = [];
    this.epoch = undefined;
  }

  // What she was told to send. Undefined when she was told nothing.
  posture(hull: string, epoch?: number) {
    this.sight(epoch);
    return this.emits.get(hull);
  }

  // An emissions order stands until the next one. It costs nothing and
  // takes effect at once.
  emit(hull: string, posture: Posture, epoch?: number) {
    this.sight(epoch);
    if (this.emits.get(hull) === posture) return false;
    this.emits.set(hull, posture);
    if (epoch !== undefined) this.epoch = epoch;
    this.changed();
    return true;
  }

  // Every burn the book has for her, made or still to make: when, and how
  // many km/s. An order replaced or withdrawn before its first burn made none.
  burnsOf(hull: string, epoch?: number) {
    this.sight(epoch);
    const flown = this.past.filter((order) => order.hull === hull && order.state === 'flown');
    const standing = this.orders.get(hull);
    return [...flown, ...(standing ? [standing] : [])]
      .flatMap((order) => [
        { at: order.depart, deltaV: order.deltaV[0] },
        { at: order.arrive, deltaV: order.deltaV[1] },
      ])
      .filter((burn) => burn.deltaV > 0);
  }

  clear() {
    if (
      !this.patrols.size &&
      !this.waypoints.size &&
      !this.orders.size &&
      !this.stations.size &&
      !this.used.size &&
      !this.emits.size &&
      !this.past.length
    )
      return;
    this.empty();
    this.changed();
  }

  // The listener hears whether the change belongs in the save.
  subscribe(listener: (persist: boolean) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed(persist = true) {
    for (const listener of this.listeners) listener(persist);
  }

  save() {
    return JSON.stringify({
      v: 1,
      epoch: this.epoch,
      orders: this.all(),
      intercepts: [...this.patrols.values()],
      waypoints: [...this.waypoints.values()],
      stations: [...this.stations],
      used: [...this.used],
      emits: [...this.emits],
      past: this.past,
    });
  }

  // A save this version cannot read is dropped. The ships fall back to
  // their charted orbits, which is always a valid fleet. A save from another
  // flight than the one this tab draws is left alone: it is that tab's book.
  restore(raw: string | null, notify = false) {
    const saved = parseBook(raw);
    if (saved?.epoch !== undefined && this.flight !== undefined && apart(saved.epoch, this.flight)) return;
    this.empty();
    if (saved) {
      this.patrols = new Map(saved.intercepts.map((order) => [order.hull, order]));
      this.waypoints = new Map(saved.waypoints.map((order) => [order.hull, order]));
      this.orders = new Map(saved.orders.map((order) => [order.hull, order]));
      this.stations = new Map(saved.stations);
      this.used = new Map(saved.used);
      this.emits = new Map(saved.emits);
      this.past = saved.past;
      this.epoch = saved.epoch;
    }
    if (notify) this.changed(false);
  }
}
