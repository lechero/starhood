import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { draftPlan } from '../lib/vessel/draft';
import { openFleetBook } from '../lib/vessel/fleet-book';
import { courseOf } from '../lib/vessel/orders';
import { waypointAt } from '../lib/vessel/waypoint';
import type { DeckStatus } from './ship-ports';

type Ring = ReturnType<DeckStatus['orbitFor']>;
// The voyage clock, with the date when the caller has one. The date tells a
// reset flight from the one the orders were given in.
type Clock = Pick<DeckStatus, 'state'> & { jd?: number };

// The ring's own basis turns once per ring period. Take that turn off an
// inertial angle to place a point where the charts draw it.
function chart(s: Clock, ring: Ring) {
  const elapsed = s.state.elapsed;
  const spin = (TAU * (elapsed % ring.period)) / ring.period;
  const at = (angle: number, reach: number) =>
    ring.slots[0].map(
      (x, i) => reach * (x * Math.cos(angle - spin) + ring.slots[2][i] * Math.sin(angle - spin)),
    ) as Vec3;
  return { elapsed, epoch: s.jd === undefined ? undefined : s.jd - elapsed / SECONDS_PER_DAY, at };
}

// Where the order book puts a hull, in the terms `fleetPositions` returns.
// Undefined leaves her on her charted circle.
export function orderedPosition(hull: string, s: Clock, ring: Ring) {
  const { elapsed, epoch, at } = chart(s, ring);
  const book = openFleetBook();
  const fix = book.fix(hull, elapsed, ring.period, epoch);
  const leg = book.waypoint(hull, elapsed);
  if (leg && leg.host === ring.host.id) {
    const offset = waypointAt(leg, elapsed);
    const after = waypointAt(leg, elapsed + 0.5);
    const before = waypointAt(leg, elapsed - 0.5);
    const tangent = after.map((v,i) => v - before[i]) as Vec3;
    return {period: TAU, offset, tangent, live: true, orbit: undefined};
  }
  if (!fix) return;
  // The views take velocity as tangent × TAU / period.
  const turns = fix.period / TAU;
  const climb = at(fix.angle, fix.radial * turns);
  const tangent = at(fix.angle + Math.PI / 2, fix.along * turns).map((x, i) => x + climb[i]) as Vec3;
  // Between burns she is on no circle, and her tangent is not square to her
  // offset. A view that would draw a circle through her takes `orbit`
  // instead: the way she flies over the next period.
  const live = book.phase(hull, elapsed) === 'transfer';
  const ahead = (i: number) => book.fix(hull, elapsed + (fix.period * i) / 96, ring.period)!;
  const orbit = live
    ? { points: Array.from({ length: 97 }, (_, i) => at(ahead(i).angle, ahead(i).radius)) }
    : undefined;
  return { period: fix.period, offset: at(fix.angle, fix.radius), tangent, live, orbit };
}

// What is left of a hull's order, for a chart to draw: the transfer still to
// fly, the burns still to make and the circle she will hold afterwards.
export function orderPlan(hull: string, s: Clock, ring: Ring) {
  const { elapsed, at } = chart(s, ring);
  const course = openFleetBook().course(hull, elapsed, ring.period);
  if (!course) return;
  return {
    path: course.path.map((point) => at(point.angle, point.radius)),
    burns: course.burns.map((point) => at(point.angle, point.radius)),
    // The destination circle as its radial and quarter-turn vectors.
    orbit: [at(0, course.radius), at(Math.PI / 2, course.radius)] as [Vec3, Vec3],
  };
}

// The order being composed at a Helm, as the same picture: the whole
// transfer, both burns and the orbit she would hold. Nothing is flown yet.
export function draftCourse(s: Clock, ring: Ring) {
  const draft = draftPlan();
  if (!draft) return;
  const { elapsed, at } = chart(s, ring);
  const course = courseOf(draft.plan, elapsed, ring.period);
  if (!course) return;
  return {
    hull: draft.hull,
    meets: draft.plan.order.kind === 'rendezvous',
    path: course.path.map((point) => at(point.angle, point.radius)),
    burns: course.burns.map((point) => at(point.angle, point.radius)),
    orbit: [at(0, course.radius), at(Math.PI / 2, course.radius)] as [Vec3, Vec3],
  };
}
