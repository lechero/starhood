import { planCourse, stationAt, type Course, type Order } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { beltSite, flightSystem } from '../flight/ship-belt';
import { voyageSol } from '../flight/lagrange';
import { livingSol } from '../world/system';
import { wayStation } from './anchorages';
import { massOf } from './game';
import type { Game } from './types';

// The course the helm would lay, asked of the real planner without a deck:
// the same `planCourse` and the same order the deck gives it (a berth to a
// berth, constant drive, the belt berth of a belt world, her own mass). The
// range and balance scripts and the tests fly her on this. The page does not
// load it.

/** The course from a berth at one world to another for a ship casting off on this Julian date, or why there is none. */
export function lay(from: string, to: string, jd: number, drive: number, game: Game, fuelKg?: number): Course | string {
  const mass = massOf(game);
  const gravity = new Propagator(wayStation(from) ? voyageSol : livingSol, jd);
  const slot = beltSite(from)?.slot ?? 0;
  const order: Order = {
    epoch: jd,
    state: stationAt(gravity, from, 0, [0, 0, 0], slot).state,
    origin: from,
    target: to,
    drive,
    longCoast: false,
    fuel: fuelKg ?? mass.tankKg,
    mass,
    stationSlot: slot,
    constantDrive: true,
    destinationSlot: beltSite(to)?.slot,
  };
  try {
    return planCourse(flightSystem(order), order);
  } catch (error) {
    return error instanceof Error ? error.message : 'No course.';
  }
}

const DAY = 86_400;
const label: Record<string, string> = { earth: 'Earth', moon: 'the Moon', mars: 'Mars', ceres: 'Ceres', vesta: 'Vesta', jupiter: 'Jupiter' };
/** The crossings the guide's table of trips shows. */
export const tripPairs: [from: string, to: string][] = [['earth', 'moon'], ['moon', 'mars'], ['mars', 'ceres'], ['earth', 'ceres'], ['ceres', 'vesta']];
/** One row of the guide for a crossing on a date, at 1 g and at her top setting: days and tonnes burned from a full tank. */
export function tripRow(from: string, to: string, jd: number, game: Game, drives: number[]) {
  const cells = drives.map((drive) => {
    const course = lay(from, to, jd, drive, game);
    return typeof course === 'string' ? 'no course' : ((course.arrival - course.departure) / DAY).toFixed(1) + ' days, ' + (course.fuelUsed / 1000).toFixed(1) + ' t';
  });
  return '| ' + [label[from].replace(/^t/, 'T') + ' to ' + label[to], ...cells].join(' | ') + ' |';
}
