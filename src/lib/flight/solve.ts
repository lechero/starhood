import { livingSol } from '../world/system';
import { NoCourseError, planCourse, type Order, type Result } from './navigation';
import { planPassage, type PassageAsk, type PassagePlan } from './passage';
import { Propagator } from './propagator';
import { voyageSol } from './lagrange';
import { flightSystem } from './ship-belt';

export type Ask = Order | PassageAsk;

// A passage is planned on one ephemeris cursor for as long as the epoch holds.
let cursor: Propagator | undefined;

/** One planning job, as a worker answers it: a transfer to another world, or
 * a passage to a ship or a station of the world the ship circles. */
export function solve(ask: Ask): Result | PassagePlan {
  try {
    if ('passage' in ask) {
      const system = ask.voyage ? voyageSol : livingSol;
      if (cursor?.epoch !== ask.epoch || cursor.layout.system !== system) cursor = new Propagator(system, ask.epoch);
      return planPassage(cursor, ask.passage, ask.target);
    }
    return { course: planCourse(flightSystem(ask), ask) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Course calculation failed.',
      ...(error instanceof NoCourseError && error.needed !== undefined && { needed: error.needed }),
    };
  }
}
