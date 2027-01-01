import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { sensorTag, sourceInk } from '../lib/flight/orbit-sensors';
import { ramp } from './aurora/flight-physics';
import { ringDash } from './contact-plate';
import type { Brief, Sighted } from './plot-brief';
import { spell } from './plot-motion';
import { fleetKey, fleetPositions, unitOf } from './capitals';
import { SHOWN } from './chart-viewport';
import { atWorld, MARKED_RING, orbitScale, type localFrame } from './ship-local';
import { lookAhead, type FleetContact } from './harbour';
import { CROWDED_FAR, rimShare, type RangePlot } from './range-plot';
import { bearingDial, type ProximityMark } from './ship-navigation';
import type { DeckStatus } from './ship-ports';
import { sailsWith, taskShip } from './task-force';
import type { MapHit } from './ship-rendezvous';
import { solarProjection } from './ship-solar';
import { authorityFor } from './vessel-roster';
import { sensorPicture } from './vessel-signature';

type Local = ReturnType<typeof localFrame>;
type Tell = <T extends Sighted>(marks: readonly T[]) => { mark: T; brief: Brief }[];
type Point = { x: number; y: number };

/** Who found no room on a screen, where that was, and for how many pictures it is not tried again. */
const crowded = new WeakMap<Map<string, Point>, Map<string, Point & { pictures: number }>>();

// The formation is a metre-scale scene. Command ships beyond its range
// sit outside the compass, with a tick on their bearing and a true range.
// Ships in formation with her are in that scene, so they are not on it twice.
// At a world the whole fleet there is near. In open space only the ships that
// keep close to her are: the rest lie on one bearing, a world away.
// On a plot of the ranges about her those within its rim come in from there to
// where they are, at their own height, and with them every other ship she holds.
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
  plot?: RangePlot,
  /** The ships on runs of their own about that world. */
  runs: readonly FleetContact[] = [],
  /** What to say of each, for a captain who commands none of them, and how much ink those past the rim have. */
  told?: { brief: Tell; past: number },
) {
  const ring = s.orbitFor(host);
  const own = subtract(s.state.position, ring.position);
  const dial = bearingDial(width, height, angle, polar);
  const project = solarProjection(1, 1, angle, polar);
  const reach = atWorld(s, host) ? Infinity : orbitScale(s, host).stations;
  const size = Math.max(24, Math.min(42, Math.min(width, height) * 0.079));
  const wing = Math.max(20, Math.min(32, size * 0.8));
  const far = plot && reach < Infinity && plot.dome === 1 ? plot.at(subtract([0, 0, 0], own)) : undefined;
  const drift = subtract(ring.velocity, s.state.velocity);
  const moved = (v: Vec3, pace: number) => v.map((x, i) => drift[i] + x * pace) as Vec3;
  // A known orbit is not a live fix: what her sensors do not hold is not on the plot.
  let sighted: ReturnType<typeof sensorPicture> | undefined;
  const held = (ship: Parameters<typeof fleetKey>[0]) => {
    if (s.watch) return s.watch.tracks.has(fleetKey(ship));
    if (authorityFor(ship) !== 'hostile') return true;
    sighted ??= sensorPicture(s, ring);
    return !!sighted.held.get(ship.hull);
  };
  const ours = (ship: Parameters<typeof fleetKey>[0]) =>
    authorityFor(ship) === 'command' || !!taskShip(s.force, ship);
  // The tugs, shuttles and couriers about a station are not here. They have no place among her contacts:
  // her sensors keep no track of them, and the orbital chart draws them as the traffic of the world.
  const sights = [
    ...fleetPositions(s, ring).map(({ ship, offset, tangent, period }) => ({
      ship, offset, tangent, velocity: moved(tangent, TAU / period),
    })),
    ...(plot ? runs : []).map(({ ship, offset, ahead }) => ({
      ship, offset, tangent: ahead, velocity: moved(ahead, 1 / lookAhead),
    })),
  ]
    .filter(
      ({ ship }) =>
        (plot ? held(ship) : ours(ship)) &&
        unitOf(ship) !== followed &&
        unitOf(ship) !== alongside &&
        !(formed && sailsWith(s.force, ship) && !taskShip(s.force, ship)?.leg),
    )
    .map(({ ship, offset, tangent, velocity }) => {
      const delta = subtract(offset, own);
      const km = Math.hypot(...delta);
      const direction = project(tangent);
      const bearing = Math.atan2(delta[1], delta[0]);
      const rim = dial.point(bearing);
      // Use the spare height in portrait and width in landscape. A
      // grazing angle still leaves two distinct sides of the compass.
      const yaw = angle - bearing;
      const point = {
        x: Math.cos(yaw) * Math.min(width * 0.41, dial.radius * 1.48),
        y: Math.sin(yaw) * Math.min(height * 0.39, dial.radius * 1.55),
      };
      const share = plot ? plot.ruler.share(km) : Infinity;
      // How far she has come in from the rim to her own place.
      const placed = plot ? Math.max(plot.dome, 1 - ramp(share, 1, 1.15)) : 0;
      const [spot, foot] = plot && placed ? [plot.at(delta), plot.foot(delta)] : [point, rim];
      const mix = (a: Point, b: Point) => ({ x: a.x + (b.x - a.x) * placed, y: a.y + (b.y - a.y) * placed });
      const command = ours(ship);
      const r = (size + (wing - size) * (share > 1 ? 0 : 1)) * 0.6 + 6;
      return {
        ...mix(point, spot),
        fix: mix(rim, foot),
        km,
        ship,
        size: size + (wing - size) * (1 - ramp(share, 1, 1.1)),
        key: unitOf(ship),
        r,
        bearing: Math.atan2(-direction.y, direction.x),
        /** From her, in km and km/s. */
        at: delta,
        velocity,
        /** Within the rim she stands where she is, and nothing may move her from there. */
        set: placed === 1 && share <= 1,
        below: placed > 0.5 && delta[2] < 0,
        command,
        // For an admiral a ship of no command has no place round the rim, and
        // neither has one a world away. A captain commands none of them, and
        // sees every ship that the orbital chart has for the same sensors.
        shown: told ? Math.max(rimShare(share), told.past) : command && km <= reach ? 1 : rimShare(share),
        brief: undefined as Brief | undefined,
      };
    })
    // From open space the ships about a world are all under the mark of that world.
    .filter(({ x, y, shown }) => shown > 0 && !(far && Math.hypot(x - far.x, y - far.y) < CROWDED_FAR))
    .sort((a, b) => Number(b.command) - Number(a.command) || a.km - b.km);
  const marks = !told ? sights : told.brief(sights).map(({ mark, brief }) => {
    // Who is only named is drawn smaller than who is written out.
    const part = 0.8 + 0.2 * brief.weight;
    return { ...mark, brief, size: mark.size * part, r: mark.r * part };
  });
  const fixed = [
    { x: 0, y: 0, r: dial.radius * (plot ? 0.75 - 0.5 * plot.dome : 0.75) },
    ...nearby.map((p) => ({ x: p.x, y: p.y, r: p.station ? dial.radius * 0.32 : 12 })),
    ...marks.filter((p) => p.set),
  ];
  // Only the callouts on the close-range dial can move. Keep the true
  // orbital fixes untouched and remember each displacement through a turn.
  return marks.filter((mark) => {
    if (mark.set) return true;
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

/** What is said under the name of a contact that is written out. */
export function contactNote({ km, brief }: Pick<Contact, 'km' | 'brief'>, units?: DistanceUnit, brevity = false) {
  const range = admiralRange(km, units);
  if (!brief) return range;
  const { closing, pass } = brief;
  if (pass) return range + ' · ' + (brevity ? '' : 'nearest ') + admiralRange(pass.km, units) + ' in ' + spell(pass.seconds);
  if (Math.abs(closing) < 0.005) return range + ' · holding';
  return range + ' · ' + (closing > 0 ? 'closing' : 'opening') + (brevity ? '' : ' ' + Math.abs(closing).toFixed(2) + ' km/s');
}

export function fleetCallout(
  p: Contact, opacity = 1, picked?: string, units?: DistanceUnit, plot?: RangePlot, brevity = false,
): ProximityMark {
  const { brief } = p;
  const report = brief?.report;
  const along = (points: Vec3[]) => points.map((v) => plot!.at(v));
  return {
    id: fleetKey(p.ship),
    x: p.x,
    y: p.y,
    name: p.ship.name + (brief?.others.length ? ' +' + brief.others.length : ''),
    station: false,
    distance: brief && !brief.weight ? '' : contactNote(p, units, brevity),
    orbital: {
      ...(brief && {
        weight: brief.weight,
        standing: brief.standing,
        others: brief.others.map(fleetKey),
        tag: report && sensorTag(report),
        ring: report && { color: sourceInk[report.source], dash: ringDash(report.source) },
        track: brief.track && plot && p.set ? { ahead: along(brief.track.ahead), behind: along(brief.track.behind) } : undefined,
      }),
      opacity: opacity * p.shown,
      below: p.below,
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
        // One that stood on the plot takes her foot along. A bearing on the rim stays put.
        if (at.set) at.fix = { x: at.fix.x + (x - at.fix.x) * t, y: at.fix.y + (y - at.fix.y) * t };
        const size = at.size * at.shown * strength + p.size * orbital * local.resolve;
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
  for (const p of onRim.values()) fleet.push({ ...p, size: p.size * p.shown * strength, behind: 0, depth: 0 });
  return { axis: { x: 0, y: 0 }, view: local?.view, fleet, resolved: fleet.length > 0 };
}
