import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { fuelAt, type MassProfile } from '../flight/fuel';
import { stationAt, type Course, type Order } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { registry, isMerchant, type Class, type Merchant } from '../flight/registry';
import { matchesDeparture } from '../flight/route';

export const ports = {
  earth: { name: 'Highport', slot: 1, goods: 'Water', unit: 200, sale: 300 },
  moon: { name: 'Shackleton Port', slot: 3, goods: 'Propellant', unit: 100, sale: 160 },
};
export type Port = keyof typeof ports;
const other = (at: Port): Port => (at === 'earth' ? 'moon' : 'earth');
export function profile(hull: Class, tonnes: number): MassProfile {
  const { dry, tank, hold } = registry[hull];
  if (!Number.isInteger(tonnes) || tonnes < 0 || tonnes > hold) throw new Error('Invalid payload');
  return { dryKg: dry * 1000, tankKg: tank * 1000, cargoKg: tonnes * 1000 };
}
export function quote(run: Run, hull: Merchant, tonnes: number) {
  const origin = run.berth;
  const { goods, unit, sale } = ports[origin];
  const cost = unit * tonnes,
    proceeds = sale * tonnes;
  return {
    id: run.next,
    hull,
    tonnes,
    goods,
    origin,
    destination: other(origin),
    cost,
    proceeds,
    profit: proceeds - cost,
  };
}
type Job = ReturnType<typeof quote>;
interface Transaction {
  id: number;
  action: 'Loaded' | 'Refund' | 'Delivered';
  amount: number;
  balance: number;
  goods: string;
  tonnes: number;
}
export interface Run {
  next: number;
  berth: Port;
  credits: number;
  stock: Record<Port, number>;
  job: Job | null;
  course: Course | null;
  time: number;
  ledger: Transaction[];
}
export const newRun = (): Run => ({
  next: 1,
  berth: 'earth',
  time: 0,
  credits: 1000,
  stock: { earth: 120, moon: 90 },
  job: null,
  course: null,
  ledger: [],
});
function transaction(run: Run, job: Job, action: Transaction['action'], amount: number) {
  const { id, goods, tonnes } = job;
  const balance = run.credits + amount;
  return { credits: balance, ledger: [{ id, action, amount, balance, goods, tonnes }, ...run.ledger] };
}
export function blocked(run: Run, offer: Job) {
  if (run.job || run.course) return 'Shipment already loaded';
  if (
    !isMerchant(offer.hull) ||
    !Number.isInteger(offer.tonnes) ||
    offer.tonnes < 1 ||
    offer.tonnes > registry[offer.hull].hold
  )
    return 'Check hold capacity';
  const live = quote(run, offer.hull, offer.tonnes);
  if ((Object.keys(live) as (keyof Job)[]).some((k) => offer[k] !== live[k])) return 'Quote expired';
  if (run.stock[offer.origin] < offer.tonnes) return 'Insufficient stock';
  if (offer.cost > run.credits) return 'Insufficient funds';
  return '';
}
export function buy(run: Run, offer: Job): Run {
  if (blocked(run, offer)) return run;
  const { origin, tonnes } = offer;
  return {
    ...run,
    ...transaction(run, offer, 'Loaded', -offer.cost),
    next: run.next + 1,
    job: { ...offer },
    stock: { ...run.stock, [origin]: run.stock[origin] - tonnes },
  };
}
export function cancel(run: Run, id: number): Run {
  const offer = run.job;
  if (!offer || offer.id !== id || run.course) return run;
  return {
    ...run,
    ...transaction(run, offer, 'Refund', offer.cost),
    job: null,
    stock: { ...run.stock, [offer.origin]: run.stock[offer.origin] + offer.tonnes },
  };
}
// This introductory lane includes a full tank at each berth. Navigation
// shares both the station ephemeris and the two-burn solver with the sandbox.
export function shipmentOrder(offer: Job, time: number, drive: number): Order {
  const { origin, destination: target } = offer;
  const g = new Propagator(sol, J2000);
  const stationSlot = ports[origin].slot;
  const mass = profile(offer.hull, offer.tonnes);
  return {
    epoch: J2000,
    state: stationAt(g, origin, time, [0, 0, 0], stationSlot).state,
    origin,
    target,
    drive,
    longCoast: false,
    stationSlot,
    destinationSlot: ports[target].slot,
    mass,
    fuel: mass.tankKg,
  };
}
export function launch(run: Run, id: number, course: Course): Run {
  const job = run.job;
  if (
    !job ||
    id !== job.id ||
    run.course ||
    run.berth !== job.origin ||
    course.target !== job.destination ||
    course.intercept ||
    !matchesDeparture(course, shipmentOrder(job, run.time, course.drive))
  )
    return run;
  return { ...run, course };
}
export function advance(run: Run, elapsed: number): Run {
  if (!run.course || !Number.isFinite(elapsed) || elapsed <= run.time) return run;
  const time = Math.min(elapsed, run.course.arrival);
  return { ...run, time, berth: time === run.course.arrival ? run.job!.destination : run.berth };
}
export function fuelRemaining(run: Run) {
  return run.course ? fuelAt(run.course, run.time) : run.job ? registry[run.job.hull].tank * 1000 : 0;
}
export function sell(run: Run, id: number): Run {
  const job = run.job;
  if (
    !job ||
    job.id !== id ||
    !run.course ||
    run.time !== run.course.arrival ||
    run.berth !== job.destination ||
    run.course.slot !== ports[run.berth].slot
  )
    return run;
  return { ...run, ...transaction(run, job, 'Delivered', job.proceeds), job: null, course: null };
}
