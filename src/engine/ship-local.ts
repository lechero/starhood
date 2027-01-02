import { admiralRange, type DistanceUnit } from '../lib/astro/admiral-distance';
import { pickedMark, reserveTraffic } from './chart-layout';
import {
  chartHull,
  chartViewport,
  clearBounds,
  orbitRadius,
  SHOWN,
  shareInView,
  type ChartFocus,
} from './chart-viewport';
import { drawPlate, hostileCorners, nameFont, ringDash, SIGN_WIDTH, tagRoom, type Plate } from './contact-plate';
import type { LabelGlide } from './label-glide';
import { labelSlots } from './label-slots';
import { standingOf, type Standing } from './plot-priority';
import { fleetPositions, fleetKey, fleetFor, unitOf, type Capital } from './capitals';
import { draftCourse, orderPlan } from './vessel-orders';
import { sensorTag as reportTag, horizon, sourceInk } from '../lib/flight/orbit-sensors';
import { QUIET_RANGE, reconCraft } from '../lib/flight/ranges';
import { drawSensors, sensorPicture, sensorTag } from './vessel-signature';
import { authorityFor, commandable, fleetHost, rosterFor } from './vessel-roster';
import { sensorFocus, sensorLayers } from '../lib/vessel/sensor-layers';
import { fromBasis } from '../lib/astro/frames';
import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { globeMask, roundGlobe, splitLine, traceRuns } from './globe-mask';
import { orbit } from './orbit-path';
import { designFor, hasModule, facilityKey, facilityPositions, facilitiesFor, supportRadius } from './facilities';
import type { DeckStatus } from './ship-ports';
import type { ScopeInk } from './ship-tactical';
import type { MapHit } from './ship-rendezvous';
import { chartDepth, solarProjection } from './ship-solar';
import { LOCAL_SYSTEM, NAV_MAX, NAV_WIDE, orbitReach, type OrbitScale } from './ship-zoom';
import {
  drawVelocity,
  drawAssist,
  orbitArc,
  transferMilestones,
  transferDistances,
  type TransferLayers,
} from './ship-transfer';
import { canPlotContact } from './ship-rendezvous';
import { balanced, lagrangePoint } from '../lib/flight/lagrange';
import { beltSite } from '../lib/flight/ship-belt';
import { berthTrail, bodyTrack, circularTrack, flightLegs, hostPath } from './ship-tracks';
import type { Harbour } from './harbour';
import { drawStarports, surfaceFlights } from './starport-traffic';
import { drawField } from './field-chart';
import { chartHarbour } from './harbour-chart';
import { economyInks, holdingTag, lane, type EconomyInk } from './economy-chart';
import { edgeArrow, edgeMarks, takeTurns, worldMarks } from './chart-outskirts';
import { gridOrigin, localPrimary, type GridPin } from './admiral-local';
import { LOCAL_LIMIT_KM, nearOrbitKm, reachOf } from './admiral-zoom';
import { HELM_HORIZON_KM } from '../lib/flight/nav-plot';
import { lookLens, SUN_RADIUS_KM, type LookLens } from './chart-look';
import { drawHorizon, drawHelmContacts, drawHelmMarks, drawHelmPath, type HelmChart, type HelmInk } from './helm-chart';

type Point = { x: number; y: number };
/** The eye of a chart in perspective: the place it turns about, in km from the
 * Sun, the focal length in pixels, and how far it has eased in. What it is
 * turned towards is named before all else that is far away, or else the world
 * that it is at. */
export type ChartLook = { at: Vec3; from?: string; to?: string; toWorld?: string; focal: number; mix: number };
const inkOf = (color: number) => '#' + color.toString(16).padStart(6, '0');
// The Sun is drawn at least this large on a chart in perspective, in pixels.
const FAR_SUN = 9;
// The magnification at which chart markers stop growing: the Vicinity stop.
const CLOSEUP_GROWTH = 9;
// Round distances for the room outside an Admiral chart's ring.
const outerDistances = [5 * AU_KM, 30 * AU_KM];
// How much of their ink the marks and the name of a hull behind the world keep.
const GHOST_INK = 0.5;
// And a line: enough to follow it round the far side, and no more.
const GHOST_LINE = 0.3;
// The hulls of a ring are drawn from their models once its radius is more than this many pixels.
export const MARKED_RING = 45;
// A hull alone in open space is drawn at least this large, in pixels: room for her own model.
const LONE_HULL = 30;
// Clear canvas left around the ring for the worlds outside it, in pixels.
const OUTSKIRTS = 46;
const ramp = (n: number, from: number, to: number) => {
  const t = Math.max(0, Math.min(1, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function localHost(s: DeckStatus, selection: string) {
  if (selection) return selection;
  if (s.local) return s.local.port.id;
  const distance = (id: string) => norm(subtract(s.state.position, s.bodies.find((p) => p.body.id === id)!.position));
  return s.course && distance(s.course.target) < distance(s.course.origin) ? s.course.target : s.reference;
}

// A chart pinned to a world keeps it while Aurora lies where the pin was
// made, and through a flight, planned or under way: the world she sails from
// stays put across the halfway point. Once she has arrived at another world
// the pin has done its work. It is let go there, so the chart opens on the
// world she is at.
export function pinLapsed(
  s: Pick<DeckStatus, 'planning' | 'course' | 'phase' | 'reference'>,
  pin: string,
  madeAt: string,
) {
  if (!pin) return false;
  const flying = s.planning || (!!s.course && s.phase !== 'arrived');
  return !flying && s.reference !== madeAt && s.reference !== pin;
}

/** From the ship to the edge of her chart: Pluto and Neptune on either side of the Sun. */
const FAR_MAX = 80 * AU_KM;
export function orbitScale(s: DeckStatus, id: string, fit = 0): OrbitScale {
  const ring = s.orbitFor(id);
  const outer = facilitiesFor(id).some((p) => (p.slot ?? 0) >= 8);
  const stations = ring.radius * (fleetFor(id, s.merchantFleet).length ? 1.98 : outer ? 1.72 : 1.35);
  const balance = lagrangePoint(id);
  const system =
    id === 'earth' || id === 'moon' || balance?.body.parentId === 'earth'
      ? 505000
      : balance
      ? 1.9e6
      : Math.max(ring.radius * 4, ...ring.moons.map((m) => 1.2 * m.body.orbit!.a * AU_KM * (1 + m.body.orbit!.e)));
  // Where there are ports out to Pluto, the chart goes out to Pluto.
  const limit = s.bodies.some((p) => p.body.id === 'pluto') ? FAR_MAX : NAV_MAX;
  return { stations, system, limit: Math.max(limit, fit * 1.25, 4 * system) };
}

// She is at a world inside the station fit of its chart, which holds the whole
// fleet there: the reach the Admiral's ruler offers its Stations stop within.
// Beyond it she is in open space, whatever world she is still reckoned from.
export const atWorld = (s: DeckStatus, id: string) =>
  norm(subtract(s.state.position, s.orbitFor(id).position)) <= orbitScale(s, id).stations;

// Station and satellite geometry is linear, and so is a fight, at a small
// world as at Earth. Soften the outer scale only beyond the grid and after
// the full moon system fits, using the same function for every fix,
// mesh, flight sample and hit target. Inclined tracks keep their true bearing.
const LINEAR_KM = LOCAL_LIMIT_KM;
function orbitalDistance(km: number, knee: number) {
  return km <= knee ? km : knee * (1 + Math.log(km / knee));
}

export function orbitProjection(radius: number, reach: number, system: number, angle: number, polar: number) {
  // The same radial function applies on both sides of the limb.
  // Normalizing by its value at reach makes every zoom step monotone.
  const knee = Math.max(LINEAR_KM, 2 * system);
  if (reach <= knee) return solarProjection(radius, reach, angle, polar);
  const plane = solarProjection(radius, orbitalDistance(reach, knee), angle, polar);
  return (v: Vec3) => {
    const km = norm(v);
    const p = plane(v);
    if (km <= knee) return p;
    const weight = orbitalDistance(km, knee) / km;
    return { x: p.x * weight, y: p.y * weight };
  };
}

/** A ship's game can temporarily borrow the flight chart. All layers share
 * the same flight snapshot, local projection and true ship position. */
export interface OrbitalAction {
  km: number;
  bands: import('../lib/flight/orbit-sensors').RangeBand[];
  moving: boolean;
  reserve(frame: ReturnType<typeof localFrame>, width: number, height: number): Omit<MapHit, 'id'>[];
  draw(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof localFrame>): void;
}

export function localFrame(
  s: DeckStatus,
  width: number,
  height: number,
  zoom: number,
  angle: number,
  selection: string,
  polar = 0,
  scale = orbitScale(s, localHost(s, selection)),
  follow?: ChartFocus & { centerHost?: boolean; outKm?: number; portTraffic?: boolean; shipOrigin?: boolean },
  // The working traffic, for the ships of the fleet that are on a run.
  traffic?: Harbour,
  blocks?: { pin?: GridPin; mix: number },
  // The place the chart is drawn in perspective about, in km from the Sun.
  look?: ChartLook,
) {
  const seed = localHost(s, selection);
  const span = orbitReach(scale, zoom);
  const id = blocks ? (blocks.pin?.host ?? localPrimary(s, seed, Math.min(LOCAL_LIMIT_KM, span))) : seed;
  const ring = s.orbitFor(id);
  // Fit the inner docking ring during a skip. Leave enough room for
  // the docked ship at the narrowest edge of a phone.
  const reach = follow?.centerHost
    // A craft out past the berths stays in sight until she is back.
    ? Math.max(ring.radius * (Math.min(width, height) < 510 ? 1.18 : 1.09), (follow.outKm ?? 0) * 1.14)
    : blocks ? Math.min(LOCAL_LIMIT_KM, Math.max(nearOrbitKm(reachOf(ring.host)), span)) : span;
  const companion = id === 'earth' ? 'moon' : id === 'moon' ? 'earth' : null;
  const wide = !blocks && zoom > NAV_WIDE;
  // How far the chart has opened from the station fit to the whole system.
  // By then the Admiral's shows every world: on the view, or marked at its edge.
  const admiral = !!follow?.admiral;
  const overlay = blocks?.pin?.key === 'aurora';
  // One in perspective shows them at any range, along its horizon.
  const wideOpen = admiral && (!blocks || overlay) ? ramp(zoom, 1.35, 1.9) : 0;
  const open = look ? Math.max(wideOpen, look.mix) : wideOpen;
  const family = balanced(id);
  const kin = (world: string) => world === id || world === companion || world === s.target || family.includes(world);
  const sites = s.bodies.filter(({ body, position }) =>
    blocks ? norm(subtract(position, ring.position)) <= LOCAL_LIMIT_KM : wide || open > 0 || kin(body.id),
  );
  const view = chartViewport(follow);
  const offset = subtract(s.state.position, ring.position);
  const margin = admiral ? 12 + (OUTSKIRTS - 12) * open * ramp(Math.min(width, height), 420, 620) : 12;
  let radius = Math.max(30, Math.min(width, height) / 2 - margin);
  // Inside the station fit the chart is a close-up around the followed ship.
  const closeup = blocks && !overlay ? 1 : Math.max(1, scale.stations / reach);
  if (follow && !follow.centerHost) {
    // Fit the whole ring once. A close-up magnifies that chart about the
    // ship, so the rim keeps its place and reads the range from her.
    const fix = orbitProjection(radius, Math.max(reach, scale.stations), scale.system, angle, polar)(offset);
    // A site map frames the globe and Aurora. The wider fleet formation
    // can lie outside the labels, but the host must clear them at every tilt.
    if (follow.workArea) {
      const extent = ring.host.radiusKm / reach + 0.09;
      radius = Math.min(
        radius * 1.55,
        follow.workArea.x / (Math.abs(fix.x) / radius + extent),
        follow.workArea.y / (Math.abs(fix.y) / radius + extent),
      );
    } else {
      const share = look ? 1 - look.mix : 1;
      const fitted = follow.radius ?? orbitRadius(width, height, radius, { x: fix.x * share, y: fix.y * share }, 0.84);
      // The grid can continue under the instruments and out to the sides.
      // Keep the near-orbit globe clear of the command bar.
      const localRadius = Math.min(width * .46, height * (reach < ring.host.radiusKm * 1.6 ? .42 : .5));
      radius = overlay ? fitted : fitted + (localRadius - fitted) * (blocks?.mix ?? 0);
    }
  }
  // Closing on the ring opens room between the hulls. Let them grow into it,
  // as far as the nearest named close-up. Closer than that is open space.
  const growth = Math.min(closeup, CLOSEUP_GROWTH) ** 0.4;
  const facilities = facilityPositions(s, ring);
  const outer = facilities.some(({ port }) => (port.slot ?? 0) >= 8);
  // The followed ship is the chart's own. A sister of her class is another ship.
  const followed = follow?.unit ?? follow?.hull;
  // A known orbit is not a live fix. Keep unobserved hostiles out of
  // Aurora's chart, its edge arrows, the Grid picker and hit testing.
  let tracks: ReturnType<typeof sensorPicture> | undefined;
  const ships = fleetPositions(s, ring).filter(({ ship }) => {
    if (unitOf(ship) === followed) return false;
    if (s.watch) return s.watch.tracks.has(fleetKey(ship));
    if (!admiral || followed || authorityFor(ship) !== 'hostile') return true;
    tracks ??= sensorPicture(s, ring);
    return !!tracks.held.get(ship.hull);
  });
  const moons = ring.moons.filter((m) => m.body.id !== 'moon');
  const sailing = (traffic?.fleet(id) ?? []).filter(p => !s.watch || s.watch.tracks.has(fleetKey(p.ship)));
  const grid =
    blocks &&
    gridOrigin(
      s,
      ring,
      reach,
      blocks.pin,
      follow?.name ?? s.shipName ?? 'Aurora',
      [...ships, ...sailing.filter((p) => unitOf(p.ship) !== followed)],
      facilities,
    );
  const flat = blocks
    ? solarProjection(radius, reach, angle, polar)
    : orbitProjection(radius, reach, scale.system, angle, polar);
  const away = chartDepth(angle, polar);
  const pivot = look && subtract(look.at, ring.position);
  const lens: LookLens | undefined = look && pivot && lookLens({
    plane: solarProjection(radius, reach, angle, polar),
    depth: (v) => (away(v) * radius) / reach,
    focal: look.focal,
    pivot,
    flat,
    mix: look.mix,
  });
  const projection = lens?.project ?? flat;
  /** What the distance does to the size of a marker there. */
  const shrink = (v: Vec3) => (lens ? Math.max(0.5, Math.min(1.5, lens.scale(v))) : 1);
  // A close engagement can be several AU from the reference world.
  // Subtract in km before projecting to avoid huge canvas translations
  // that quantize a 600 km gun ring into steps of several pixels.
  const project = follow?.shipOrigin ? (v: Vec3) => projection(subtract(v, offset)) : projection;
  const fix = project(offset);
  // Where the axis of the camera meets the chart: at the followed ship, or at
  // the place looked from. The view can be slid off it.
  const axis = pivot ? project(pivot) : fix;
  const pan = follow?.pan;
  // A station time lapse keeps the world still as the fleet moves around it.
  if (!follow?.centerHost) view.lock({ x: axis.x - (pan?.x ?? 0), y: axis.y - (pan?.y ?? 0) });
  if (grid && blocks && !overlay) {
    const center = project(grid.origin);
    view.lock({
      x: fix.x * (1 - blocks.mix) + center.x * blocks.mix,
      y: fix.y * (1 - blocks.mix) + center.y * blocks.mix,
    });
  }
  const { centre: viewport } = view;
  // The host's own disc, at the scale of the orbits.
  const world = { ...project([0, 0, 0]), size: ((radius * ring.host.radiusKm) / reach) * (lens?.scale([0, 0, 0]) ?? 1) };
  // On a chart in perspective what is far away can go down behind the world.
  const setBehind = (offset: Vec3, p: Point) =>
    !!lens && away(offset) > 0 && Math.hypot(p.x - world.x, p.y - world.y) < world.size;
  const clear = clearBounds(width, height, follow?.fade);
  const inFrame = (p: Point, gap: number) =>
    Math.abs(p.x - viewport.x) < width / 2 - gap && Math.abs(p.y - viewport.y) < height / 2 - gap;
  // A close-up leaves the host's limb across a corner of the chart.
  const shown = (p: Point, size: number, host: boolean) => inFrame(p, host && (blocks || lens || closeup > 1) ? -size : size);
  // How fast a world and the host draw apart, in km/s.
  const opening = (offset: Vec3, drift: Vec3) => offset.reduce((sum, x, i) => sum + x * drift[i], 0) / norm(offset);
  const planets = sites.map(({ body, position, velocity }) => {
    const offset = subtract(position, ring.position);
    const km = grid ? norm(subtract(offset, grid.origin)) : norm(offset);
    const point = project(offset);
    const host = body.id === id;
    // The host's marker settles to its smallest as the orbits close in on it.
    const least = admiral ? 13 - 4 * ramp(zoom, LOCAL_SYSTEM, NAV_WIDE) : wide ? 9 : 13;
    const drawn = ((radius * body.radiusKm) / reach) * (lens?.scale(offset) ?? 1);
    const size = host ? Math.max(least, drawn) : Math.max(5, Math.min(10, radius * 0.05), lens ? drawn : 0);
    const at = { x: point.x - viewport.x, y: point.y - viewport.y };
    if (admiral && !host) {
      // Every world stays where the chart's scale puts her, and shrinks away as
      // she leaves the view. They arrive as the system opens up. A moon goes as
      // its orbit closes.
      const share = shareInView(at, clear, size);
      const clearOf = lens ? Math.min(size, 10) : size;
      const ink = grid ? 1 : (kin(body.id) ? 1 : open) * ramp(Math.hypot(point.x, point.y), clearOf + 13, clearOf + 27);
      const far = lens ? 1 : Math.max(0.65, Math.min(1, (radius / Math.hypot(at.x, at.y)) ** 0.5));
      const rate = opening(offset, subtract(velocity, ring.velocity));
      const visible = ink > 0.05 && share > SHOWN && (!grid || km <= reach) && !lens?.behind(offset) && !setBehind(offset, point);
      return { body, offset, km, ...point, depth: lens?.depth(offset) ?? 0, size: size * far * ink * share, ink, rate, away: km > reach, visible };
    }
    return {
      body,
      offset,
      km,
      ...point,
      depth: lens?.depth(offset) ?? 0,
      size,
      ink: 1,
      rate: 0,
      away: false,
      visible:
        (!wide || km <= reach) &&
        (!grid || km <= reach + body.radiusKm) &&
        shown(point, size, body.id === id) &&
        !lens?.behind(offset) &&
        (body.id === id || Math.hypot(point.x, point.y) > size + 13),
    };
  });
  // The Sun keeps its place among them, on the view or at its edge.
  const toSun = ring.position.map((v) => -v) as Vec3;
  const sunAt = project(toSun);
  const sunSize = lens ? Math.max(FAR_SUN, ((radius * SUN_RADIUS_KM) / reach) * lens.scale(toSun)) : 7;
  const sunShare = shareInView({ x: sunAt.x - viewport.x, y: sunAt.y - viewport.y }, clear, sunSize);
  const sun =
    admiral && open > 0
      ? {
          ...sunAt,
          km: norm(toSun),
          size: sunSize * open * sunShare,
          ink: open,
          rate: opening(toSun, ring.velocity.map((v) => -v) as Vec3),
          away: norm(toSun) > reach,
          visible: sunShare > SHOWN && !lens?.behind(toSun) && !setBehind(toSun, sunAt),
        }
      : undefined;
  // A moon at either end of a look is a globe at its own scale, however far
  // its orbit reaches past the chart.
  const globes = moons
    .filter((moon) => lens && look && (moon.body.id === look.from || moon.body.id === look.to))
    .map(({ body, relative }) => {
      const point = project(relative);
      const drawn = ((radius * body.radiusKm) / reach) * lens!.scale(relative);
      const km = norm(subtract(relative, pivot!));
      return {
        body,
        ...point,
        km,
        rate: 0,
        away: km > reach,
        size: Math.max(5, drawn),
        visible: inFrame(point, -drawn) && !lens!.behind(relative) && !setBehind(relative, point),
      };
    });
  // Where the sunlight on them comes from: across the chart, and from beyond it.
  const sunward = toSun.map((v) => v / norm(toSun)) as Vec3;
  const light = { ...solarProjection(1, 1, angle, polar)(sunward), away: away(sunward) };
  const edge = (p: Point, gap: number) => {
    const factor = Math.max(
      1,
      Math.abs(p.x - viewport.x) / Math.max(1, width / 2 - gap),
      Math.abs(p.y - viewport.y) / Math.max(1, height / 2 - gap),
    );
    return {
      x: viewport.x + (p.x - viewport.x) / factor,
      y: viewport.y + (p.y - viewport.y) / factor,
      outside: factor > 1,
    };
  };
  const withinClear = (p: Point, gap: number) => {
    const [x, y] = [p.x - viewport.x, p.y - viewport.y];
    const factor = Math.max(
      1,
      x / Math.max(1, clear.right - gap),
      x / Math.min(-1, clear.left + gap),
      y / Math.max(1, clear.bottom - gap),
      y / Math.min(-1, clear.top + gap),
    );
    return { x: viewport.x + x / factor, y: viewport.y + y / factor, outside: factor > 1 };
  };
  const ringPixels = (radius * ring.radius) / reach;
  const size =
    grid && follow?.hullSize
      ? Math.min(chartHull(follow.hullSize), 17 + 0.18 * ringPixels)
      : follow?.hullSize
        ? follow.admiral
          ? chartHull(follow.hullSize, closeup)
          : follow.hullSize
        : Math.max(19, Math.min(46, radius * (0.14 - 0.026 * (zoom - 1)))) * growth;
  // Looking from elsewhere, she waits inside the instruments until she is on the view.
  const ship = look ? withinClear(fix, size * 0.7 + 3) : edge(fix, size * 0.7 + 3);
  // A chart about a ship draws her where she is, over her world if she is
  // there. Only the host's own chart moves her marker clear of its disc.
  for (const p of follow && (!grid || grid.reading.center.key === 'aurora') ? [] : planets) {
    if (!p.visible) continue;
    const dx = ship.x - p.x,
      dy = ship.y - p.y;
    const distance = Math.hypot(dx, dy);
    const gap = size * 0.7 + p.size + 5;
    if (distance < gap) {
      // Grow a leader along the actual projected berth bearing as the
      // orbit shrinks. Keep the ship on the same side of its host.
      const bearing = Math.atan2(dy, dx);
      const marker = { x: p.x + gap * Math.cos(bearing), y: p.y + gap * Math.sin(bearing) };
      Object.assign(ship, edge(marker, size * 0.7 + 3));
    }
  }
  // Where each leg still to fly ends about this world. A leg that ends on a
  // hold ends at no dock: on a turn, or on the ship or station she is bound for.
  const legs = flightLegs(s);
  const stops = legs
    .filter((leg) => leg.target === id && s.state.elapsed < leg.arrival)
    .map((leg) => ({
      ...project(subtract(leg.samples.at(-1)!.position, leg.targetPath.at(-1)!)),
      name:
        !leg.passage || !leg.intercept
          ? 'Dock fix'
          : leg !== legs.at(-1)
            ? 'Turn'
            : (leg.passage.to.startsWith('station/') ? 'Off ' : 'Meet ') + leg.passage.name,
    }));
  // A phone held sideways may only have 40px for the station radius at
  // Orbit. Keep the fleet fully visible there and fade on the way out.
  const readable = follow?.admiral ? Math.min(72, Math.max(38, (radius * ring.radius) / scale.stations)) : 72;
  const resolved = ringPixels > readable * (45 / 72);
  const overview = !!follow?.admiral && resolved && closeup < 2;
  // Every ship stays on her own orbit, so her marker is kept small enough for
  // the ones beside her to show.
  const full = Math.min(48, Math.max(28, radius * 0.14)) * (follow?.admiral ? 0.78 : 1);
  const compact = Math.min(24, Math.max(15, Math.min(width, height) * 0.04));
  const hull = (overview ? compact + (full - compact) * ramp(closeup, 1, 2) : full) * growth;
  // A hull on the far side of the world is behind it while the line of
  // sight to her passes through it. Her marker thins as it crosses the limb.
  const hidden = (offset: Vec3, point: Point, marker: number) => {
    const inward = world.size - Math.hypot(point.x - world.x, point.y - world.y);
    return away(offset) > 0 ? Math.max(0, Math.min(1, 0.5 + inward / marker)) : 0;
  };
  // The ring and all that is on it thin out as they close on the world,
  // before they are too small to tell apart.
  const resolve = admiral ? ramp(ringPixels, readable * (45 / 72), readable) : 1;
  // A marker's share of itself at a chart point: whole on the chart, gone
  // once it is past the edge, and small beside the followed ship.
  const room = (point: Point, marker: number) => {
    // Leave room for the followed ship when the ring is crowded.
    const apart = Math.hypot(point.x - ship.x, point.y - ship.y);
    const clearance = !follow?.hullSize
      ? 1
      : follow.admiral
        ? ramp(apart, size * 0.26, size * 0.46)
        : ramp(apart, size * 0.42, size * 0.8);
    // A hull leaving the chart shrinks away at its edge.
    const within = shareInView({ x: point.x - viewport.x, y: point.y - viewport.y }, clear, marker);
    return { within, shown: clearance * within };
  };
  // The normal close orbital chart and the time lapse share the same positions.
  // Keep the cheaper chart symbols for distant planets, tactical grids and battles.
  const detailed = !blocks && resolved && (follow?.centerHost || (follow?.portTraffic && ringPixels >= 75 && zoom <= 1.05));
  const pierSize = Math.min(50, Math.max(24, ringPixels * 0.165));
  const piers = detailed ? facilities.flatMap(({ port, offset }) => {
    const p = project(offset);
    const alongside = s.local?.port.id === id && s.local.port.slot === port.slot &&
      Math.hypot(p.x - fix.x, p.y - fix.y) < 2;
    const span = pierSize * (alongside ? 1.45 : 1) * shrink(offset);
    if (!inFrame(p, -span / 2) || (!alongside && hidden(offset, p, span) > 0.5)) return [];
    // The true berth is under our own hull. Show its dock extending
    // inboard, leaving the ship and the orbital rendezvous fix untouched.
    const offsetPx = alongside ? (span + size) * 0.46 : 0;
    const inset = offsetPx / Math.max(1, Math.hypot(p.x, p.y));
    return [{ port, slot: port.slot, x: p.x * (1 - inset), y: p.y * (1 - inset), span, alongside }];
  }) : undefined;
  const surface = detailed && inFrame(world, -world.size)
    ? surfaceFlights(ring, s.jd, s.state.elapsed, planets.find(p => p.body.id === 'earth')?.offset)
    : [];
  const fleet = ships.map((contact) => {
    const tangent = project(contact.tangent);
    const point = project(contact.offset);
    const marker = hull * shrink(contact.offset);
    const behind = hidden(contact.offset, point, marker);
    const { within, shown } = room(point, marker);
    return {
      ...contact,
      ...point,
      depth: away(contact.offset),
      off: within <= SHOWN,
      km: norm(subtract(contact.offset, grid?.origin ?? offset)),
      bearing: Math.atan2(-tangent.y, tangent.x),
      shown,
      behind,
      size: marker * shown,
    };
  });
  // The ships of the fleet on a run of their own are drawn as the hulls of the
  // ring are. Clear of the ring a ship is alone in open space: her marker has
  // room for her model there, and stays on a chart too small to show the ring.
  const ringInk = resolved && ringPixels > MARKED_RING ? resolve : 0;
  const lone = Math.max(LONE_HULL, full);
  // The followed ship's own run. The chart draws her track, and she is its middle.
  const own = sailing.find((contact) => unitOf(contact.ship) === followed);
  const runs = sailing
    .filter((contact) => contact !== own)
    .map((contact) => {
      const point = project(contact.offset);
      const heading = project(contact.ahead);
      const open = ramp(norm(contact.offset) / ring.radius, 2, 2.4);
      const marker = (hull + (lone - hull) * open) * shrink(contact.offset);
      const { within, shown } = room(point, marker);
      return {
        ...contact,
        ...point,
        depth: away(contact.offset),
        off: within <= SHOWN,
        km: norm(subtract(contact.offset, grid?.origin ?? offset)),
        bearing: Math.atan2(-heading.y, heading.x),
        behind: hidden(contact.offset, point, marker),
        // How much of her is drawn: all of her in open space, and as much as the ring beside it.
        ink: grid && !resolved ? 0 : ringInk + (1 - ringInk) * open,
        shown,
        size: marker * shown,
      };
    });
  // The Admiral's ships keep to their true places. One off the view has a mark
  // at its edge, and one under the followed ship's marker keeps her company.
  // A ship on a run is one of them: far off on her way, she is marked there too.
  const listed = follow?.admiral && resolved && !follow.centerHost;
  const fromView = <T extends Point>(p: T) => ({ ...p, x: p.x - viewport.x, y: p.y - viewport.y });
  const absent = [...fleet.filter((p) => p.off), ...runs.filter((p) => p.off && p.ink > 0.05)];
  const edges = listed
    ? edgeMarks(
        absent.map(fromView),
        clear,
        follow.controls ?? [],
        11,
      ).map((mark) => ({ ...mark, x: mark.x + viewport.x, y: mark.y + viewport.y }))
    : [];
  // The worlds off the view take the places the ships have left. One gone down
  // behind the world in the middle is on the view, and no arrow leads to it.
  const outside = planets
    .filter((p) => p.body.id !== id && !p.visible && p.ink > 0.05 && !setBehind(p.offset, p))
    .map(({ body, x, y, km, rate, ink }) => ({ id: body.id, name: body.name, x, y, km, rate, ink }));
  if (sun && !sun.visible && !setBehind(toSun, sunAt)) outside.push({ ...sun, id: 'sun', name: 'Sun' });
  const beyond =
    admiral && !blocks && !follow?.centerHost
      ? worldMarks(
          outside,
          viewport,
          clear,
          [...(follow.controls ?? []), ...edges.map((mark) => ({ ...fromView(mark), w: 26, h: 26 }))],
          [...planets.filter((p) => p.visible && p.body.id !== id), ...(sun?.visible ? [sun] : [])],
        )
      : [];
  const company = listed
    ? fleet.filter((p) => !p.off && p.shown <= SHOWN && Math.hypot(p.x - ship.x, p.y - ship.y) < size)
    : [];
  // The ring's own plane on the chart, a ring radius along each of its axes.
  const [along, across] = [project(ring.slots[0]), project(ring.slots[2])];
  const plane = along.x * across.y - across.x * along.y;
  // The orbit through a chart point, in ring radii: where the fleet's plane
  // draws there. Undefined with the plane edge-on, when a point names none.
  function orbitAt(p: Point) {
    // In perspective a pixel is not the same distance from one place to the next.
    if (look?.mix) return;
    if (Math.abs(plane) < 0.06 * ringPixels ** 2) return;
    return Math.hypot(p.x * across.y - across.x * p.y, along.x * p.y - p.x * along.y) / Math.abs(plane);
  }
  // The same point as a place: km from the centre of the world, in that plane.
  function planeAt(p: Point) {
    if (look?.mix) return;
    if (Math.abs(plane) < 0.06 * ringPixels ** 2) return;
    const a = (p.x * across.y - across.x * p.y) / plane;
    const b = (along.x * p.y - p.x * along.y) / plane;
    return ring.slots[0].map((v, i) => a * v + b * ring.slots[2][i]) as Vec3;
  }
  // And in the level plane through the ship, where the rings about her lie.
  function levelAt(p: Point) {
    const tilt = Math.cos(polar);
    if (look?.mix || Math.abs(tilt) < 0.06) return;
    const [right, near] = [((p.x - fix.x) * reach) / radius, ((p.y - fix.y) * reach) / (radius * tilt)];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return [offset[0] + right * cos + near * sin, offset[1] + right * sin - near * cos, offset[2]] as Vec3;
  }
  return {
    id,
    grid,
    look,
    axis: follow && !grid && !follow.centerHost ? axis : ship,
    view,
    ring,
    offset,
    orbitAt,
    planeAt,
    levelAt,
    overview,
    resolved,
    resolve,
    clear,
    angle,
    polar,
    wide,
    companion,
    facilities,
    piers,
    timeLapse: !!follow?.centerHost,
    surface,
    fleet,
    runs,
    ownRun: own && { id: own.seen.id, color: own.ship.color },
    edges,
    beyond,
    company,
    outer,
    project,
    planets,
    sun,
    moons,
    globes,
    light,
    radius,
    reach,
    /** Pixels to a kilometre at the world in the middle. */
    perKm: (radius / reach) * (lens?.scale([0, 0, 0]) ?? 1),
    closeup,
    fix,
    edge,
    ship,
    behind: follow ? hidden(offset, fix, size) : 0,
    size,
    stops,
  };
}

type LocalFrame = ReturnType<typeof localFrame>;

// Local satellite elements can use a parent equator or their own reference
// plane. Cache the slowly changing guide, but always use the live ephemeris
// for the moon itself.
const paths = new Map<string, { day: number; points: Vec3[] }>();
function satellitePath(moon: LocalFrame['moons'][number], jd: number) {
  const prior = paths.get(moon.body.id);
  if (prior?.day === Math.floor(jd)) return prior.points;
  const points = orbit(moon.body, jd);
  if (moon.basis) for (const p of points) fromBasis(moon.basis, p);
  paths.set(moon.body.id, { day: Math.floor(jd), points });
  return points;
}

const localAngles = labelSlots<number>();

// Whether a name's plate runs into something. A globe is round: the open
// space beside it, in the corners of its square, is free for a name.
function touches(o: Point & { w: number; h: number; disc?: boolean }, x: number, y: number, w: number, h: number) {
  const [dx, dy] = [Math.abs(x - o.x), Math.abs(y - o.y)];
  if (!o.disc) return dx < (w + o.w) / 2 + 1 && dy < (h + o.h) / 2 + 1;
  return Math.hypot(Math.max(0, dx - w / 2), Math.max(0, dy - h / 2)) < o.w / 2 + 1;
}

/** The number of ships docked at each station: dark ink on a lit disc, so it reads at any zoom. */
function markDocked(ctx: CanvasRenderingContext2D, berths: readonly (Point & { count: number })[]) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { x, y, count } of berths) {
    ctx.beginPath();
    ctx.arc(x, y, 7.5, 0, TAU);
    ctx.fillStyle = '#0d0f13';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 6.4, 0, TAU);
    ctx.fillStyle = '#ffd27a';
    ctx.fill();
    ctx.fillStyle = '#0e0f13';
    ctx.fillText(String(count), x, y + 0.5);
  }
  ctx.restore();
}

export function drawLocal(
  ctx: CanvasRenderingContext2D,
  frame: LocalFrame,
  s: DeckStatus,
  layers: TransferLayers &
    ScopeInk & {
      orbitTrack?: import('./orbit-track').OrbitTrack;
      // Where each capital of a live engagement coasts around this world.
      // The Admiral's battle has its own tracks. Heat, signals and a drafted
      // order stand back for them.
      engaged?: boolean;
      units?: DistanceUnit;
      // The worlds' working traffic, for the charts that show it.
      harbour?: Harbour;
      // Whose the stations are and the cargo runs between them, for the Manage board.
      economy?: EconomyInk;
      // How many other ships lie docked at a station.
      docked?: (station: string) => number;
      // The loose rock a game draws round a world, and what is held there.
      field?: (world: string) => import('../lib/flight/chart-field').FieldPicture | undefined;
      // The way ahead of her and what she is flown at, while the helm is in hand.
      helm?: HelmInk;
      // The names on their way to their places, from one picture to the next.
      glide?: LabelGlide<Plate>;
    },
  overlays: Omit<MapHit, 'id'>[],
) {
  const { id, ring, radius, reach, resolve, planets, project, ship, size, stops } = frame;
  const { follow } = frame.view;
  const fixed = layers.units && layers.units !== 'auto';
  const rangeLabel = (km: number) => fixed ? admiralRange(km, layers.units) : formatDistance(km / AU_KM);
  const admiral = !!follow?.admiral;
  const fleet = layers.tactical || layers.independent ? frame.fleet : [];
  // The ships of the fleet on a run, where a marker is drawn for one.
  const runs = frame.runs.filter((p) => p.size * p.ink >= 1);
  const opacity = ctx.globalAlpha;
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const viewport = frame.view.centre;
  // A close-up leaves most of the ring off the chart. Ink only what is on it,
  // or the frame's edge would collect every absent name.
  const onChart = (p: Point, gap: number) =>
    Math.abs(p.x - viewport.x) < width / 2 + gap && Math.abs(p.y - viewport.y) < height / 2 + gap;
  const small = radius < 195;
  // Where the rim points at a world that is off the chart.
  const onRim = (p: Point) => {
    const bearing = Math.atan2(p.y - viewport.y, p.x - viewport.x);
    return { x: viewport.x + Math.cos(bearing) * radius, y: viewport.y + Math.sin(bearing) * radius, bearing };
  };
  const hits: MapHit[] = [];
  const mint = '#70ffcb',
    silver = '#dad6cf',
    amber = '#ffc078',
    hostileInk = '#ff8287';
  const labels: (Point & { w: number; h: number; disc?: boolean; tagged?: number })[] = [
    ...overlays,
    { ...ship, w: admiral ? size * 1.36 : size, h: admiral ? size * 1.36 : size },
    ...(admiral && frame.resolved
      ? [
          ...frame.edges.map((p) => ({ x: p.x, y: p.y, w: 26, h: 26 })),
          ...fleet
            .filter((p) => p.shown > SHOWN)
            .map((p) => ({ x: p.x, y: p.y, w: p.size * 1.16 + 6, h: p.size * 1.16 + 6 })),
          ...(frame.piers?.map(p => ({ x: p.x, y: p.y, w: p.span, h: p.span }))
            ?? frame.facilities.map((site) => ({ ...project(site.offset), w: 17, h: 14 }))),
          ...stops.map((p) => ({ ...p, w: 19, h: 19 })),
        ]
      : []),
    ...runs.map((p) => ({ x: p.x, y: p.y, w: p.size * 1.16 + 6, h: p.size * 1.16 + 6 })),
    ...planets.filter((p) => p.visible).map((p) => ({ ...p, w: p.size * 2, h: p.size * 2, disc: p.size > 24 })),
    ...(frame.sun?.visible ? [{ ...frame.sun, w: 18, h: 18 }] : []),
    ...frame.globes.filter((p) => p.visible).map((p) => ({ ...p, w: p.size * 2, h: p.size * 2, disc: p.size > 24 })),
    ...frame.beyond.map(({ x, y }) => ({ x, y, w: 26, h: 26 })),
  ];
  const arc = (p: Point, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const mask = globeMask(frame);
  // A line crosses the near side of the world in full, and is a trace of
  // itself where the world is in front of it.
  const path = (points: Vec3[], color: string, weight = 1, dash: number[] = []) => {
    const runs = splitLine(points.map(mask.place), mask.disc);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    if (traceRuns(ctx, runs, false)) ctx.stroke();
    if (runs.some((run) => run.hidden) && traceRuns(ctx, runs, true)) {
      const ink = ctx.globalAlpha;
      ctx.globalAlpha = ink * GHOST_LINE;
      ctx.stroke();
      ctx.globalAlpha = ink;
    }
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  };
  ctx.font = frame.overview
    ? nameFont(small)
    : (small ? '10' : '12') + 'px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const place = localAngles(ctx);
  // A tag rides in the name's own plate, so it can never cover a neighbour.
  // The followed ship and its port, surface sites and holdings can label the disc.
  function label(
    p: Point,
    text: string,
    color: string,
    gap: number,
    key = text,
    tag?: { text: string; color: string },
    over = false,
    standing?: Standing,
  ) {
    const extra = tagRoom(ctx, tag);
    const w = ctx.measureText(text).width + 10 + extra + (standing ? SIGN_WIDTH : 0),
      h = frame.overview ? 20 : small ? 15 : 19;
    // A name keeps to the clear part of the chart, where it can be read.
    const within = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
    const { clear } = frame;
    const outward = Math.hypot(p.x, p.y) < 1 ? -Math.PI / 2 : Math.atan2(p.y, p.x);
    const angles = [outward, -Math.PI / 2, Math.PI / 2, 0, Math.PI, 0.75 * Math.PI, -0.25 * Math.PI];
    if (admiral) angles.push(0.25 * Math.PI, -0.75 * Math.PI);
    place(key, angles, (a) => {
      const away = { x: Math.cos(a) * (gap + w / 2), y: Math.sin(a) * (gap + h / 2) };
      const x = viewport.x + within(p.x - viewport.x + away.x, clear.left + w / 2 + 2, clear.right - w / 2 - 2);
      const y = viewport.y + within(p.y - viewport.y + away.y, clear.top + h / 2 + 2, clear.bottom - h / 2 - 2);
      // Clamping an edge label can push it back over the body it identifies.
      if (Math.abs(x - p.x) < w / 2 + gap * 0.65 && Math.abs(y - p.y) < h / 2 + gap * 0.65) return false;
      if (labels.some((o) => !(over && o.disc) && touches(o, x, y, w, h))) return false;
      labels.push({ x, y, w, h, tagged: extra });
      const plate = { w, h, text, color, font: ctx.font, standing, tag };
      // One name has one way to go, whether or not there is room for all of it.
      const at = layers.glide?.place(key.replace(/\/(short|with)$/, ''), p, { x, y }, plate) ?? { x, y, ink: 1 };
      const ink = ctx.globalAlpha;
      ctx.globalAlpha = ink * at.ink;
      drawPlate(ctx, at.x, at.y, plate);
      ctx.globalAlpha = ink;
      return true;
    });
  }
  // A world past the range says how far it is and which way that is going, or
  // as much of it as there is room for. True when it found room for its name.
  function nameOutlying(
    p: Point & { km: number; rate: number; away: boolean; size: number },
    name: string,
    color: string,
    range: boolean,
    gap = p.size + 6,
  ) {
    const before = labels.length;
    const says: ({ text: string; color: string } | undefined)[] = [undefined];
    if (p.away || range) {
      const distance = rangeLabel(p.km).toUpperCase();
      const speed = Math.abs(p.rate).toFixed(1);
      const closing = p.rate < 0;
      says.unshift({ text: distance, color: '#d6d5d0' });
      if (p.away && speed !== '0.0')
        says.unshift({
          text: distance + ' · ' + (closing ? 'CLOSING ' : 'OPENING ') + speed + ' KM/S',
          color: closing ? '#8ff0cf' : '#d6d5d0',
        });
    }
    for (const tag of small ? says.slice(-1) : says) {
      label(p, name, color, gap, name, tag);
      if (labels.length > before) return true;
    }
    return false;
  }
  const captions: (() => void)[] = [];
  // A round distance about the host. It takes shape as it clears the marker
  // in the middle and goes on past the chart's own ring, fainter out there.
  function guideRing(km: number, d: number) {
    const corner = Math.hypot(width, height) / 2 + Math.hypot(viewport.x, viewport.y);
    const inner = ramp(d, radius * 0.14, radius * 0.24);
    if (!inner || d > corner) return;
    // Keep clear of the chart's ring, where two lines would read as one.
    const beside = ramp(Math.abs(d - radius), 4, 26);
    ctx.save();
    ctx.globalAlpha *= inner * beside * (d > radius ? 0.75 : 1);
    ctx.setLineDash([2, 5]);
    roundGlobe(ctx, mask.disc, () => arc({ x: 0, y: 0 }, d, '#9599a04d'));
    ctx.setLineDash([]);
    ctx.restore();
    if (small) return;
    // The worlds are named first. The figure takes a place they leave free.
    captions.push(() => {
      const text = rangeLabel(km);
      const w = ctx.measureText(text).width + 8;
      const h = 15;
      const turns = d > radius ? [0.06, -0.06, 0.94, 1.06, 0.14, -0.14, 0.86, 1.14] : [0.5, 0.25, 0.75, 1.5];
      ctx.save();
      ctx.globalAlpha *= inner * beside;
      place('range/' + km, turns, (turn) => {
        const x = Math.cos(turn * Math.PI) * d,
          y = Math.sin(turn * Math.PI) * d;
        const [sx, sy] = [x - viewport.x, y - viewport.y];
        const { clear } = frame;
        if (sx - w / 2 < clear.left + 4 || sx + w / 2 > clear.right - 4) return false;
        if (sy - h / 2 < clear.top + 4 || sy + h / 2 > clear.bottom - 4) return false;
        if (labels.some((o) => Math.abs(x - o.x) < (w + o.w) / 2 + 4 && Math.abs(y - o.y) < (h + o.h) / 2 + 4))
          return false;
        labels.push({ x, y, w, h });
        ctx.fillStyle = '#0d0f13d8';
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = '#acafb4';
        ctx.fillText(text, x, y);
        return true;
      });
      ctx.restore();
    });
  }
  // The ship in hand at the command column is one of the fleet it commands.
  // A sister of her class at another world is not her.
  const hand = id === fleetHost ? sensorFocus() : undefined;
  // Heat and signals belong to the tactical ink: reaches under the fleet's
  // markers, tags over them. The command column switches them on.
  const sensors = (() => {
    const shown = sensorLayers();
    if (s.watch || layers.engaged || !fleet.length || (!shown.heat && !shown.signals)) return;
    const marks = new Map(fleet.map((p) => [p.ship.hull as string, { x: p.x, y: p.y, size: p.size }]));
    return { shown, marks, focus: hand, picture: sensorPicture(s, ring) };
  })();
  function markSensors() {
    if (!sensors) return;
    ctx.save();
    ctx.globalAlpha = opacity * resolve * Math.max(layers.navigation, layers.tactical);
    const basis: [Vec3, Vec3] = [ring.slots[0], ring.slots[2]];
    roundGlobe(ctx, mask.disc, () =>
      drawSensors(ctx, sensors.picture, sensors.shown, project, basis, sensors.marks, sensors.focus),
    );
    ctx.restore();
  }
  const roster = new Map(rosterFor(id).map((vessel) => [vessel.id as string, vessel]));
  const sighted = new Map(sensors?.picture.all.map((hull) => [hull.id, hull]));
  // For a captain the plate of a name starts with how that ship stands to her, as on the Fleet plot.
  const signOf = (hull: Capital): Standing | undefined =>
    s.watch && standingOf(authorityFor(hull), s.watch.tracks.get(fleetKey(hull)));
  // The ships off the view, each where the way to her crosses its edge.
  function markEdges(ink: number) {
    // At battle scale leave the rim to actual threats, not passing traffic.
    if (layers.engaged) return;
    ctx.save();
    ctx.globalAlpha = ink;
    for (const mark of frame.edges) {
      const picked = mark.members.find((p) => fleetKey(p.ship) === follow?.picked);
      const lead = picked ?? mark.members[0];
      const color = '#' + lead.ship.color.toString(16);
      edgeArrow(ctx, mark, color);
      if (picked) pickedMark(ctx, mark, 14);
      for (const p of mark.members) hits.push({ id: fleetKey(p.ship), x: mark.x, y: mark.y, w: 30, h: 30 });
      const before = labels.length;
      const more = mark.members.length - 1;
      const name = lead.ship.name + (more ? ' +' + more : '');
      const away = fixed ? rangeLabel(lead.km) : (Math.round(lead.km / 10) * 10).toLocaleString('en-US') + ' km';
      const key = 'edge/' + unitOf(mark.members[0].ship);
      const report = s.watch?.tracks.get(fleetKey(lead.ship));
      label(mark, name, color, 15, key, report ? reportTag(report) : { text: away, color: '#d6d5d0' }, true, signOf(lead.ship));
      if (labels.length === before) label(mark, name, color, 15, key + '/short', undefined, true, signOf(lead.ship));
      if (labels.length > before)
        for (const p of mark.members) hits.push({ id: fleetKey(p.ship), ...labels.at(-1)! });
    }
    ctx.restore();
  }
  // The name of the ship the chart is about. A ship too close to be drawn
  // apart from her is named on the same plate, and is picked there.
  function nameFollowed(text: string, key: string, gap: number, steps: number[], id?: string) {
    const [first, ...rest] = frame.company.toSorted((a, b) => a.km - b.km);
    const count = rest.length ? ' +' + rest.length : '';
    const tag = first && {
      text: 'WITH ' + first.ship.name.toUpperCase() + count,
      color: '#' + first.ship.color.toString(16),
    };
    const before = labels.length;
    for (const step of steps)
      for (const said of tag ? [tag, undefined] : [undefined])
        if (labels.length === before) label(ship, text, silver, gap + step, key + (said ? '/with' : ''), said, !!follow);
    if (labels.length === before) return;
    const { x, y, w, h, tagged = 0 } = labels.at(-1)!;
    if (id) hits.push({ id, x: x - tagged / 2, y, w: w - tagged, h });
    if (tagged)
      for (const p of [first, ...rest]) hits.push({ id: fleetKey(p.ship), x: x + (w - tagged) / 2, y, w: tagged, h });
  }
  function markFleet() {
    // Shared names stay legible while either layer fades. The short
    // chevrons follow each ship's projected orbital tangent.
    ctx.save();
    const names = opacity * resolve * Math.max(layers.navigation, layers.tactical);
    const shown = fleet.filter((p) => p.shown > SHOWN);
    // Where two ships cross, the nearer one is drawn over the other.
    if (admiral) shown.sort((a, b) => b.depth - a.depth);
    // A hull behind the world keeps her marks and her name, drawn thin.
    const thin = (p: (typeof fleet)[number]) => 1 - (1 - GHOST_INK) * p.behind;
    for (const p of shown) {
      ctx.globalAlpha = names * thin(p);
      const key = fleetKey(p.ship);
      const color = '#' + p.ship.color.toString(16);
      const vessel = roster.get(p.ship.hull);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.53, 0, TAU);
      ctx.fill();
      ctx.restore();
      // Whose she is, before her name is read: a whole ring under your flag,
      // a broken one for anyone else and the corners of a diamond on a raider.
      const source = s.watch?.tracks.get(key)?.source;
      ctx.setLineDash(source ? ringDash(source) : vessel && commandable(vessel) ? [] : frame.overview ? [2, 4] : [3, 5]);
      arc(p, p.size * 0.58, source ? sourceInk[source] : color + 'bc');
      ctx.setLineDash([]);
      if (frame.overview && vessel?.authority === 'hostile') {
        ctx.strokeStyle = hostileInk;
        ctx.beginPath();
        ctx.moveTo(p.x - 3, p.y - p.size * 0.58);
        ctx.lineTo(p.x, p.y - p.size * 0.58 - 2);
        ctx.lineTo(p.x + 3, p.y - p.size * 0.58);
        ctx.stroke();
      } else if (vessel?.authority === 'hostile') {
        hostileCorners(ctx, p, p.size * 0.58 + 5);
      }
      if (!frame.overview && layers.independent && layers.tactical) {
        ctx.save();
        ctx.globalAlpha = opacity * resolve * layers.tactical * thin(p);
        ctx.translate(p.x, p.y);
        ctx.rotate(-p.bearing);
        const tip = p.size * 0.58 + 5;
        ctx.strokeStyle = mint;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tip - 5, -4);
        ctx.lineTo(tip, 0);
        ctx.lineTo(tip - 5, 4);
        ctx.stroke();
        ctx.restore();
      }
      hits.push({ id: key, x: p.x, y: p.y, w: p.size, h: p.size });
      if (!admiral) labels.push({ x: p.x, y: p.y, w: p.size, h: p.size });
      if (key === follow?.picked) pickedMark(ctx, p, p.size * 0.58 + 5);
    }
    markEdges(names);
    // Names go on once every marker holds its place, so none lands on a
    // neighbour: the ship in hand first, then your own, then the other side.
    const rank = (ship: Capital) => {
      const vessel = roster.get(ship.hull);
      if (follow?.picked === fleetKey(ship)) return -1;
      return ship.hull === hand ? 0 : vessel && commandable(vessel) ? 1 : vessel?.authority === 'hostile' ? 2 : 3;
    };
    let named = 0;
    const capacity = frame.overview ? Math.max(5, Math.min(20, Math.floor((width * height) / 35000))) : Infinity;
    for (const p of shown.toSorted((a, b) => rank(a.ship) - rank(b.ship) || a.km - b.km)) {
      ctx.globalAlpha = names * thin(p);
      const hull = sighted.get(p.ship.hull);
      const report = s.watch?.tracks.get(fleetKey(p.ship));
      const tag = report ? reportTag(report) : hull && sensorTag(sensors!.picture, hull);
      const before = labels.length;
      // Up close the gaps are worth reading. Whole tens keep a running clock calm.
      // What the helm is flown at says so on the same plate.
      const aimed = layers.helm?.target?.to === fleetKey(p.ship) ? layers.helm.target.note : '';
      const range = aimed ? ' · ' + aimed : !frame.timeLapse && frame.closeup > 1.5
        ? ' · ' + (fixed ? rangeLabel(p.km) : (Math.round(p.km / 10) * 10).toLocaleString('en-US') + ' km') : '';
      const color = '#' + p.ship.color.toString(16);
      const gap = p.size * 0.61 + (admiral ? 6 : 0);
      const sign = signOf(p.ship);
      if (named < capacity || tag) label(p, p.ship.name + range, color, gap, p.ship.name, tag, false, sign);
      // Her name alone may fit where it and the tag do not.
      if (admiral && tag && labels.length === before) label(p, p.ship.name, color, gap, p.ship.name + '/short', undefined, false, sign);
      if (labels.length > before) {
        named++;
        hits.push({ id: fleetKey(p.ship), ...labels.at(-1)! });
      } else if (tag) {
        // No room for her name: a pip on her marker still says how she is held.
        const inward = Math.hypot(p.x, p.y) < 1 ? Math.PI / 2 : Math.atan2(-p.y, -p.x);
        const at = { x: p.x + Math.cos(inward) * p.size * 0.58, y: p.y + Math.sin(inward) * p.size * 0.58 };
        ctx.beginPath();
        ctx.arc(at.x, at.y, 5, 0, TAU);
        ctx.fillStyle = '#0d0f13';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(at.x, at.y, 3, 0, TAU);
        ctx.fillStyle = tag.color;
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // A ship of the fleet on a run is drawn from her model, under the chart.
  // The ink is cleared from her marker and rings it, as it does a hull of the
  // ring's: broken, for a ship that takes her orders from her own run.
  function markRuns() {
    ctx.save();
    for (const p of runs) {
      ctx.globalAlpha =
        opacity * p.ink * Math.max(layers.navigation, layers.tactical) * (1 - (1 - GHOST_INK) * p.behind);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.53, 0, TAU);
      ctx.fill();
      ctx.restore();
      const source = s.watch?.tracks.get(fleetKey(p.ship))?.source;
      ctx.setLineDash(source ? ringDash(source) : [3, 5]);
      arc(p, p.size * 0.58, source ? sourceInk[source] : '#' + p.ship.color.toString(16) + 'bc');
      ctx.setLineDash([]);
      // She is picked as a hull of the ring is: by her marker.
      if (!admiral || p.shown <= SHOWN || p.ink < 0.5) continue;
      hits.push({ id: fleetKey(p.ship), x: p.x, y: p.y, w: p.size, h: p.size });
      if (fleetKey(p.ship) === follow?.picked) pickedMark(ctx, p, p.size * 0.58 + 5);
    }
    ctx.restore();
  }
  // The order being composed at a Helm, before it is given: the transfer in
  // full, a numbered mark at each burn and the orbit she would hold. It goes
  // over the fleet's markers, so a crowded ring cannot hide the plan.
  function markDraft() {
    const draft = layers.engaged ? undefined : draftCourse(s, ring);
    // The order book is kept by class and a sister has no page in it.
    const hull = draft && fleetFor(id).find((ship) => !ship.unit && ship.hull === draft.hull);
    if (!draft || !hull) return;
    const pale = '#faf9f8';
    ctx.save();
    ctx.globalAlpha = opacity * resolve * Math.max(layers.navigation, layers.tactical);
    path(circularTrack(draft.orbit[0], draft.orbit[1], 1), pale + 'b0', 1.3, [2, 5]);
    ctx.shadowColor = '#' + hull.color.toString(16).padStart(6, '0');
    ctx.shadowBlur = 9;
    path(draft.path, pale, 2.3, [9, 5]);
    ctx.shadowBlur = 0;
    ctx.font = '600 10px ui-monospace,monospace';
    // A draft made after the first burn has only the second left to mark.
    const first = 3 - draft.burns.length;
    draft.burns.forEach((burn, i) => {
      const p = project(burn);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, TAU);
      ctx.fillStyle = '#101217';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = pale;
      ctx.stroke();
      ctx.fillStyle = pale;
      ctx.fillText(String(first + i), p.x, p.y + 0.5);
    });
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = opacity * layers.navigation;
  const centre = { x: 0, y: 0 };
  const r = (radius * ring.radius) / reach;
  const { resolved } = frame;
  if (!layers.navigation) {
    if (resolved) {
      markSensors();
      markFleet();
      markDraft();
    }
    markRuns();
    ctx.restore();
    return hits;
  }
  // The rim and the distances about the world measure a flat chart. One in
  // perspective has no single scale for them to give.
  const flatness = frame.look ? 1 - frame.look.mix : 1;
  // A subtle instrument rim provides scale without flattening tilted orbits.
  if (!frame.grid && !frame.timeLapse && flatness > 0) {
    ctx.save();
    ctx.globalAlpha *= flatness;
    const rim = { x: viewport.x + (follow?.pan?.x ?? 0), y: viewport.y + (follow?.pan?.y ?? 0) };
    arc(rim, radius, '#c2bfb736');
    for (let i = 0; i < 120; i++) {
      const a = (TAU * i) / 120;
      const tick = i % 10 === 0 ? 8 : i % 5 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(rim.x + Math.cos(a) * radius, rim.y + Math.sin(a) * radius);
      ctx.lineTo(rim.x + Math.cos(a) * (radius + tick), rim.y + Math.sin(a) * (radius + tick));
      ctx.strokeStyle = i % 10 === 0 ? '#d0cdc694' : '#a4a8af4a';
      ctx.stroke();
    }
    ctx.restore();
  }
  const neighbour = planets.find((p) => p.body.id === frame.companion);
  if (neighbour && (reach > 110000 || flatness < 1)) {
    const moon = s.bodies.find((site) => site.body.id === 'moon')!.body;
    const lunar = orbit(moon, s.jd);
    ctx.save();
    if (admiral) ctx.globalAlpha *= Math.max(1 - flatness, ramp(reach, 110000, 190000));
    path(id === 'earth' ? lunar : lunar.map(([x, y, z]) => [-x, -y, -z]), '#a5a9b087', 1.2, [4, 5]);
    ctx.restore();
  }
  // What the chart is turned towards. Her own ship can lie right on top of it,
  // so its name stands off as far as it takes to clear her mark.
  const aimed = frame.look?.to === 'sun'
    ? frame.sun && { ...frame.sun, name: 'Sun' }
    : [
        ...frame.globes.filter((p) => p.body.id === frame.look?.to),
        ...planets.filter((p) => p.body.id !== id && (p.body.id === frame.look?.to || p.body.id === frame.look?.toWorld)),
      ].map((p) => ({ ...p, name: p.body.name }))[0];
  let aimedName: MapHit | undefined;
  if (aimed?.visible)
    for (const gap of [aimed.size + 6, size * 0.68 + 8, size * 0.68 + 24])
      if (!aimedName && nameOutlying(aimed, aimed.name, aimed.name === 'Sun' ? '#ffd38d' : '#f7f6f5', false, gap))
        aimedName = { id: 'host/' + ('body' in aimed ? aimed.body.id : 'sun'), ...labels.at(-1)! };
  if (aimedName) hits.push(aimedName);
  for (const moon of frame.moons) {
    if (frame.grid ? norm(subtract(moon.relative, frame.grid.origin)) > reach : moon.body.orbit!.a * AU_KM > reach * 2)
      continue;
    path(satellitePath(moon, s.jd), '#a5a8ae73', 1, [3, 5]);
    if (frame.globes.some((globe) => globe.body.id === moon.body.id)) continue;
    const p = project(moon.relative);
    if (Math.abs(p.x - viewport.x) > width / 2 - 5 || Math.abs(p.y - viewport.y) > height / 2 - 5) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, small ? 3 : 4, 0, TAU);
    ctx.fillStyle = moon.body.color;
    ctx.fill();
    arc(p, small ? 5 : 7, '#d4d1c970');
    if (frame.grid) hits.push({ id: 'grid/' + moon.body.id, ...p, w: 18, h: 18 });
    label(p, moon.body.name, '#e9e7e3', 9);
  }
  const { past, future } = layers.tracks ? bodyTrack(s, id) : { past: [], future: [] };
  const c = s.course;
  const route = layers.tracks && c && s.state.elapsed < c.arrival ? hostPath(c, id) : null;
  const inView = (p: Point) =>
    Math.abs(p.x - viewport.x) < width / 2 - 9 && Math.abs(p.y - viewport.y) < height / 2 - 9;
  const sunDisc = (p: Point, r: number) => {
    ctx.save();
    ctx.shadowColor = '#ffad53';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#ffdc8c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  if (frame.wide) {
    for (const km of flatness < 1 ? [] : admiral ? [...transferDistances, ...outerDistances] : transferDistances) {
      const guide = project([Math.cos(frame.angle) * km, Math.sin(frame.angle) * km, 0]);
      const d = Math.hypot(guide.x, guide.y);
      if (admiral) {
        guideRing(km, d);
        continue;
      }
      if (d < radius * 0.18 || d > radius * 0.9) continue;
      ctx.setLineDash([2, 5]);
      arc(centre, d, '#9599a04d');
      ctx.setLineDash([]);
      if (!small) label({ x: 0, y: d }, rangeLabel(km), '#acafb4', 2);
    }
    if (!admiral) {
      const sun = project(ring.position.map((v) => -v) as Vec3);
      if (norm(ring.position) <= reach && inView(sun)) {
        sunDisc(sun, 7);
        label(sun, 'Sun', '#ffd38d', 9);
      }
    }
    if (layers.tracks)
      for (const site of s.bodies) {
        if (site.body.id === id || !planets.some((p) => p.visible && p.body.id === site.body.id)) continue;
        const offset = subtract(s.state.position, ring.position);
        path(
          orbitArc(site, s).map((v) => v.map((x, i) => x + offset[i]) as Vec3),
          site.body.color + '70',
        );
      }
  }
  if (frame.sun?.visible) {
    const { sun } = frame;
    ctx.save();
    ctx.globalAlpha *= sun.ink;
    roundGlobe(ctx, mask.disc, () => sunDisc(sun, sun.size));
    ctx.restore();
  }
  let arrivalLabel: Point | undefined;
  if (route && c && c.target !== id) {
    const target = c.targetPath.map((v, i) => subtract(v, route[i]));
    path(
      target.filter((_, i) => c.samples[i].elapsed >= s.state.elapsed),
      '#ffca80ba',
      1.5,
      [2, 4],
    );
    const arrival = project(target.at(-1)!);
    if (inView(arrival) && (!frame.grid || r > 20)) {
      ctx.setLineDash([3, 3]);
      arc(arrival, 11, amber);
      ctx.setLineDash([]);
      arrivalLabel = arrival;
    }
  }
  // A passage to a ship ends on a place that goes round the world with her.
  // Show the way that place still has to come, as a target's track is shown,
  // and ring where it is now: the ship she is flying to.
  const meet = flightLegs(s).at(-1);
  if (layers.tracks && meet?.passage && meet.intercept && meet.target === id && s.state.elapsed < meet.arrival) {
    const { radial, tangent, rate } = meet.intercept;
    const back = Math.max(-TAU, rate * (s.state.elapsed - meet.arrival));
    const wake = Array.from({ length: 49 }, (_, i) => {
      const a = back * (1 - i / 48);
      return radial.map((x, j) => x * Math.cos(a) + tangent[j] * Math.sin(a)) as Vec3;
    });
    path(wake, '#ffca80ba', 1.5, [2, 4]);
    const now = project(wake[0]);
    if (inView(now)) {
      ctx.setLineDash([3, 3]);
      arc(now, 11, amber);
      ctx.setLineDash([]);
    }
  }
  const berth = id === s.local?.port.id;
  const trail = berth && layers.tracks ? berthTrail(s) : [];
  if (resolved) {
    ctx.save();
    ctx.globalAlpha *= resolve;
    path(circularTrack(ring.slots[0], ring.slots[2], 1), '#cac7bf82', 1.4);
    if (frame.outer) {
      const basis = (i: number) => ring.slots[i].map((v) => v * supportRadius) as Vec3;
      path(circularTrack(basis(0), basis(2), 1), '#a5a8ae82', 1, [4, 6]);
    }
    if (id === 'earth') path(circularTrack([ring.radius, 0, 0], [0, ring.radius, 0], 1), '#6be3cc61');
    for (const contact of fleet) {
      if (contact.live) {
        const picked = fleetKey(contact.ship) === follow?.picked;
        if (contact.orbit) path(contact.orbit.points, picked ? '#7de2bdd0' : '#7de2bd88', picked ? 1.5 : 1, picked ? [] : [3, 5]);
        continue;
      }
      const color = '#' + contact.ship.color.toString(16);
      // The whole way round for the ship picked, so her path can be followed.
      if (fleetKey(contact.ship) === follow?.picked)
        path(circularTrack(contact.offset, contact.tangent, 1), color + 'd0', 1.5);
      else if (!frame.overview) path(circularTrack(contact.offset, contact.tangent, 1), color + '45', 1, [2, 6]);
      path(
        circularTrack(contact.offset, contact.tangent, frame.overview ? -0.09 : -0.064),
        color + 'ab',
        frame.overview ? 1.6 : 1.8,
      );
    }
    // Orders still in flight: the orbit she is bound for, the transfer left
    // to fly and a dot at each burn still to make.
    for (const ship of layers.tactical || layers.independent ? fleetFor(id) : []) {
      const plan = ship.unit ? undefined : orderPlan(ship.hull, s, ring);
      if (!plan) continue;
      const color = '#' + ship.color.toString(16);
      path(circularTrack(plan.orbit[0], plan.orbit[1], 1), color + '8a', 1, [1, 4]);
      path(plan.path, color, 1.9, [7, 4]);
      ctx.fillStyle = color;
      for (const burn of plan.burns) {
        if (mask.hides(burn)) continue;
        const p = project(burn);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, TAU);
        ctx.fill();
      }
    }
    markSensors();
    ctx.restore();
  }
  const coast = layers.orbitTrack;
  // In hand she has the way ahead of her drawn under the pull of everything.
  // It takes the place of the orbit she would keep about this world alone.
  const helm = layers.helm;
  const worldAt = (world: string): Vec3 | undefined =>
    world === id
      ? [0, 0, 0]
      : world === 'sun'
        ? (ring.position.map((v) => -v) as Vec3)
        : planets.find((p) => p.body.id === world)?.offset;
  const limit = !helm && !follow?.hull && !frame.grid && !frame.timeLapse &&
    reach > HELM_HORIZON_KM / 5 && s.watch;
  const helmChart: HelmChart | undefined = (helm || limit) ? {
    project: mask.place,
    disc: mask.disc,
    origin: helm && worldAt(helm.host),
    about: id,
    world: worldAt,
    box: {
      left: viewport.x - width / 2,
      right: viewport.x + width / 2,
      top: viewport.y - height / 2,
      bottom: viewport.y + height / 2,
    },
    at: frame.offset,
    fix: { x: ship.x, y: ship.y, depth: mask.place(frame.offset).depth },
    size,
    step: reach * 0.01,
    inView,
    marked: (to) => hits.some((hit) => hit.id === to),
    named: (to) => resolved && fleet.some((p) => p.shown > SHOWN && fleetKey(p.ship) === to),
    hit: (to, p, side) => void hits.push({ id: to, x: p.x, y: p.y, w: side, h: side }),
    label(p, text, color, gap, key, tag) {
      const before = labels.length;
      label(p, text, color, gap, key, tag, true);
      return labels.length > before;
    },
  } : undefined;
  if (limit && helmChart) drawHorizon(ctx, { horizon: HELM_HORIZON_KM, watch: limit }, helmChart);
  if (helm && helmChart) drawHelmPath(ctx, helm, helmChart);
  else if (layers.tracks && coast && coast.id === id) {
    path(coast.points, '#c6a7ffcf', 1.8, [7, 4]);
    path(coast.points.slice(0, 10), '#dfccff', 2.2);
  }
  path(future, silver, 1.7, [5, 5]);
  ctx.shadowColor = '#45ffd2';
  ctx.shadowBlur = 6;
  ctx.save();
  if (c && s.state.elapsed > c.arrival)
    ctx.globalAlpha *= Math.max(0, 1 - (s.state.elapsed - c.arrival) / (0.75 * ring.period));
  path(past, mint, 2.1);
  ctx.restore();
  for (let i = 1; i < trail.length; i++) {
    const alpha = Math.round(235 * (1 - i / trail.length) + 17).toString(16);
    path([trail[i - 1], trail[i]], mint + alpha, 2.8);
  }
  ctx.shadowBlur = 0;
  // The hull is drawn under this ink. Keep her clear of it.
  const clearShip = () => {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, size * 0.48, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  clearShip();
  // Keep the small globes clear of the ink. The world in the middle has each
  // line drawn before it or behind it, and no more is wiped from it.
  for (const p of planets) {
    if (!p.visible) continue;
    if (p.body.id !== id) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha *= p.ink;
    arc(p, p.size + 2, '#c8c5bd65');
    ctx.restore();
  }
  for (const globe of frame.globes) {
    if (!globe.visible) continue;
    const { x, y, size: r } = globe;
    const lit = ctx.createRadialGradient(
      x + 0.6 * r * frame.light.x, y + 0.6 * r * frame.light.y, 0,
      x + 0.6 * r * frame.light.x, y + 0.6 * r * frame.light.y, 1.7 * r,
    );
    lit.addColorStop(0, globe.body.color);
    lit.addColorStop(0.45, globe.body.color);
    lit.addColorStop(1, '#111215');
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = lit;
    ctx.fill();
    // With the Sun beyond it, most of what shows is its night side.
    ctx.globalAlpha *= 0.7 * Math.max(0, frame.light.away);
    ctx.fillStyle = '#111215';
    ctx.fill();
    ctx.restore();
    arc(globe, r + 2, '#c8c5bd65');
    if (aimedName?.id !== 'host/' + globe.body.id) label(globe, globe.body.name, '#e9e7e3', r + 9);
  }
  const host = planets.find((p) => p.body.id === id)!;
  if (frame.grid?.reading.center.key && frame.grid.reading.center.key !== id && host.visible)
    hits.push({ id: 'grid/' + id, x: host.x, y: host.y, w: 30, h: 30 });
  if (host.size > 24 && host.visible) {
    // A close-up leaves the centre far off the chart. Name the limb that shows.
    let at: Point | undefined = { x: 0, y: 0 };
    const free = (p: Point) => !labels.some((o) => !o.disc && touches(o, p.x, p.y, 64, 20));
    if (onChart(at, -24)) {
      // The orbits seen edge-on run across the middle with all that is on them. The name goes over or under.
      const rows = [0, 1, -1, 2, -2, 3, -3].map((row) => row * 22).filter((y) => Math.abs(y) < host.size * 0.72);
      at = place<Point>('host/' + id, rows, (y) => free({ x: 0, y }) && { x: 0, y }) ?? at;
    } else {
      // The nearest place along it that is clear of the ship, the stations and the cards.
      const inset = host.size - 24;
      const facing = Math.atan2(viewport.y - host.y, viewport.x - host.x);
      at = place<Point>('limb/' + id, [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5], (step) => {
        const a = facing + (step * 44) / inset;
        const limb = { x: host.x + Math.cos(a) * inset, y: host.y + Math.sin(a) * inset };
        return onChart(limb, -24) && free(limb) && limb;
      });
    }
    // Over the middle of the disc the ship takes its place. Name it beside her.
    const room = size * 0.66 + 14;
    if (at && follow && Math.abs(ship.x - at.x) < room + 16 && Math.abs(ship.y - at.y) < room) {
      const y = ship.y + (ship.y > at.y ? -room : room);
      at = Math.hypot(at.x, y) < host.size - 10 ? { x: at.x, y } : undefined;
    }
    if (at && frame.overview) {
      const centre = at;
      if (overlays.some((b) => Math.abs(centre.x - b.x) < b.w / 2 + 24 && Math.abs(centre.y - b.y) < b.h / 2 + 9))
        at = undefined;
    }
    if (at && !frame.timeLapse) {
      labels.push({ ...at, w: ctx.measureText(ring.host.name).width + 8, h: 16 });
      ctx.fillStyle = '#f7f6f4';
      ctx.shadowColor = '#0c0e13';
      ctx.shadowBlur = 5;
      ctx.fillText(ring.host.name.toUpperCase(), at.x, at.y);
      ctx.shadowBlur = 0;
    }
  } else if (host.visible) {
    // A ship over a small world covers it. Its name goes clear of her marker.
    const off = Math.hypot(ship.x - host.x, ship.y - host.y);
    const covered = follow && off < host.size + size * 0.66;
    label(host, ring.host.name, '#e9e7e3', (covered ? Math.max(host.size, off + size * 0.66) : host.size) + 5);
  }

  // The helm's marks are named before the traffic, which gives way to them.
  if (helm && helmChart) drawHelmMarks(ctx, helm, helmChart);
  const watch = s.watch;
  const drone = watch?.drone;
  if (drone && !follow?.hull && !frame.timeLapse) {
    const center = drone.map((x, i) => frame.offset[i] + x) as Vec3;
    const p = project(center);
    const color = watch.droneLinked ? sourceInk.Drone : '#a0a2a6';
    if (watch.droneLinked) {
      const masks = watch.masks.map(m => ({ ...m, at: subtract(m.at, drone) }));
      const reach = QUIET_RANGE * reconCraft.Sensor.passive;
      const edge = horizon(masks, reach).map(({ distance, angle }) => [
        center[0] + distance * Math.cos(angle), center[1] + distance * Math.sin(angle), center[2],
      ] as Vec3);
      path(edge, color + '99', 1.2, [3, 5]);
    }
    if (inView(p)) {
      arc(p, 6, color);
      arc(p, 2, color);
      label(p, watch.droneLinked ? 'Sensor drone' : 'Drone · link lost', color, 10, 'probe');
    }
  }
  const active = frame.piers && berth ? s.local!.port :
    s.destination?.port.id === id ? s.destination.port : s.departure?.port.id === id ? s.departure.port : null;
  // Ships on their own business: under the fleet's markers, and named last.
  const traffic =
    layers.harbour &&
    chartHarbour(ctx, layers.harbour, {
      host: id,
      report: watch && ((seen, offset) => seen.hull ? watch.tracks.get(seen.id)
        : watch.read(subtract(offset, subtract(watch.origin, ring.position)), 100, seen.kind === 'pirate')),
      project,
      behind: mask.hides,
      onChart,
      reserve: frame.overview ? reserveTraffic(labels) : undefined,
      path,
      label(p, text, color, gap, key, tag) {
        const before = labels.length;
        const hull = runs.find((run) => 'traffic/' + run.seen.id === key)?.ship;
        label(p, text, color, gap, key, tag, false, hull && signOf(hull));
        return labels.length > before;
      },
      resolved,
      close: frame.closeup > 1.5,
      ringKm: ring.radius,
      hulls: new Map<string, { size: number; color: string; own?: boolean }>([
        ...runs.map((p) => [p.seen.id, { size: p.size, color: inkOf(p.ship.color) }] as const),
        // The followed ship's run is drawn, and the chart names her itself.
        ...(frame.ownRun ? [[frame.ownRun.id, { size: 0, color: inkOf(frame.ownRun.color), own: true }] as const] : []),
      ]),
    });
  traffic?.marks();
  if (frame.surface.length) {
    drawStarports(ctx, frame.surface, project, chartDepth(frame.angle, frame.polar), host.size, (p, name) => {
      if (!onChart(p, -6)) return;
      labels.push({ ...p, w: 12, h: 12 });
      label(p, name, '#ffe4ad', 9, 'pad/' + id + '/' + name, undefined, true);
    });
  }
  if (follow) clearShip();
  if (resolved) {
    ctx.save();
    ctx.globalAlpha *= resolve;
    const mine = beltSite(id);
    // A picket of workboats runs between the transfer ring and the
    // support sites. These contacts open the shift at the active claim.
    if (mine && r > 80) {
      const orbit = 1.19;
      const phase = TAU * (s.state.elapsed / ring.period) * (orbit ** -1.5 - 1);
      const point = (angle: number) =>
        ring.slots[0].map((v, i) => orbit * (v * Math.cos(angle) + ring.slots[2][i] * Math.sin(angle))) as Vec3;
      for (const [i, name] of ['Cutter', 'Hauler', 'Tug'].entries()) {
        const a = phase + (TAU * (i + 0.22)) / 3;
        const pos = point(a),
          tangent = point(a + Math.PI / 2),
          p = project(pos),
          v = project(tangent);
        const color = ['#ffb96a', '#d0cdc5', '#ffde76'][i];
        path(circularTrack(pos, tangent, -0.049), color + '94', 1.45);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(v.y, v.x));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-5, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        const key = 'mine/' + id + '/' + name;
        hits.push({ id: key, ...p, w: 17, h: 17 });
        if (r > 148) {
          const before = labels.length;
          label(p, name, color, 8);
          if (labels.length > before) hits.push({ id: key, ...labels.at(-1)! });
        }
      }
    }
    const field = layers.field?.(id);
    if (field) {
      hits.push(...drawField(ctx, field, {
        ring, elapsed: s.state.elapsed, ship: subtract(s.state.position, ring.position), project, onChart, small,
        reserve: (p, w) => labels.push({ ...p, w, h: w }),
        label(p, text, color, gap, key, tag) {
          const before = labels.length;
          label(p, text, color, gap, key, tag);
          if (labels.length === before) return false;
          hits.push({ id: key, ...labels.at(-1)! });
          return true;
        },
      }));
    }
    const ports = frame.piers ?? frame.facilities
      .map(({ port, offset }) => ({ ...project(offset), port, slot: port.slot, span: 0, alongside: false }))
      .filter((p) => onChart(p, 14));
    // The other ships at a station's berths, as a number on her shoulder.
    // Names keep clear of it. The books of the Manage board take its place.
    const docked = layers.economy ? undefined : layers.docked;
    const berths = docked && ports.flatMap((p) => {
      const count = docked(facilityKey(p.port));
      if (!count) return [];
      const own = !p.span && follow && Math.hypot(p.x - ship.x, p.y - ship.y) < size * 0.3;
      const out = p.span ? p.span * 0.36 : own ? size * 0.4 : 10;
      const badge = { x: p.x + out, y: p.y - out, w: 15, h: 15 };
      labels.push(badge);
      hits.push({ id: facilityKey(p.port), ...badge });
      return [{ ...badge, count }];
    });
    for (const p of ports) {
      if (p.span) {
        const d = Math.max(24, p.span);
        hits.push({ id: facilityKey(p.port), x: p.x, y: p.y, w: d, h: d });
        if (p.slot === active?.slot) {
          ctx.save();
          ctx.lineWidth = 1.5;
          arc(p, p.span * 0.54, mint);
          ctx.restore();
        }
        continue;
      }
      // Under the hull of the ship at her dock. She is picked there, and the
      // station by its name.
      if (follow && Math.hypot(p.x - ship.x, p.y - ship.y) < size * 0.3) continue;
      const selected = p.slot === active?.slot;
      const design = designFor(p.port);
      const yard = hasModule(p.port, 'slips') || hasModule(p.port, 'cradle');
      const color = selected
        ? mint
        : design === 'rescue'
          ? '#ff9186'
          : design === 'logistics'
            ? '#ffca80'
            : mine?.slot === p.slot
              ? '#' + mine.color.toString(16)
              : yard
                ? amber
                : design === 'research'
                  ? '#d8afff'
                  : design === 'depot'
                    ? '#75e5c2'
                    : '#dcdad5';
      // Keep the solar wings and the station's role legible at Orbit. Shrink
      // the ink in dense rings, never the pick area.
      hits.push({ id: facilityKey(p.port), x: p.x, y: p.y, w: 24, h: 24 });
      ctx.save();
      if (frame.overview && !selected) {
        ctx.translate(p.x, p.y);
        const scale = Math.min(1, Math.max(.72, r / 95));
        ctx.scale(scale, scale);
        ctx.translate(-p.x, -p.y);
        ctx.lineWidth = 1.5;
        ctx.fillStyle = '#0d0f13dd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#121318';
      ctx.strokeStyle = color;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      ctx.strokeRect(p.x - 3, p.y - 3, 6, 6);
      ctx.fillStyle = color;
      ctx.fillRect(p.x - 8, p.y - 2, 4, 4);
      ctx.fillRect(p.x + 4, p.y - 2, 4, 4);
      if (yard) {
        for (const sign of [-1, 1]) ctx.fillRect(p.x + sign * 7 - 1, p.y - 6, 2, 12);
      } else if (design === 'research') arc(p, 7, color);
      else if (design === 'rescue') {
        ctx.fillRect(p.x - 1.5, p.y - 7, 3, 14);
        ctx.fillRect(p.x - 7, p.y - 1.5, 14, 3);
      } else if (design === 'logistics') {
        for (const sign of [-1, 1]) ctx.fillRect(p.x - 6, p.y + sign * 5 - 1, 12, 2);
      }
      if (mine && mine.slot === p.slot) arc(p, 14, '#' + mine.color.toString(16));
      if (selected) arc(p, 10, mint);
      ctx.restore();
    }
    // The books, over the stations they are kept for: a cargo run is a line
    // round the world with the craft on it, a holding is a ring in its own
    // ink, and the station on the board is ringed in white.
    const economy = layers.economy;
    if (economy) {
      const basis: [Vec3, Vec3] = [ring.slots[0], ring.slots[2]];
      const berthOf = (key?: string) =>
        key
          ? frame.facilities.find(({ port }) => facilityKey(port) === key)?.offset
          : subtract(s.state.position, ring.position);
      const way = (from?: string, to?: string) => {
        const a = berthOf(from),
          b = berthOf(to);
        return a && b ? lane(a, b, basis) : undefined;
      };
      for (const haul of economy.hauls) {
        if (haul.world !== id) continue;
        const run = way(haul.from, haul.to);
        if (!run) continue;
        path(run.points, economyInks.lane + 'd9', 1.8, [3, 5]);
        const at = project(run.at(haul.at));
        if (!onChart(at, 6)) continue;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 4, 0, TAU);
        ctx.fillStyle = haul.loaded ? economyInks.lane : '#0e0f13';
        ctx.fill();
        ctx.lineWidth = 1.6;
        arc(at, 4, economyInks.lane);
      }
      const posting = economy.route && way(economy.route.from, economy.route.to);
      if (posting) path(posting.points, economyInks.pick + 'c0', 1.4, [5, 4]);
      ctx.lineWidth = 1.6;
      for (const p of ports) {
        const key = facilityKey(p.port);
        const tag = holdingTag(economy.holdings, key);
        if (tag) arc(p, tag.control ? 12 : 11, tag.color + (tag.control ? 'e6' : 'b8'));
        if (key === economy.station) arc(p, 16, economyInks.pick);
        else if (key === economy.route?.to || key === economy.route?.from) arc(p, 15, economyInks.pick + '99');
      }
      ctx.lineWidth = 1;
    }
    // Reserve room for the neighboring world's off-screen pointer, where the
    // rim will carry it, before a hull's name can take the place.
    if (neighbour && !neighbour.visible && !admiral) labels.push({ ...onRim(neighbour), w: 20, h: 20 });
    // Where the flight ends is named before the hulls round it, and before
    // its own turns, so that name is the one a crowded chart keeps. The
    // hulls are drawn over the place it took, so it is inked again on top.
    const marks = (layers.tracks ? stops.toReversed() : []).map((stop) => {
      const before = labels.length;
      label(stop, stop.name, amber, 12);
      return { stop, plate: labels.length > before ? labels.at(-1) : undefined };
    });
    if (follow) clearShip();
    if (frame.overview) {
      const id = berth && s.local?.range === 0 ? facilityKey(s.local.port) : 'aurora';
      nameFollowed(follow?.name ?? s.shipName ?? 'Aurora', 'followed', size * 0.68 + 5, [0, 12, 26], id);
    }
    markFleet();
    markDraft();
    for (const { stop, plate } of marks) {
      ctx.save();
      ctx.translate(stop.x, stop.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = amber;
      ctx.lineWidth = 2;
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
      if (!plate) continue;
      ctx.fillStyle = '#0d0f13eb';
      ctx.beginPath();
      ctx.roundRect(plate.x - plate.w / 2, plate.y - plate.h / 2, plate.w, plate.h, 4);
      ctx.fill();
      ctx.fillStyle = amber;
      ctx.fillText(stop.name, plate.x, plate.y);
    }
    for (const p of [...ports].sort((a, b) => Number(b.slot === active?.slot) - Number(a.slot === active?.slot))) {
      const name = p.port.name;
      const selected = p.slot === active?.slot;
      const key = facilityKey(p.port);
      // With the books open, a holding is named with her share of it and
      // what it pays, and so is the station on the board.
      const share = economy && holdingTag(economy.holdings, key);
      const inHand = !!economy && (key === economy.station || key === economy.route?.to || key === economy.route?.from);
      const alongside = selected && berth && s.local?.range === 0;
      if (alongside && !frame.overview && !share && !inHand) continue;
      if (selected || r > 80 || (frame.overview && p.slot === null) || share || inHand) {
        const before = labels.length;
        // The station she lies at is under her own mark, so its name stands
        // clear of that, and steps out until it finds room.
        const gaps = p.span ? [p.span / 2 + 3, p.span / 2 + 15] : alongside
          ? [0, 14, 28].map((step) => size * 0.68 + 7 + step)
          : [selected ? 13 : share || inHand ? 15 : 10];
        for (const gap of gaps)
          if (labels.length === before)
            label(
              p,
              mine && mine.slot === p.slot
                ? name + ' · ' + mine.ore
                : selected || share || inHand || p.slot === null || p.slot >= 8 || (p.span && r > 230)
                  ? name
                  : name.split(' ').at(-1)!,
              inHand ? '#ffffff' : selected ? mint : '#dcdad5',
              gap,
              economy || frame.overview ? key : undefined,
              share || undefined,
              // Her own station is named even where it crosses the world's disc.
              !!share || inHand || p.alongside,
            );
        if (labels.length > before) hits.push({ id: key, ...labels.at(-1)! });
      }
    }
    if (berths) markDocked(ctx, berths);
    ctx.restore();
  }
  markRuns();
  if (layers.tracks && !layers.vectors && !ship.outside)
    labels.push(...drawVelocity(ctx, frame, s, ship, size * 0.68, layers.reference));
  if (layers.assist) {
    const selected = planets.find((p) => p.body.id === layers.assist?.body);
    if (selected?.visible) drawAssist(ctx, frame, s, layers.assist, selected, selected.size);
  }
  const targets = planets
    .filter((p) => p.body.id !== id)
    .sort((a, b) => Number(b.body.id === s.target) - Number(a.body.id === s.target) || a.km - b.km);
  let distant = 0;
  for (const body of targets) {
    const target = body.body.id === s.target;
    const selectable = layers.assist ? !beltSite(body.body.id) : canPlotContact(s, body.body.id);
    const color = target ? amber : selectable ? silver : '#c3c1bd';
    let point: Point = body;
    if (admiral) {
      if (!body.visible) continue;
      const key = selectable ? body.body.id : 'host/' + body.body.id;
      ctx.save();
      ctx.globalAlpha *= body.ink;
      const named = aimedName?.id !== 'host/' + body.body.id && nameOutlying(body, body.body.name, color, target || body === neighbour);
      ctx.restore();
      if (body.ink < 0.5) continue;
      hits.push({ id: key, x: body.x, y: body.y, w: 30, h: 30 });
      if (named) hits.push({ id: key, ...labels.at(-1)! });
      continue;
    }
    if (!body.visible) {
      // Local moons may be too close to resolve at the interplanetary
      // scale. Only off-chart worlds belong on the bearing rim.
      if (body.km < reach && Math.hypot(body.x, body.y) < 24) continue;
      if (!target && body !== neighbour && (!frame.wide || !selectable || distant++ >= (small ? 2 : 4))) continue;
      const { bearing, ...at } = onRim(body);
      point = at;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(bearing);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.fill();
      ctx.restore();
    }
    const before = labels.length;
    const title = body.body.name;
    const gap = body.size + 6;
    if (!small && (target || body === neighbour))
      label(point, title + ' · ' + rangeLabel(body.km), color, gap, title);
    if (labels.length === before) label(point, title, color, gap);
    const key = selectable ? body.body.id : 'host/' + body.body.id;
    hits.push({ id: key, ...point, w: 30, h: 30 });
    if (labels.length > before) hits.push({ id: key, ...labels.at(-1)! });
  }
  if (frame.sun?.visible) {
    ctx.save();
    ctx.globalAlpha *= frame.sun.ink;
    const named = aimedName?.id !== 'host/sun' && nameOutlying(frame.sun, 'Sun', '#ffd38d', false);
    hits.push({ id: 'host/sun', x: frame.sun.x, y: frame.sun.y, w: 30, h: 30 });
    if (named) hits.push({ id: 'host/sun', ...labels.at(-1)! });
    ctx.restore();
  }
  // The worlds off the view, each where the way to her crosses its edge.
  for (const mark of frame.beyond) {
    const { lead, bearing, next, more } = takeTurns(mark, s.target);
    const plots = (body: string) => (layers.assist ? !beltSite(body) : canPlotContact(s, body));
    const color =
      lead.id === 'sun' ? '#ffd38d' : lead.id === s.target ? amber : plots(lead.id) ? silver : '#c3c1bd';
    ctx.save();
    ctx.globalAlpha *= lead.ink;
    edgeArrow(ctx, { ...mark, bearing }, color);
    const at = { ...lead, x: mark.x, y: mark.y, size: 9, away: true };
    const named = nameOutlying(at, lead.name + (more ? ' +' + more : ''), color, false);
    ctx.restore();
    if (lead.ink < 0.5) continue;
    for (const body of next) {
      const key = plots(body) ? body : 'host/' + body;
      hits.push({ id: key, x: mark.x, y: mark.y, w: 30, h: 30 });
      if (named) hits.push({ id: key, ...labels.at(-1)! });
    }
  }
  for (const caption of captions) caption();
  if (arrivalLabel) label(arrivalLabel, 'Arrival', amber, 14);
  traffic?.names();
  if (route && c && (!frame.grid || r > 20)) {
    const marks = transferMilestones(
      ctx,
      (v) => {
        const p = project(v);
        return inView(p) && Math.hypot(p.x, p.y) > host.size + 4 ? p : null;
      },
      s,
      (i) => subtract(c.samples[i].position, route[i]),
    );
    for (const mark of marks) if (!small || mark.text === 'Flip') label(mark, mark.text, silver, 8);
  }
  if (!ship.outside && Math.hypot(ship.x - frame.fix.x, ship.y - frame.fix.y) > 1) {
    ctx.strokeStyle = silver;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(frame.fix.x, frame.fix.y);
    ctx.stroke();
    arc(frame.fix, 2, silver);
  }
  ctx.globalAlpha *= 1 - (1 - GHOST_INK) * frame.behind;
  arc(ship, size * 0.66, silver);
  const docked = berth && s.local?.range === 0 && resolved ? s.local.port : undefined;
  const ownName = (s.shipName ?? 'Aurora').toUpperCase();
  const tag = docked
    ? ownName + ' · ' + docked.name
    : ship.outside
      ? ownName + ' · ' + rangeLabel(norm(frame.grid ? subtract(frame.offset, frame.grid.origin) : frame.look ? subtract(s.state.position, frame.look.at) : frame.offset))
      : ownName;
  if (!frame.overview) {
    const id = follow && docked ? facilityKey(docked) : undefined;
    nameFollowed(follow?.name ?? tag, follow?.name ?? 'aurora', size * 0.68 + 2, [0], id);
  }
  // Every name of this picture has its place now. One that lost it goes out where it was.
  for (const { x, y, ink, data } of layers.glide?.leaving() ?? []) {
    ctx.globalAlpha = opacity * layers.navigation * ink;
    drawPlate(ctx, x, y, data);
  }
  ctx.restore();
  // What is in reach of the helm and has no marker of the chart's own.
  if (helm && helmChart) drawHelmContacts(ctx, helm, helmChart);
  return hits;
}
