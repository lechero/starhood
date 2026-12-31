import { subtract } from '../lib/flight/propagator';
import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { ramp } from './aurora/flight-physics';
import { fleetKey, fleetPositions, unitOf } from './capitals';
import { SHOWN } from './chart-viewport';
import { atWorld, MARKED_RING, orbitScale, type localFrame } from './ship-local';
import { bearingDial, type ProximityMark } from './ship-navigation';
import type { DeckStatus } from './ship-ports';
import { sailsWith, taskShip } from './task-force';
import type { MapHit } from './ship-rendezvous';
import { solarProjection } from './ship-solar';
import { authorityFor } from './vessel-roster';

type Local = ReturnType<typeof localFrame>;
type Point = { x: number; y: number };

/** Who found no room on a screen, where that was, and for how many pictures it is not tried again. */
const crowded = new WeakMap<Map<string, Point>, Map<string, Point & { pictures: number }>>();

// The formation is a metre-scale scene. Command ships beyond its range
// sit outside the compass, with a tick on their bearing and a true range.
// Ships in formation with her are in that scene, so they are not on it twice.
// At a world the whole fleet there is near. In open space only the ships that
// keep close to her are: the rest lie on one bearing, a world away.
export function fleetCompass(
  s: DeckStatus,
  host: string,
  width: number,
  height: number,
  angle: number,
  polar: number,
  offsets: Map<string, Point>,
  controls: Omit<MapHit, 'id'>[],
  nearby: ProximityMark[],
  followed?: string,
  alongside?: string,
  formed = false,
  /** The view is moving: who has no room now is looked at again a few pictures later. */
  hurried = false,
) {
  const ring = s.orbitFor(host);
  const own = subtract(s.state.position, ring.position);
  const dial = bearingDial(width, height, angle, polar);
  const project = solarProjection(1, 1, angle, polar);
  const reach = atWorld(s, host) ? Infinity : orbitScale(s, host).stations;
  const size = Math.max(24, Math.min(42, Math.min(width, height) * 0.079));
  const marks = fleetPositions(s, ring)
    .filter(
      ({ ship }) =>
        (authorityFor(ship) === 'command' || taskShip(s.force, ship)) &&
        unitOf(ship) !== followed &&
        unitOf(ship) !== alongside &&
        !(formed && sailsWith(s.force, ship) && !taskShip(s.force, ship)?.leg),
    )
    .map(({ ship, offset, tangent }) => {
      const delta = subtract(offset, own);
      const km = Math.hypot(...delta);
      const direction = project(tangent);
      const bearing = Math.atan2(delta[1], delta[0]);
      const fix = dial.point(bearing);
      // Use the spare height in portrait and width in landscape. A
      // grazing angle still leaves two distinct sides of the compass.
      const yaw = angle - bearing;
      const point = {
        x: Math.cos(yaw) * Math.min(width * 0.41, dial.radius * 1.48),
        y: Math.sin(yaw) * Math.min(height * 0.39, dial.radius * 1.55),
      };
      return {
        ...point,
        fix,
        km,
        ship,
        size,
        key: unitOf(ship),
        r: size * 0.6 + 6,
        bearing: Math.atan2(-direction.y, direction.x),
      };
    })
    .filter(({ km }) => km <= reach)
    .sort((a, b) => a.km - b.km);
  const fixed = [
    { x: 0, y: 0, r: dial.radius * 0.75 },
    ...nearby.map((p) => ({ x: p.x, y: p.y, r: p.station ? dial.radius * 0.32 : 12 })),
  ];
  // Only the callouts on the close-range dial can move. Keep the true
  // orbital fixes untouched and remember each displacement through a turn.
  return marks.filter((mark) => {
    const { x, y, r, key } = mark;
    const free = (px: number, py: number) =>
      Math.abs(px) + r <= width / 2 - 5 &&
      Math.abs(py) + r <= height / 2 - 5 &&
      !controls.some((b) => Math.abs(px - b.x) < b.w / 2 + r && Math.abs(py - b.y) < b.h / 2 + r) &&
      !fixed.some((p) => (px - p.x) ** 2 + (py - p.y) ** 2 < (p.r + r) ** 2);
    const place = (dx: number, dy: number) => {
      if (!free(x + dx, y + dy)) return false;
      mark.x = x + dx;
      mark.y = y + dy;
      offsets.set(key, { x: dx, y: dy });
      fixed.push(mark);
      return true;
    };
    const last = offsets.get(key);
    if (last && (place(last.x * 0.85, last.y * 0.85) || place(last.x, last.y))) return true;
    if (place(0, 0)) return true;
    const full = crowded.get(offsets) ?? new Map<string, Point & { pictures: number }>();
    crowded.set(offsets, full);
    const tried = full.get(key);
    if (hurried && tried && tried.pictures-- > 0 && Math.hypot(tried.x - x, tried.y - y) < 6) return false;
    // Search outwards from the bearing, nearest clear spot first.
    for (let ring = 1; ring <= 28; ring++) {
      const d = ring * r * 0.5;
      for (let i = 0; i < ring * 8; i++) {
        const a = (i * Math.PI) / (4 * ring);
        if (place(d * Math.cos(a), d * Math.sin(a))) return true;
      }
    }
    offsets.delete(key);
    full.set(key, { x, y, pictures: 12 });
    return false;
  });
}

type Contact = ReturnType<typeof fleetCompass>[number];

export function fleetCallout(p: Contact, opacity = 1, picked?: string, units?: DistanceUnit): ProximityMark {
  return {
    id: fleetKey(p.ship),
    x: p.x,
    y: p.y,
    name: p.ship.name,
    station: false,
    distance: admiralRange(p.km, units),
    orbital: {
      opacity,
      picked: picked === fleetKey(p.ship),
      size: p.size,
      color: '#' + p.ship.color.toString(16).padStart(6, '0'),
      fix: p.fix,
    },
  };
}

export type MarkerFrame = {
  /** Where the camera's axis meets the chart. */
  axis: Point;
  resolved: boolean;
  view?: Local['view'];
  fleet: (Point & Pick<Local['fleet'][number], 'ship' | 'size' | 'behind' | 'bearing' | 'depth'>)[];
};

// Each hull owns just one mesh, including on an interrupted zoom. Move
// the command ships from their compass bearings into their orbital slots.
// Other ships grow in after the nearby station has cleared the view.
export function fleetMarkers(contacts: Contact[], local: Local | null, strength: number, orbital: number): MarkerFrame {
  const fleet: MarkerFrame['fleet'] = [];
  const onRim = new Map(contacts.map((p) => [p.key, p]));
  const reveal = ramp(orbital, 0.36, 0.96);
  if (local?.resolved && (local.radius * local.ring.radius) / local.reach > MARKED_RING) {
    for (const p of local.fleet) {
      const at = onRim.get(unitOf(p.ship));
      const x = p.x - local.axis.x,
        y = p.y - local.axis.y;
      if (at) {
        const t = p.shown > SHOWN ? ramp(orbital, 0.06, 0.76) : 0;
        // Move this frame's pin and name with the model. The bearing fix stays put.
        at.x += (x - at.x) * t;
        at.y += (y - at.y) * t;
        const size = at.size * strength + p.size * orbital * local.resolve;
        fleet.push({ ...at, size, behind: p.behind * t, depth: p.depth });
        onRim.delete(unitOf(p.ship));
      } else if (reveal > 0) {
        // Keep even fully occluded hulls in Orbit's depth ordering.
        fleet.push({
          x,
          y,
          ship: p.ship,
          bearing: p.bearing,
          behind: p.behind,
          depth: p.depth,
          size: p.size * reveal * local.resolve,
        });
      }
    }
  }
  // Ships travelling between Earth and the Moon can stay in view long
  // after the station ring has closed. Each unit owns its own model.
  if (local && reveal > 0) {
    for (const p of local.runs)
      fleet.push({ ...p, x: p.x - local.axis.x, y: p.y - local.axis.y, size: p.size * reveal * p.ink });
  }
  for (const p of onRim.values()) fleet.push({ ...p, size: p.size * strength, behind: 0, depth: 0 });
  return { axis: { x: 0, y: 0 }, view: local?.view, fleet, resolved: fleet.length > 0 };
}
