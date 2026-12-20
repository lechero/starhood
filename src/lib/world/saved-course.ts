// A course a career saved, flown again when the career opens.
//
// Sol's orbits were corrected after some careers were saved (#51, 20 Dec
// 2026: JPL Horizons elements and published moon phases). A course saved
// before then keeps burns that no longer reach its berth, and replaying it
// throws, which would stop the whole career from opening. Such a course is
// planned again from the same berth, time, thrust, mass and fuel. The planner
// is deterministic, so it lands close to the old one, and the next save keeps
// the new course.
import { NoCourseError, planCourse, resumeStationCourse, type Course, type Order, type StationBurns } from '../flight/navigation';
import type { Propagator } from '../flight/propagator';
import { livingSol } from './system';

export function resumeSaved(gravity: Propagator, order: Order, burns: StationBurns): Course {
  try {
    return resumeStationCourse(gravity, order, burns);
  } catch {
    try {
      return planCourse(livingSol, order);
    } catch (error) {
      // A long coast and a short one leave in different windows: one may still fit the fuel.
      if (error instanceof NoCourseError) return planCourse(livingSol, { ...order, longCoast: !order.longCoast });
      throw error;
    }
  }
}
