import { AU_KM } from '../astro/constants';
import { SystemLayout } from '../astro/layout';
import { cruiseSpeed, G, transferDuration } from '../flight/controls';
import { inertMass, propellant, type MassProfile } from '../flight/fuel';
import { voyageSol } from '../flight/lagrange';

// How long a crossing is on a given date, before the planner is asked. The
// planner's time for a crossing follows from how far apart the two worlds
// are when she casts off, so the same sum is done here from their places on
// the date. The days agree with the planner. The burn is an estimate: a
// straight run at the speed the days ask for, good to about one part in
// twenty. `legs.test.ts` holds both against the real planner.

/** Under this many km the planner flies a local run, slower and gentler. */
const LOCAL_KM = 1e6;
/** A local run curves round the world it leaves: the straight sum is short by about this much. */
const LOCAL_BEND = 1.25;

export interface Leg {
  days: number;
  /** km/s, both burns. */
  deltaV: number;
  /** How far apart the two worlds are on the day, in AU. */
  au: number;
}

type V = [number, number, number];
let layout: SystemLayout | undefined;
const known = new Map<string, Leg>();

function place(id: string, jd: number): V {
  layout ??= new SystemLayout(voyageSol);
  layout.updatePositions(jd);
  const i = layout.indexOf(id) * 3;
  return [layout.abs[i] * AU_KM, layout.abs[i + 1] * AU_KM, layout.abs[i + 2] * AU_KM];
}
function speed(id: string, jd: number): V {
  const a = place(id, jd - 0.25);
  const b = place(id, jd + 0.25);
  return [(b[0] - a[0]) / 43_200, (b[1] - a[1]) / 43_200, (b[2] - a[2]) / 43_200];
}
const gap = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Where a place is on a date, from the Sun and in AU. */
export const placeAu = (id: string, jd: number): V => place(id, jd).map((v) => v / AU_KM) as V;
/** Where a place stands round the Sun on a date: degrees along the plane of the planets. */
export function longitude(id: string, jd: number) {
  const [x, y] = place(id, jd);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Whether the chart knows a world of this name. */
export function charted(world: string) {
  layout ??= new SystemLayout(voyageSol);
  return layout.indexOf(world) >= 0;
}

/** A crossing between two worlds for a ship casting off on this Julian date at this many g. `pace` is that of her engine, as `mass.pace` has it. */
export function leg(from: string, to: string, jd: number, drive = 1, pace = 1): Leg {
  if (from === to || !charted(from) || !charted(to)) return { days: 0, deltaV: 0, au: 0 };
  // The same answer all day: nothing a captain reads moves faster than that.
  const day = Math.floor(jd);
  const key = from + '>' + to + '@' + day + 'x' + drive + (pace === 1 ? '' : '/' + pace);
  const kept = known.get(key);
  if (kept) return kept;
  const a = place(from, day);
  const range = gap(place(to, day), a);
  const local = range < LOCAL_KM;
  const seconds = transferDuration(range, drive, cruiseSpeed(range, drive, pace));
  const there = place(to, day + seconds / 86_400);
  const mean: V = [(there[0] - a[0]) / seconds, (there[1] - a[1]) / seconds, (there[2] - a[2]) / seconds];
  const zero: V = [0, 0, 0];
  const out = gap(mean, speed(from, day));
  const back = gap(mean, speed(to, day + seconds / 86_400));
  const found: Leg = { days: seconds / 86_400, deltaV: (out + back) * (local ? LOCAL_BEND : 1), au: gap(a, zero) && range / AU_KM };
  if (known.size > 4_000) known.clear();
  known.set(key, found);
  return found;
}

/** Only the days of such a crossing. A search over years asks for hundreds of dates, and this needs one look at the worlds for each. */
export function daysOn(from: string, to: string, jd: number, drive = 1) {
  if (from === to || !charted(from) || !charted(to)) return 0;
  return transferDuration(gap(place(to, jd), place(from, jd)), drive) / 86_400;
}

/** The two burns, in km/s, of a crossing that has to be over in this many seconds, for a ship casting off on this
 * Julian date. Both worlds move meanwhile. Nothing when an engine this strong cannot do it in the time. */
export function paced(from: string, to: string, jd: number, seconds: number, drive: number): number | undefined {
  const day = Math.round(jd * 4) / 4;
  const end = Math.round((day + seconds / 86_400) * 4) / 4;
  const a = spot(from, day), b = spot(to, end);
  const mean: V = [(b.place[0] - a.place[0]) / seconds, (b.place[1] - a.place[1]) / seconds, (b.place[2] - a.place[2]) / seconds];
  // The days the engine runs are slower than the coast, so the coast makes up for them.
  const pull = (drive * G) / 2;
  const burn = (speed: number) => {
    const room = seconds * seconds - (2 * speed * seconds) / pull;
    return room > 0 ? pull * (seconds - Math.sqrt(room)) : undefined;
  };
  const out = burn(gap(mean, a.speed)), back = burn(gap(mean, b.speed));
  return out === undefined || back === undefined ? undefined : out + back;
}
const spots = new Map<string, { place: V; speed: V }>();
function spot(id: string, jd: number) {
  const key = id + '@' + jd;
  let found = spots.get(key);
  if (!found) {
    if (spots.size > 4_000) spots.clear();
    spots.set(key, (found = { place: place(id, jd), speed: speed(id, jd) }));
  }
  return found;
}

/** Fuel such a crossing burns, in kg, for a ship of this mass with this much in her tank. */
export function burnOf(deltaV: number, mass: MassProfile, fuelKg = mass.tankKg, drive = 1) {
  return propellant(fuelKg, deltaV, mass, drive);
}

/**
 * Fuel she needs in her tank to fly out and back the same way with nothing
 * to buy in between: the tank that is empty when she is home again.
 */
export function thereAndBack(outKg: number, fuelKg: number, mass: MassProfile, homeMass: MassProfile = mass) {
  // What one way burns says what share of her mass the crossing leaves.
  const kept = 1 - outKg / (inertMass(mass) + fuelKg);
  const left = fuelKg - outKg;
  const backKg = (inertMass(homeMass) + left) * (1 - kept);
  return { left, backKg, short: Math.max(0, backKg - left) };
}
