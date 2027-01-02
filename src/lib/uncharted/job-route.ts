import { inertMass, propellant, type MassProfile } from '../flight/fuel';
import { planCourse, stationAt, type Course, type Order } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { farWorld } from '../flight/far-worlds';
import { voyageSol } from '../flight/lagrange';
import { beltSite, flightSystem } from '../flight/ship-belt';
import { FlightSimulation } from '../flight/simulation';
import { livingSol } from '../world/system';
import { heads, wagesPerDay } from './crew';
import { castOffHold, massOf } from './game';
import { fuelCost, portDues } from './harbour';
import { board, jobHold, jobSpace, lateShare, loadHours, MAX_JOBS, passageExpenses, payOf, WINDOW_DAYS } from './jobs';
import { HEAD_KG, isShuttle, POD_KG, shuttles, type ShuttleKind } from './ship';
import { shuttleHold, localRuns } from './shuttle';
import { runsOf } from './shuttle-roster';
import { towns, USUAL_JD } from './towns';
import { cr, DAY, HOUR, type Game, type Job, type Offer, type TownId } from './types';
import { sheet } from './upgrades';
import { storesHold } from './larder';

export const SAFETY = 2 * HOUR;
interface Check { at: number; drive: number }
export interface WindowChoice extends Check { id: string }
const lunar = (a: TownId, b: TownId) =>
  (a === 'highport' && b === 'shackleton') || (a === 'shackleton' && b === 'highport');

function laden(game: Game, job: Offer | Job) {
  const mass = massOf(game);
  if (!('loaded' in job && job.loaded)) mass.cargoKg += job.pods * POD_KG + job.heads * HEAD_KG;
  return mass;
}

/** All times are seconds on the voyage clock. An unsigned quote assumes signing now. */
export function jobTrip(game: Game, row: Offer | Job, slot?: number | null, drive = 1, choice?: WindowChoice) {
  const signed = 'taken' in row;
  const job: Job = signed ? row : { ...row, taken: game.at, loaded: false };
  const here = game.call?.town ?? row.from;
  const from = job.loaded ? here : row.from;
  const occupied = Math.max(game.at, game.busy?.until ?? 0, ...runsOf(game).map(run => run.until));
  const loading = job.loaded ? 0 : loadHours(game, job) * HOUR;
  const ready = occupied + loading;
  const deadline = job.taken + job.days * DAY;
  const local = lunar(from, row.to);
  const rotate = (Math.floor(game.at / (WINDOW_DAYS * DAY)) + 1) * WINDOW_DAYS * DAY;
  const space = jobSpace(game);
  const free = {
    pods: space.pods - (signed ? 0 : job.pods),
    cabins: space.cabins - (signed ? 0 : job.heads),
    slots: MAX_JOBS - game.jobs.length - (signed ? 0 : 1),
  };
  const limits = sheet(game);
  const blocked = here !== from ? 'Return to ' + towns[from].name + ' to load first.'
    : !signed && jobHold(game, job) || (!job.loaded && job.heads && !game.craft.some(c => isShuttle(c.kind) && !c.away)
      ? 'A shuttle is needed to board passengers.' : undefined);
  const drives = local ? [drive] : [...new Set([drive, ...limits.drives])];
  const days = [0];
  if (!local) {
    // Sample closely this week, then spread the remaining checks across the contract.
    const span = Math.max(14, Math.ceil((deadline - ready) / DAY));
    days.push(1, 3, 7);
    for (let i = 1; i <= 4; i++) days.push(Math.round(7 + (span - 7) * i / 4));
  }
  // A local job or a skip moves 'now'. Recheck the previously chosen instant
  // as well, even when it no longer falls on one of the sampled dates.
  const checks: Check[] = days.flatMap(day => drives.map(g => ({ at: ready + day * DAY, drive: g })));
  const previous = !local && choice?.id === job.id && drives.includes(choice.drive) ? choice : undefined;
  const preferred = previous && previous.at >= ready ? previous : undefined;
  if (preferred && !checks.some(c => c.at === preferred.at && c.drive === preferred.drive))
    checks.splice(drives.length, 0, { at: preferred.at, drive: preferred.drive });
  return {
    game, job, from, signed, free, ready, loading, occupied, deadline, local, blocked,
    rotation: !signed && !job.first ? rotate : undefined,
    epoch: game.epoch ?? USUAL_JD, slot: here === from ? slot : undefined,
    people: heads(game) + (job.loaded ? 0 : job.heads), mass: laden(game, job),
    checks, preferred, missed: !!previous && !preferred,
  };
}

export type Trip = ReturnType<typeof jobTrip>;

/** The launch yard follows a maintained parking orbit. Later calls use the actual
 * numbered berth, including the fixed berths out in the belt. */
export function crossing(epoch: number, from: TownId, to: TownId, slot: number | null | undefined, check: Check, mass: MassProfile, aboard: number) {
  const origin = towns[from].world, target = towns[to].world;
  const yard = slot === null && origin === 'earth' ? new FlightSimulation(livingSol, origin, epoch) : undefined;
  const stationSlot = yard ? undefined : slot ?? beltSite(origin)?.slot ?? 0;
  const state = yard ? yard.stateAt(check.at, yard.gravity)
    : stationAt(new Propagator(farWorld(origin) ? voyageSol : livingSol, epoch), origin, check.at, [0, 0, 0], stationSlot).state;
  const order: Order = {
    epoch, origin, target, state, stationSlot, parkingPeriod: yard?.period,
    destinationSlot: beltSite(target)?.slot ?? 0,
    drive: check.drive, constantDrive: true, longCoast: false, mass, fuel: mass.tankKg,
  };
  const course = planCourse(flightSystem(order), order);
  // The thrust solution fixes Δv. Invert the rocket equation for the least
  // launch fuel, then account for the weight of any surplus already aboard.
  const dry = inertMass(mass);
  const minimum = dry * course.fuelUsed / (dry + mass.tankKg - course.fuelUsed);
  course.startFuel = Math.min(mass.tankKg, Math.max(aboard, Math.ceil(minimum)));
  course.fuelUsed = propellant(course.startFuel, course.deltaV, mass, course.drive);
  return course;
}

function quote(trip: Trip, course: Course) {
  const { game, from, job, people, signed } = trip;
  const flight = course.arrival - course.departure;
  const wait = course.departure - game.at;
  const rate = wagesPerDay(game);
  const waiting = Math.round(wait * rate / DAY);
  const { fuel, wages, provisions } = passageExpenses(from, flight / DAY, course.fuelUsed, rate, people);
  const cost = waiting + fuel + wages + provisions;
  const { late, share } = lateShare(job, course.arrival);
  const pay = Math.round(payOf(game, job) * share);
  const topUp = Math.max(0, course.startFuel - (game.fuel ?? 0));
  const stores = Math.max(0, Math.ceil(people * Math.min(flight / DAY, sheet(game).provisionsDays) - game.provisions));
  const cash = portDues(game) + waiting + fuelCost(from, topUp, game)
    + stores * towns[from].provisionsPerHeadDay;
  const short = cash - game.purse - (signed ? 0 : job.advance ?? 0);
  // Port services can be paid before departure. Check other holds after
  // scheduled work and shuttle returns, without ticking the real game.
  const blocked = trip.blocked || (storesHold(game, flight / DAY, from) ? 'Too far for the stores aboard.'
    : short > 0 ? cr(short) + ' short for supplies, wages and port dues.'
    : castOffHold({ ...game, at: course.departure, shuttle: undefined, owed: 0,
        call: game.call && { ...game.call, berthPaid: true } }));
  const risks = game.jobs.filter(other => other.id !== job.id && lateShare(other, course.arrival).late).map(other => other.title);
  return { course, wait, flight, fuel, wages, provisions, waiting, cost, topUp, pay, net: pay - cost, late, blocked, risks };
}

export type WindowQuote = ReturnType<typeof quote>;
export type Departure = Check & ({ quote: WindowQuote } | { error: string });

export function departure(trip: Trip, check: Check): Departure {
  try {
    const course = crossing(trip.epoch, trip.from, trip.job.to, trip.slot, check, trip.mass, trip.game.fuel ?? 0);
    return { ...check, quote: quote(trip, course) };
  } catch (e) {
    return { ...check, error: e instanceof Error ? e.message : 'No course found.' };
  }
}

export function bestWindows(rows: Departure[]) {
  const feasible = rows.flatMap(row => 'quote' in row && !row.quote.late && !row.quote.blocked ? [row.quote] : []);
  const byTime = (a: WindowQuote, b: WindowQuote) => a.course.arrival - b.course.arrival;
  const earliest = feasible.sort((a, b) => byTime(a, b) || a.cost - b.cost)[0];
  const cheapest = feasible.sort((a, b) => a.cost - b.cost || byTime(a, b))[0];
  return { earliest, cheapest };
}

export interface LocalWork {
  title: string;
  route: string;
  pay: number;
  /** The class of shuttle that flies it. None: she goes herself. */
  shuttle?: string;
  out: number;
  back: number;
}

/** One job at a time. A shuttle's own seats and pods are independent of the
 * hold. Its quoted time already includes the return to the cradle. */
export function localWork(trip: Trip): LocalWork[] {
  const { game, from, free, slot, epoch } = trip;
  if (trip.local || trip.blocked || game.call?.town !== from) return [];
  const work: LocalWork[] = shuttleHold(game) ? [] : localRuns(game).filter(run => run.cradle >= 0).map(run => ({
    title: run.load, route: run.route, pay: run.net, shuttle: shuttles[game.craft[run.cradle].kind as ShuttleKind].class, out: run.seconds, back: 0,
  }));
  const posted = free.slots > 0 ? board(game, from).filter(o => o.pods <= free.pods && o.heads <= free.cabins && !jobHold(game, o)) : [];
  const candidates: (Offer | Job)[] = [...game.jobs, ...posted];
  for (const other of candidates) {
    if (other.id === trip.job.id || other.recipient || !lunar(from, other.to)) continue;
    const loaded = 'loaded' in other && other.loaded;
    if (!loaded && (other.from !== from || (other.heads && !game.craft.some(c => isShuttle(c.kind) && !c.away)))) continue;
    const at = trip.occupied + (loaded ? 0 : loadHours(game, other) * HOUR);
    const due = ('taken' in other ? other.taken : game.at) + other.days * DAY;
    try {
      const out = crossing(epoch, from, other.to, slot, { at, drive: 1 }, laden(game, other), game.fuel ?? 0);
      if (out.arrival > due) continue;
      const home = massOf(game);
      if (loaded) home.cargoKg -= other.pods * POD_KG + other.heads * HEAD_KG;
      const back = crossing(epoch, other.to, from, out.slot, { at: out.arrival, drive: 1 }, home, out.startFuel - out.fuelUsed);
      work.push({
        title: other.title, route: towns[other.to].name, pay: payOf(game, other), shuttle: undefined,
        out: out.arrival - trip.occupied, back: back.arrival - out.arrival,
      });
    } catch {
      // A one-way opportunity without a course home doesn't fit.
    }
  }
  return work;
}

/** Be back before loading begins. A solver-imposed wait in orbit isn't shore leave. */
export function shoreTime(trip: Trip, row: Departure | undefined, candidates: LocalWork[]) {
  if (!row) return { usable: 0, work: [] };
  const usable = Math.max(0, row.at - trip.ready - SAFETY);
  const work = 'quote' in row && !row.quote.late && !row.quote.blocked
    ? candidates.filter(job => job.out + job.back <= usable) : [];
  return { usable, work };
}
