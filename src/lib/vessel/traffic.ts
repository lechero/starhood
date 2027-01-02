// Ambient traffic: the ships that work a world's stations while the fleet
// holds orbit. Every movement is a function of the voyage clock. A held clock
// holds them, time warp hurries them, and the same clock time always gives
// the same picture, whatever was looked at before.
//
// Round one world a ship flies the fleet's own tracks (`track.ts`): a half
// ellipse between two orbits, timed to meet the berth it is bound for, or
// laps of a phasing ellipse along one orbit. Between worlds a run takes the
// flight time the planner would choose for it (`flightSeconds`).
import { TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { burnSeconds, flightSeconds } from '../world/forces';
import type { PointShipId } from '../world/point-ships';
import { random } from '../world/random';
import { fix, phasing, phasingWait, soonestPhasing, transfer, transferTime, turnRate, type Circle, type Leg } from './track';

// A police cutter keeps a beat. A pirate is a raider, and works only where
// `security.ts` lets her. A capital is a ship of the fleet on a run of her own.
export type CraftKind =
  'freighter' | 'shuttle' | 'courier' | 'tug' | 'escort' | 'patrol' | 'police' | 'pirate' | 'capital';
// A call at a berth runs through these in order: approaching (still on the
// transfer), lining up, docking, berthed, undocking, departing.
export type Stage =
  | 'berthed'
  | 'undocking'
  | 'departing'
  | 'en-route'
  | 'approaching'
  | 'lining-up'
  | 'docking'
  | 'patrol'
  | 'escorting'
  | 'holding'
  | 'working';
export const stageNames: Record<Stage, string> = {
  berthed: 'Berthed',
  undocking: 'Undocking',
  departing: 'Departing',
  'en-route': 'En route',
  approaching: 'Approaching',
  'lining-up': 'Lining up',
  docking: 'Docking',
  patrol: 'Patrol',
  escorting: 'Escorting',
  holding: 'Holding',
  working: 'Working',
};
// A raider's lap of a world is a prowl, and her berth is where she lies up.
const raiderWords: Partial<Record<Stage, string>> = { patrol: 'Prowling', berthed: 'Lying up', 'en-route': 'Running' };
// A ship of the fleet comes alongside nothing. Her call is a station she keeps in orbit.
const stationWords: Partial<Record<Stage, string>> = {
  'lining-up': 'Taking station',
  docking: 'Taking station',
  berthed: 'On station',
  undocking: 'Leaving station',
};
export const stageSaid = (kind: CraftKind, stage: Stage) =>
  (kind === 'pirate' ? raiderWords[stage] : kind === 'capital' ? stationWords[stage] : undefined) ?? stageNames[stage];
// The stages of one call, as a ship passes through them.
export const callStages: Stage[] = ['approaching', 'lining-up', 'docking', 'berthed', 'undocking', 'departing'];

// Somewhere a ship can berth: a station of the ring or the support orbit, or
// a hull that keeps its charted circle. The circle is in ring units on the
// voyage clock, as the fleet's orders are.
export interface Place {
  id: string;
  name: string;
  circle: Circle;
  // Metres from the station's axis to the berths on its rim.
  berth: number;
  // Freight is handled here.
  cargo?: boolean;
  // Off the ring's plane. The world gives the correction in `lift`.
  lifted?: boolean;
}
export interface Host {
  id: string;
  name: string;
  // Seconds per turn of the station ring.
  period: number;
  places: Place[];
}
// What the schedule needs to know of space. Angles are the inertial ones of
// `track.ts`, so a ring point does not depend on the time.
export interface TrafficWorld {
  hosts: Host[];
  // A world's centre at a clock time, in heliocentric km.
  centre(host: string, time: number): Vec3;
  // The point `radius` ring radii out at `angle`, in km from the world's centre.
  ringPoint(host: string, angle: number, radius: number): Vec3;
  // How far a lifted place lies off its circle, in km.
  lift?(host: string, place: string, time: number): Vec3;
}

export interface Runner {
  id: string;
  name: string;
  kind: CraftKind;
  // The class of a ship of the fleet, for the charts that draw her from her hull's model.
  hull?: string;
  // The model she flies, where it is not the usual one of her kind.
  craft?: PointShipId;
  // Ships in the flight. A pair flies as one contact.
  count?: number;
  home: [host: string, place: string];
  // The places she calls at, by world. A second world makes her a line between them.
  calls: Record<string, string[]>;
  // Seconds alongside between runs: least and most.
  dwell: [number, number];
  // Drive in g for a run between worlds.
  drive?: number;
  // A patrol flies this many laps out and back to her own berth.
  sweep?: number;
  // An escort keeps company with this runner.
  lead?: string;
  // Seconds before clock zero that she first berthed, so the clock opens on a working port.
  age: number;
}

// Where a ship lies about a station: metres out from its axis, radians round
// it and metres along it.
export type Cyl = { rho: number; phi: number; up: number };

// Seconds for each step of a call.
export const ops = { lineUp: 300, closeIn: 420, undock: 150, clear: 270, blend: 420 };
const arrivalOps = ops.lineUp + ops.closeIn;
const departOps = ops.undock + ops.clear;
// Where a ship leaves her transfer and takes up the approach: this far
// outside the berths, swung to one side of her lane and off its level.
export const gate = { rho: 12000, swing: 0.5, up: 2400 };
// Metres out from the berth where she lines up, and where she turns away.
const lineUpOut = 1500;
const clearOut = 500;
// Berths round a station's rim, in degrees. The others carry the station's own boats.
const lanes = [30, 90, 120, 150, 210, 240, 270, 330].map((deg) => (deg * TAU) / 360);
// A second rank moors outboard of the first.
const rank = { out: 130, up: 70 };
// A phasing ellipse may dip this low or swing this high, in ring radii.
const phasingLimits = { min: 0.62, max: 2.2, laps: 3 };
// A run between worlds leaves while her berth faces the way she is going.
const facing = 0.4;
// Seconds over which she sheds her berth's turn about the world.
const ease = 600;

interface Visit {
  kind: 'visit';
  from: number;
  until: number;
  host: string;
  place: string;
  // Which call of hers this is.
  call: number;
  came?: string;
}
interface Hop {
  kind: 'hop';
  from: number;
  until: number;
  host: string;
  origin: string;
  target: string;
  leg: Leg;
  sweep: boolean;
}
interface Transit {
  kind: 'transit';
  from: number;
  until: number;
  origin: [host: string, place: string];
  target: [host: string, place: string];
  // Seconds of burn at each end.
  burn: number;
  // Each berth's angle at her end of the run, its turn rate and its radius.
  ends: [{ angle: number; rate: number; radius: number }, { angle: number; rate: number; radius: number }];
}
export type Segment = Visit | Hop | Transit;
// A transfer she could take, with its leg still to draw.
interface Way {
  from: number;
  until: number;
  target: string;
  leg(): Leg;
}

export interface Sighting {
  id: string;
  name: string;
  kind: CraftKind;
  hull?: string;
  craft?: PointShipId;
  count: number;
  stage: Stage;
  // What she is doing, as a chart says it: "Docking · Meridian Yard".
  label: string;
  // The world her `offset` is measured from, in km from its centre.
  host: string;
  offset: Vec3;
  // The place she is alongside or working at, and where she lies about it.
  place?: string;
  berth?: Cyl;
  // Nose to the station while she docks and lies alongside.
  noseIn?: boolean;
  // Where she is bound, while she is under way.
  bound?: { host: string; place: string };
  // The two worlds of a run between worlds, from and to.
  between?: [from: string, to: string];
  // The place she is working from or closing on, in km from `host`: what a
  // chart too small to show her approach draws her against.
  anchor: { place: string; offset: Vec3 };
  // The leg she is on, with the clock times it runs between.
  from: number;
  until: number;
  moving: boolean;
}

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
const wrapPi = (a: number) => wrap(a + Math.PI) - Math.PI;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const unit = (v: Vec3): Vec3 => {
  const n = length(v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

// Distance made good on a run with a burn at each end, as a share of the
// whole: speed builds, holds and is shed again.
export function runShare(u: number, burn: number) {
  const t = clamp(u);
  const b = Math.min(0.5, Math.max(1e-6, burn));
  const cruise = 1 / (1 - b);
  if (t < b) return (cruise * t * t) / (2 * b);
  if (t > 1 - b) return 1 - (cruise * (1 - t) * (1 - t)) / (2 * b);
  return cruise * (t - b / 2);
}

export class TrafficSchedule {
  private readonly hosts = new Map<string, Host>();
  private readonly places = new Map<string, Map<string, Place>>();
  // Radians a second that each place turns about its world.
  private readonly rates = new Map<Place, number>();
  private readonly byId = new Map<string, Runner>();
  private readonly worlds = new Map<Runner, string[]>();
  private readonly chains = new Map<string, Segment[]>();
  private readonly berths = new Map<string, number>();

  constructor(
    readonly world: TrafficWorld,
    readonly runners: Runner[],
  ) {
    for (const host of world.hosts) {
      this.hosts.set(host.id, host);
      this.places.set(host.id, new Map(host.places.map((place) => [place.id, place])));
      for (const place of host.places) this.rates.set(place, turnRate(place.circle.radius, host.period));
    }
    // Every ship that calls at a world has a berth of her own on each rim
    // there, so no two ever lie in the same one.
    const taken = new Map<string, number>();
    for (const runner of runners) {
      const worlds = Object.keys(runner.calls);
      this.byId.set(runner.id, runner);
      this.worlds.set(runner, worlds);
      if (runner.lead) continue;
      for (const host of worlds) {
        const n = taken.get(host) ?? 0;
        taken.set(host, n + 1);
        this.berths.set(runner.id + '|' + host, n);
      }
    }
  }

  private host(id: string) {
    const host = this.hosts.get(id);
    if (!host) throw new Error('No traffic world ' + id);
    return host;
  }

  private place(host: string, id: string) {
    const place = this.places.get(host)?.get(id);
    if (!place) throw new Error('No berth ' + id + ' at ' + host);
    return place;
  }

  // The angle of a place at a clock time: that of its `fix`, and no more of it.
  private angleAt({ circle }: Place, rate: number, time: number) {
    return circle.angle + rate * (time - circle.from);
  }

  // A place at a clock time: its fix on its circle and its point in km.
  private placed(hostId: string, placeId: string, time: number) {
    const host = this.host(hostId);
    const place = this.place(hostId, placeId);
    const at = fix(place.circle, time, host.period);
    let point = this.world.ringPoint(hostId, at.angle, at.radius);
    if (place.lifted && this.world.lift) point = add(point, this.world.lift(hostId, placeId, time));
    return { host, place, angle: at.angle, radius: at.radius, point };
  }

  // The berth a runner has on a world's rims: its bearing round the axis and its rank.
  berthOf(runner: string, host: string) {
    const n = this.berths.get(runner + '|' + host) ?? 0;
    return { lane: n % lanes.length, rank: Math.floor(n / lanes.length), phi: lanes[n % lanes.length] };
  }

  // Station coordinates as km in the world's frame: out along the radius from
  // the world, round with the orbit and up along the ring's pole.
  private about(hostId: string, angle: number, at: Cyl): Vec3 {
    const radial = unit(this.world.ringPoint(hostId, angle, 1));
    const along = unit(this.world.ringPoint(hostId, angle + Math.PI / 2, 1));
    const pole = cross(radial, along);
    const out = (at.rho * Math.cos(at.phi)) / 1000,
      round = (at.rho * Math.sin(at.phi)) / 1000,
      up = at.up / 1000;
    return [0, 1, 2].map((i) => radial[i] * out + along[i] * round + pole[i] * up) as Vec3;
  }

  // The bearing of another world from this one, as an angle in its ring plane.
  private bearing(host: string, other: string, time: number) {
    const from = this.world.centre(host, time),
      to = this.world.centre(other, time);
    const line: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const x = this.world.ringPoint(host, 0, 1),
      y = this.world.ringPoint(host, Math.PI / 2, 1);
    const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return Math.atan2(dot(line, y), dot(line, x));
  }

  private roll(runner: Runner, call: number, salt: string) {
    return random(runner.id + ':' + call + ':' + salt)();
  }

  // A call and the run that follows it. She stays alongside until her window opens.
  private plan(runner: Runner, arrive: number, hostId: string, placeId: string, call: number, came?: string) {
    const host = this.host(hostId);
    const here = this.place(hostId, placeId);
    const [least, most] = runner.dwell;
    const ready = arrive + arrivalOps + mix(least, most, this.roll(runner, call, 'dwell')) + departOps;
    const worlds = this.worlds.get(runner)!;
    let move: Hop | Transit;
    if (runner.sweep) {
      // Out and back to her own berth: a longer lap loses exactly one turn.
      const from: Circle = { ...here.circle, from: ready, angle: fix(here.circle, ready, host.period).angle };
      const [leg] = phasing(from, -TAU, runner.sweep, ready, host.period);
      move = {
        kind: 'hop',
        from: ready,
        until: leg.until,
        host: hostId,
        origin: placeId,
        target: placeId,
        leg,
        sweep: true,
      };
    } else if (worlds.length > 1) {
      move = this.cross(runner, ready, hostId, here, worlds[(worlds.indexOf(hostId) + 1) % worlds.length]);
    } else {
      // The soonest in of the berths she did not just come from. Where there is no other, she goes back.
      const calls = runner.calls[hostId];
      const back = !calls.some((id) => id !== placeId && id !== came);
      let way: Way | undefined;
      for (const id of calls) {
        if (id === placeId || (id === came && !back)) continue;
        const next = this.hop(host, here, this.place(hostId, id), ready);
        if (next && (!way || next.until < way.until)) way = next;
      }
      if (!way) throw new Error(runner.id + ' has nowhere to go from ' + placeId);
      const { from, until, target } = way;
      move = { kind: 'hop', host: hostId, origin: placeId, sweep: false, from, until, target, leg: way.leg() };
    }
    const visit: Visit = { kind: 'visit', from: arrive, until: move.from, host: hostId, place: placeId, call, came };
    return [visit, move] as const;
  }

  // The transfer from one berth to another round one world, leaving at the
  // first window from `ready`. A chain is hundreds of these a month, and most
  // are looked at and passed over: only the one she takes gets its leg drawn.
  private hop(host: Host, here: Place, there: Place, ready: number): Way | undefined {
    const ring = host.period,
      rate = this.rates.get(here)!;
    const from: Circle = { ...here.circle, from: ready, angle: this.angleAt(here, rate, ready) };
    if (Math.abs(here.circle.radius - there.circle.radius) < 1e-6) {
      // One orbit: gain the gap on a shorter lap, or lose the rest of the turn on a longer one.
      const gap = wrap(this.angleAt(there, this.rates.get(there)!, ready) - from.angle);
      const best = soonestPhasing(from, [gap, gap - TAU], phasingLimits, ready, rate);
      return best && { from: ready, until: best.until, target: there.id, leg: () => phasing(from, best.shift, best.laps, ready, ring)[0] };
    }
    const wait = phasingWait(here.circle, there.circle, ready, ring);
    if (wait === undefined) return;
    const depart = ready + wait;
    return {
      from: depart,
      until: depart + transferTime(from.radius, there.circle.radius, ring),
      target: there.id,
      leg: () => transfer(from, there.circle.radius, depart, ring)[0],
    };
  }

  // A run to another world. She leaves when her berth faces it and makes for
  // the berth that will face her as she comes in.
  private cross(runner: Runner, ready: number, hostId: string, here: Place, otherId: string): Transit {
    const host = this.host(hostId),
      other = this.host(otherId);
    const rate = turnRate(here.circle.radius, host.period);
    const lead = wrapPi(fix(here.circle, ready, host.period).angle - this.bearing(hostId, otherId, ready));
    const depart = ready + (Math.abs(lead) <= facing ? 0 : wrap(-facing - lead) / rate);
    const a = this.world.centre(hostId, depart),
      b = this.world.centre(otherId, depart);
    const range = length([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const drive = runner.drive ?? 1;
    const flight = flightSeconds(range, drive);
    const back = this.bearing(otherId, hostId, depart + flight);
    // She eases her run to meet whichever berth turns to face her soonest.
    const berth = runner.calls[otherId]
      .map((id) => {
        const place = this.place(otherId, id);
        const turn = turnRate(place.circle.radius, other.period);
        const miss = wrapPi(fix(place.circle, depart + flight, other.period).angle - back);
        return { place, turn, hold: Math.abs(miss) <= facing ? 0 : wrap(-facing - miss) / turn };
      })
      .sort((p, q) => p.hold - q.hold)[0];
    const arrive = depart + flight + berth.hold;
    return {
      kind: 'transit',
      from: depart,
      until: arrive,
      origin: [hostId, here.id],
      target: [otherId, berth.place.id],
      burn: burnSeconds(range, drive),
      ends: [
        { angle: fix(here.circle, depart, host.period).angle, rate, radius: here.circle.radius },
        {
          angle: fix(berth.place.circle, arrive, other.period).angle,
          rate: berth.turn,
          radius: berth.place.circle.radius,
        },
      ],
    };
  }

  // The leg a runner is on at a clock time. Her chain is planned from her
  // first berth on, each call from the one before, so it never depends on
  // what was asked earlier.
  segment(id: string, time: number): Segment {
    const runner = this.byId.get(id);
    if (!runner) throw new Error('No runner ' + id);
    const chain = this.follow(runner, time);
    return chain.find((leg) => time < leg.until) ?? chain[0];
  }

  // Her chain, planned on to a clock time, or as far as she gets before `enough` says to stop.
  private follow(runner: Runner, time: number, enough?: () => boolean) {
    const { id } = runner;
    let chain = this.chains.get(id);
    if (!chain || time < chain[0].from) {
      const [host, place] = runner.home;
      chain = [...this.plan(runner, -runner.age - arrivalOps, host, place, 0)];
      this.chains.set(id, chain);
    }
    while (chain.at(-1)!.until <= time) {
      const move = chain.at(-1) as Hop | Transit;
      const visit = chain.at(-2) as Visit;
      const [host, place] = move.kind === 'hop' ? [move.host, move.target] : move.target;
      chain.push(...this.plan(runner, move.until, host, place, visit.call + 1, visit.place));
      // A long watch keeps only the recent calls. An earlier time plans again from the start.
      if (chain.length > 48 && time > 0) chain.splice(0, 24);
      if (enough?.()) break;
    }
    return chain;
  }

  // Who is next to be planned ahead, and the clock time the last round went up to.
  private round = { next: 0, time: -Infinity };
  /**
   * Plan for a few milliseconds, so that the first look at the ships does not wait for two years of their calls.
   * It changes nothing anybody sees. True when every ship is planned up to `time`, give or take a day.
   */
  ahead(time: number, ms: number): boolean {
    const { round, runners } = this;
    if (round.next === runners.length && time > round.time + 86_400) round.next = 0;
    if (round.next === 0) round.time = time;
    if (round.next === runners.length) return true;
    const end = performance.now() + ms;
    let calls = 0;
    const late = () => ++calls % 16 === 0 && performance.now() >= end;
    while (round.next < runners.length) {
      const runner = runners[round.next];
      if (!runner.lead && this.follow(runner, time, late).at(-1)!.until <= time) return false;
      round.next++;
      if (performance.now() >= end) break;
    }
    return round.next === runners.length;
  }

  // Where a call puts her about the station, and what she is doing there.
  private alongside(runner: Runner, visit: Visit, time: number) {
    const berth = this.berthOf(runner.id, visit.host);
    const place = this.place(visit.host, visit.place);
    const rho = place.berth + berth.rank * rank.out,
      up = berth.rank * rank.up;
    const lie: Cyl = { rho, phi: berth.phi, up };
    const far = place.berth + gate.rho;
    const inbound: Cyl = { rho: far, phi: berth.phi + gate.swing, up: up + gate.up };
    const outbound: Cyl = { rho: far, phi: berth.phi - gate.swing, up: up - gate.up };
    const since = time - visit.from,
      left = visit.until - time;
    const between = (a: Cyl, b: Cyl, t: number): Cyl => ({
      rho: mix(a.rho, b.rho, t),
      phi: mix(a.phi, b.phi, t),
      up: mix(a.up, b.up, t),
    });
    if (since < ops.lineUp) {
      const t = since / ops.lineUp;
      // She swings onto the berth's line early and sheds her range late.
      return {
        stage: 'lining-up' as Stage,
        at: {
          rho: mix(far, rho + lineUpOut, 1 - (1 - t) ** 2),
          phi: mix(inbound.phi, lie.phi, smooth(t * 1.25)),
          up: mix(inbound.up, up, smooth(t * 1.25)),
        },
        until: visit.from + ops.lineUp,
      };
    }
    if (since < arrivalOps) {
      const t = (since - ops.lineUp) / ops.closeIn;
      return {
        stage: 'docking' as Stage,
        at: { ...lie, rho: rho + lineUpOut * (1 - t) ** 2 },
        until: visit.from + arrivalOps,
      };
    }
    if (left > departOps) return { stage: 'berthed' as Stage, at: lie, until: visit.until - departOps };
    if (left > ops.clear) {
      const t = 1 - (left - ops.clear) / ops.undock;
      return {
        stage: 'undocking' as Stage,
        at: { ...lie, rho: rho + clearOut * t * t },
        until: visit.until - ops.clear,
      };
    }
    const t = 1 - left / ops.clear;
    return {
      stage: 'departing' as Stage,
      at: between({ ...lie, rho: rho + clearOut }, outbound, t * t),
      until: visit.until,
    };
  }

  // The gate a ship leaves or joins her transfer at, about a berth.
  private gateOf(runner: Runner, host: string, place: string, inbound: boolean): Cyl {
    const berth = this.berthOf(runner.id, host);
    const side = inbound ? 1 : -1;
    return {
      rho: this.place(host, place).berth + gate.rho,
      phi: berth.phi + side * gate.swing,
      up: berth.rank * rank.up + side * gate.up,
    };
  }

  private underWay(runner: Runner, move: Hop | Transit, time: number): Sighting {
    const { id, name, kind, hull, craft, count = 1 } = runner;
    const base = { id, name, kind, hull, craft, count };
    const span = move.until - move.from;
    const since = time - move.from,
      left = move.until - time;
    if (move.kind === 'hop') {
      const host = this.host(move.host);
      const at = fix(move.leg, time, host.period);
      const origin = this.placed(move.host, move.origin, time),
        target = this.placed(move.host, move.target, time);
      const blend = Math.min(ops.blend, span / 4);
      const out = smooth(1 - since / blend),
        into = smooth(1 - left / blend);
      let offset = this.world.ringPoint(move.host, at.angle, at.radius);
      // She leaves by the outbound gate and joins the approach at the inbound one.
      if (out > 0)
        offset = add(
          offset,
          this.about(move.host, origin.angle, this.gateOf(runner, move.host, move.origin, false)),
          out,
        );
      if (into > 0)
        offset = add(
          offset,
          this.about(move.host, target.angle, this.gateOf(runner, move.host, move.target, true)),
          into,
        );
      // A berth off the ring's plane is climbed to, or dropped from, across the whole transfer.
      const share = smooth(since / span);
      if (origin.place.lifted && this.world.lift)
        offset = add(offset, this.world.lift(move.host, move.origin, time), 1 - share);
      if (target.place.lifted && this.world.lift)
        offset = add(offset, this.world.lift(move.host, move.target, time), share);
      const closing = left < Math.max(blend, 0.12 * span);
      const stage: Stage = since < blend ? 'departing' : closing ? 'approaching' : move.sweep ? 'patrol' : 'en-route';
      const label =
        stage === 'departing' ? origin.place.name : stage === 'patrol' ? host.name + ' orbit' : target.place.name;
      return {
        ...base,
        stage,
        label: stageSaid(runner.kind, stage) + ' · ' + label,
        host: move.host,
        offset,
        bound: { host: move.host, place: move.target },
        anchor:
          since < span / 2
            ? { place: move.origin, offset: origin.point }
            : { place: move.target, offset: target.point },
        from: move.from,
        until: move.until,
        moving: true,
      };
    }
    const [from, to] = move.ends;
    const [hostId, originId] = move.origin,
      [otherId, targetId] = move.target;
    const share = runShare(since / span, move.burn / span);
    // Each berth's turn about its world is shed as she leaves and taken up as she arrives.
    const leaving = this.world.ringPoint(
      hostId,
      from.angle + from.rate * ease * (1 - Math.exp(-since / ease)),
      from.radius,
    );
    const arriving = this.world.ringPoint(otherId, to.angle - to.rate * ease * (1 - Math.exp(-left / ease)), to.radius);
    const a = this.world.centre(hostId, time),
      b = this.world.centre(otherId, time);
    const line: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let fromOrigin = [0, 1, 2].map((i) => leaving[i] * (1 - share) + (line[i] + arriving[i]) * share) as Vec3;
    // The same gates as a transfer round one world: out by one, in by the other.
    const blend = Math.min(ops.blend, span / 4);
    const out = smooth(1 - since / blend),
      into = smooth(1 - left / blend);
    if (out > 0) {
      const berth = this.placed(hostId, originId, time);
      fromOrigin = add(fromOrigin, this.about(hostId, berth.angle, this.gateOf(runner, hostId, originId, false)), out);
    }
    if (into > 0) {
      const berth = this.placed(otherId, targetId, time);
      fromOrigin = add(
        fromOrigin,
        this.about(otherId, berth.angle, this.gateOf(runner, otherId, targetId, true)),
        into,
      );
    }
    const near = share < 0.5;
    const stage: Stage = since < 900 ? 'departing' : left < Math.max(900, 0.04 * span) ? 'approaching' : 'en-route';
    const label =
      stage === 'departing'
        ? this.host(hostId).name
        : stage === 'approaching'
          ? this.place(otherId, targetId).name
          : this.host(otherId).name;
    return {
      ...base,
      stage,
      label: stageSaid(runner.kind, stage) + ' · ' + label,
      host: near ? hostId : otherId,
      offset: near ? fromOrigin : add(fromOrigin, line, -1),
      bound: { host: otherId, place: targetId },
      between: [hostId, otherId],
      anchor: near
        ? { place: originId, offset: this.placed(hostId, originId, time).point }
        : { place: targetId, offset: this.placed(otherId, targetId, time).point },
      from: move.from,
      until: move.until,
      moving: true,
    };
  }

  sighting(id: string, time: number): Sighting {
    const runner = this.byId.get(id);
    if (!runner) throw new Error('No runner ' + id);
    if (runner.lead) return this.company(runner, time);
    const leg = this.segment(id, time);
    if (leg.kind !== 'visit') return this.underWay(runner, leg, time);
    const { stage, at, until } = this.alongside(runner, leg, time);
    const spot = this.placed(leg.host, leg.place, time);
    return {
      id,
      name: runner.name,
      kind: runner.kind,
      hull: runner.hull,
      craft: runner.craft,
      count: runner.count ?? 1,
      stage,
      label: stageSaid(runner.kind, stage) + ' · ' + spot.place.name,
      host: leg.host,
      offset: add(spot.point, this.about(leg.host, spot.angle, at)),
      place: leg.place,
      anchor: { place: leg.place, offset: spot.point },
      berth: at,
      noseIn: stage === 'docking' || stage === 'berthed' || stage === 'undocking',
      from: leg.from,
      until,
      moving: stage !== 'berthed',
    };
  }

  // An escort flies her leader's runs and stands off while she lies alongside.
  private company(runner: Runner, time: number): Sighting {
    const lead = this.sighting(runner.lead!, time);
    const { id, name, kind, hull, craft, count = 2 } = runner;
    const base = { id, name, kind, hull, craft, count };
    if (!lead.place || !lead.berth)
      return { ...lead, ...base, stage: 'escorting', label: stageNames.escorting + ' · ' + lead.name };
    const spot = this.placed(lead.host, lead.place, time);
    const hold = holdingAt(time, this.berthOf(runner.lead!, lead.host).phi, spot.place.berth);
    return {
      ...lead,
      ...base,
      stage: 'holding',
      label: stageNames.holding + ' · ' + spot.place.name,
      offset: add(spot.point, this.about(lead.host, spot.angle, hold)),
      berth: hold,
      noseIn: false,
      moving: true,
    };
  }

  sightings(time: number) {
    return this.runners.map((runner) => this.sighting(runner.id, time));
  }

  // The rest of the run she is on, in km from `host` at each point's own
  // time: the way a chart of that world draws a course.
  course(id: string, time: number, host: string, steps = 32): Vec3[] {
    const own = this.byId.get(id);
    // An escort's course is her leader's.
    const runner = own?.lead ? this.byId.get(own.lead) : own;
    const leg = runner && this.segment(runner.id, time);
    if (!runner || !leg || leg.kind === 'visit') return [];
    return Array.from({ length: steps + 1 }, (_, i) => {
      // Stop short of the end, which belongs to the call that follows.
      const at = Math.min(leg.until - 1e-3, time + ((leg.until - time) * i) / steps);
      const seen = this.underWay(runner, leg, at);
      if (seen.host === host) return seen.offset;
      const a = this.world.centre(seen.host, at),
        b = this.world.centre(host, at);
      return [0, 1, 2].map((k) => seen.offset[k] + a[k] - b[k]) as Vec3;
    });
  }
}

// An escort waiting on her leader circles the station clear of the berths.
function holdingAt(time: number, phi: number, rim: number): Cyl {
  const turn = (TAU * (time % 420)) / 420;
  return { rho: rim + 2400, phi: phi + turn, up: 1100 + 300 * Math.sin(turn) };
}

// A station's own boats: tugs shifting between moorings, a cutter looking the
// hull over and, at a yard, a guard flight on its beat. They never leave the
// station, so each is a closed loop of the clock.
export interface StationBoat {
  id: string;
  name: string;
  kind: CraftKind;
  count: number;
  stage: Stage;
  label: string;
  berth: Cyl;
  noseIn: boolean;
}
export function stationBoats(place: Place, time: number, guarded = !!place.lifted): StationBoat[] {
  const roll = random('boats:' + place.id);
  const boats: StationBoat[] = [];
  const rim = place.berth;
  const tugs = 1 + Math.floor(roll() * 2);
  for (let i = 0; i < tugs; i++) {
    // Two moorings above the rim, and a wide swing between them.
    const period = 380 + 70 * i + Math.floor(roll() * 60);
    const phase = wrap((TAU * (time + roll() * period)) / period) / TAU;
    const a = { rho: rim + 40, phi: ((15 + 120 * i) * TAU) / 360, up: 150 };
    const b = { rho: rim + 40, phi: a.phi + (1.9 + roll()) * (i % 2 ? -1 : 1), up: -150 };
    const leg = phase < 0.5 ? phase * 2 : (phase - 0.5) * 2;
    const [from, to] = phase < 0.5 ? [a, b] : [b, a];
    const moving = leg > 0.38;
    const t = smooth((leg - 0.38) / 0.62);
    const swing = Math.sin(Math.PI * t);
    boats.push({
      id: place.id + '/tug-' + (i + 1),
      name: 'Tug ' + (i + 1),
      kind: 'tug',
      count: 1,
      stage: moving ? 'working' : 'berthed',
      label: (moving ? stageNames.working : stageNames.berthed) + ' · ' + place.name,
      berth: moving
        ? {
            rho: mix(from.rho, to.rho, t) + 320 * swing,
            phi: mix(from.phi, to.phi, t),
            up: mix(from.up, to.up, t) + 200 * swing,
          }
        : from,
      noseIn: !moving,
    });
  }
  if (roll() < 0.7 || guarded) {
    const turn = (TAU * (time % 1500)) / 1500 + roll() * TAU;
    boats.push({
      id: place.id + '/cutter',
      name: 'Survey cutter',
      kind: 'courier',
      count: 1,
      stage: 'working',
      label: stageNames.working + ' · ' + place.name,
      berth: { rho: rim + 380, phi: turn, up: 420 * Math.sin((TAU * (time % 400)) / 400) },
      noseIn: false,
    });
  }
  if (guarded) {
    const turn = (TAU * (time % 330)) / 330 + roll() * TAU;
    boats.push({
      id: place.id + '/guard',
      name: 'Guard flight',
      kind: 'patrol',
      count: 2,
      stage: 'patrol',
      label: stageNames.patrol + ' · ' + place.name,
      berth: { rho: 2600, phi: turn, up: 700 * Math.sin(turn + 1) },
      noseIn: false,
    });
  }
  return boats;
}
