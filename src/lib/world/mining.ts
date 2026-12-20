import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import { profile } from '../economy/delivery';
import { locationAt, terminals, type Broadcast } from '../economy/traffic';
import { fuelAt } from '../flight/fuel';
import {
  NoCourseError,
  planCourse,
  stationAt,
  type Course,
  type Order,
} from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { PULSE_COOLDOWN, transmit } from '../flight/sensors';
import {
  BASE,
  DRILL_TIME,
  STORAGE,
  type OreShip,
  BUYERS,
  HOLD,
  PER_TONNE,
  ROCKS,
  TANK,
  deposit,
  positionKm,
  protectedAt,
  scanPeriod,
  type Belt,
  type BeltCommand,
  type Run,
} from './belt';
import { terminalIndex } from './fleet';
import { PORTS } from './ports';
import { resumeSaved } from './saved-course';
import { livingSol } from './system';

const base = terminals[terminalIndex(BASE)];

// Only workers solve flights. Persist two burn vectors and
// their boundaries, never a second copy of the position samples.
export function transfer(
  id: string,
  epoch: number,
  batch: number,
  run: Pick<Run, 'index' | 'port' | 'flight' | 'fuel' | 'tonnes'>,
  time: number,
  hull: OreShip | 'Prospector' = 'Prospector',
  startPort: number = terminalIndex(BASE),
  maxDrive = 3,
) {
  const { body } = deposit(id, epoch, batch, run.index);
  const system = { ...livingSol, bodies: [...livingSol.bodies, body] };
  const cursor = new Propagator(system, epoch);
  const from = run.port ? { body: body.id, slot: 0 } : terminals[startPort];
  const to = run.port ? terminals[terminalIndex(run.port)] : { body: body.id, slot: 0 };
  const at = run.flight?.at ?? time;
  const order: Order = {
    epoch,
    origin: from.body,
    target: to.body,
    stationSlot: from.slot,
    destinationSlot: to.slot,
    state: stationAt(cursor, from.body, at, [0, 0, 0], from.slot).state,
    drive: run.flight?.drive ?? 1,
    longCoast: true,
    fuel: run.flight?.startFuel ?? run.fuel,
    mass: profile(hull, run.tonnes),
    // A weightless target has no parking orbit. Try departures six hours
    // apart while holding a fixed offset from the moving rock.
    parkingPeriod: run.port ? 2 * DAY : undefined,
    alongside: !run.port,
  };
  if (run.flight) return resumeSaved(cursor, order, run.flight);
  // Heavy outbound loads may need a slower coast. Varying the flight
  // duration also changes where Mercury will be at rendezvous.
  const options = (run.port ? run.port !== BASE : startPort !== terminalIndex(BASE))
    ? [{ drive: 2 }, { drive: 3 }, { drive: 1 }, { drive: 2, cruiseKmS: 46 }, { drive: 2, cruiseKmS: 34 }]
    : [{ drive: 1 }, { drive: 2 }, { drive: 3 }];
  for (const option of options) {
    if (option.drive > maxDrive) continue;
    try {
      return planCourse(system, { ...order, ...option });
    } catch (e) {
      if (!(e instanceof NoCourseError)) throw e;
    }
  }
  return null;
}

export interface MiningPreview {
  id: string;
  epoch: number;
  batch: number;
  index: number;
  at: number;
  fuel: number | null;
  tonnes: number;
  cut: number;
  port: (typeof BUYERS)[number];
}

// A preview spends no fuel. At dispatch, solve again at the actual date
// with the payload that made it into the hold.
export function previewRun(p: MiningPreview) {
  const approach =
    p.fuel === null
      ? transfer(p.id, p.epoch, p.batch, { index: p.index, port: null, flight: null, fuel: TANK, tonnes: 0 }, p.at)
      : null;
  if (p.fuel === null && !approach) return null;
  const at = (approach?.arrival ?? p.at) + p.cut * PER_TONNE;
  const fuel = approach ? approach.startFuel - approach.fuelUsed : p.fuel!;
  const haul = transfer(
    p.id,
    p.epoch,
    p.batch,
    { index: p.index, port: p.port, flight: null, fuel, tonnes: p.tonnes },
    at,
  );
  return haul ? { seconds: haul.arrival - at, fuel: haul.startFuel - haul.fuelUsed } : null;
}

export function packBurns(course: Course) {
  const { departure, cutoff, brake, arrival, outbound, inbound, startFuel } = course;
  return {
    at: course.samples[0].elapsed,
    drive: course.drive as 1 | 2 | 3,
    departure,
    cutoff,
    brake,
    arrival,
    outbound,
    inbound,
    startFuel,
  };
}

export class Mining {
  state?: Belt;
  course: Course | null = null;
  constructor(
    private id: string,
    private epoch: number,
    saved?: Belt,
  ) {
    this.state = structuredClone(saved);
    if (saved?.run?.flight) this.course = transfer(id, epoch, saved.batch, saved.run, saved.run.flight.at);
  }

  private scan(now: number, cursor: Propagator, traffic: Broadcast[]) {
    const old = this.state;
    if (old && now < old.pulse + PULSE_COOLDOWN) return 'Array recharging. Wait six hours between pulses.';
    const batch = scanPeriod(now);
    const jd = this.epoch + now / DAY;
    const position = stationAt(cursor, base.body, now, [0, 0, 0], base.slot).state.position;
    const sender = { id: 0, position, burn: 0, pulse: null };
    const rocks = Array.from({ length: ROCKS }, (_, index) => {
      const { body, reserve } = deposit(this.id, this.epoch, batch, index);
      return { id: -1 - index, position: positionKm(body, jd), burn: 0, pulse: null, index, reserve };
    });
    const ships = traffic.map((s) => ({
      id: s.id,
      position: locationAt(cursor, s, now).position,
      burn: 0,
      pulse: null,
    }));
    const pulse = transmit(sender, [...rocks, ...ships], now);
    const listeners = ships.filter((s) => pulse.heardBy.has(s.id)).length;
    // The survey reveals a finite field. Scanning twice cannot top it up or
    // postpone competition. Traffic that hears a ping draws miners sooner.
    const claims = rocks
      .filter((r) => pulse.echoes.has(r.id))
      .map(({ index, reserve }) => {
        const prior = old?.batch === batch && old.claims.find((r) => r.index === index);
        const rivalAt = now + (listeners ? 3 : 6) * DAY;
        return prior
          ? { ...prior, rivalAt: Math.min(prior.rivalAt, rivalAt) }
          : { index, left: reserve, staked: null, rivalAt };
      });
    this.state = {
      batch,
      pulse: now,
      claims,
      listeners,
      outposts: old?.outposts,
      loanUsed: old?.loanUsed ?? false,
      receipt: old?.receipt ?? null,
      run: null,
    };
    return 'Rheasilvia · ' + claims.length + ' returns. ' + listeners + ' ships heard the survey pulse.';
  }

  // The market checks access to the named hull and settles dockside sales.
  command(order: Exclude<BeltCommand, { action: 'sell' }>, now: number, cursor: Propagator, traffic: Broadcast[]) {
    const b = this.state,
      run = b?.run;
    if (order.action === 'scan' && !run) return this.scan(now, cursor, traffic);
    if (!b) return 'Scan from Rheasilvia Works first.';
    if (order.action === 'approach' && !run) {
      const rock = b.claims.find((r) => r.index === order.index);
      if (order.batch !== b.batch || !rock?.left) return 'That deposit is unavailable. Check the survey.';
      if (!order.shipId && b.loanUsed) return 'The loan has ended. Bring a Prospector to Rheasilvia Works.';
      const next: Run = {
        shipId: order.shipId,
        index: order.index,
        phase: 'approach',
        flight: null,
        tonnes: 0,
        goal: 0,
        cutAt: null,
        port: null,
        fuel: TANK,
      };
      const course = transfer(this.id, this.epoch, b.batch, next, now);
      if (!course) return 'No safe approach. Select another rock or try a later launch.';
      this.course = course;
      next.flight = packBurns(course);
      b.run = next;
      if (!order.shipId) b.loanUsed = true;
      return 'Prospector departing Vesta. Matching the asteroid’s speed at arrival.';
    }
    if (!run || run.phase !== 'alongside') return 'Finish the current operation first.';
    const rock = b.claims.find((r) => r.index === run.index)!;
    if (order.action === 'stake' && rock.staked === null && rock.left) {
      rock.staked = now;
      return 'Close survey complete. Exclusive claim for 48 hours.';
    }
    if (
      order.action === 'mine' &&
      rock.staked !== null &&
      rock.left &&
      run.cutAt === null &&
      Number.isInteger(order.goal) &&
      order.goal > run.tonnes &&
      order.goal <= HOLD
    ) {
      run.goal = order.goal;
      run.cutAt = now + PER_TONNE;
      return 'Rig online. Each eight-hour cut puts one tonne in the hold.';
    }
    if (order.action === 'stop' && run.cutAt !== null) {
      run.cutAt = null;
      return 'Rig stopped. Completed cuts are aboard.';
    }
    if (order.action === 'haul' && (order.port === BASE ? !run.tonnes : run.tonnes && BUYERS.includes(order.port))) {
      const course = transfer(this.id, this.epoch, b.batch, { ...run, port: order.port }, now);
      if (!course) return 'No safe transfer with this load. Try another buyer or a later window.';
      this.course = course;
      Object.assign(run, { phase: 'haul', flight: packBurns(course), port: order.port, cutAt: null });
      return 'Rig secured. Departing for ' + PORTS[order.port].name + ' with ' + run.tonnes + ' t of ore.';
    }
    return 'Check the claim, remaining reserve and hold space.';
  }

  get next() {
    const b = this.state;
    if (!b) return Infinity;
    return Math.min(
      this.course?.arrival ?? Infinity,
      b.run?.cutAt ?? Infinity,
      ...(b.outposts ?? []).map((site) => site.next ?? Infinity),
      ...b.claims.map((r) => (r.left ? r.rivalAt : Infinity)),
    );
  }

  // Settle player cuts before competing cuts at identical timestamps. This
  // includes the sixth tonne exactly at the end of the protected window.
  step(now: number) {
    const b = this.state!,
      run = b.run;
    let message = '';
    if (run && this.course?.arrival === now) {
      run.fuel = fuelAt(this.course, now);
      run.flight = null;
      this.course = null;
      run.phase = run.port ? 'sale' : 'alongside';
      message = run.port ? 'Docked at ' + PORTS[run.port].name + '.' : 'Velocity matched. Ready for a close survey.';
    }
    for (const site of b.outposts ?? []) {
      if (site.next !== now) continue;
      site.remaining--;
      site.stock++;
      site.next = site.remaining && site.stock < STORAGE ? now + DRILL_TIME : null;
    }
    for (const rock of b.claims) {
      const here = run?.index === rock.index ? run : null;
      if (here?.cutAt === now) {
        rock.left--;
        here.tonnes++;
        here.cutAt = here.tonnes === here.goal ? null : now + PER_TONNE;
        if (here.cutAt === null) message = 'Mining complete · ' + here.tonnes + ' t aboard.';
      }
      if (rock.left && rock.rivalAt <= now) {
        if (!protectedAt(rock, now)) rock.left--;
        rock.rivalAt += DAY;
      }
      if (
        !rock.left &&
        !b.outposts?.some((s) => s.batch === b.batch && s.index === rock.index) &&
        here?.phase === 'alongside' &&
        (here.cutAt !== null || message)
      ) {
        here.cutAt = null;
        message = 'Deposit exhausted · ' + here.tonnes + ' t aboard.';
      }
    }
    return message;
  }
}
