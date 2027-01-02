import { admiralRange, lightRanges, type DistanceUnit } from '../lib/astro/admiral-distance';
import { FLIGHT_RADIUS, FORMATION_RADIUS } from '../lib/flight/ranges';
import { AU_KM } from '../lib/astro/constants';
import { PLOT_LIMIT_KM, PLOT_OPEN_KM } from './plot-ruler';
import { rings } from './ship-tactical';
import {
  BELT_FIT,
  SHIP_MAX,
  SOLAR_FIT,
  SOLAR_MAX,
  SOLAR_MIN,
  chartZoom,
  distanceAt,
  orbitReach,
  stopPosition,
  type OrbitScale,
  type ZoomMode,
} from './ship-zoom';

type Zone = 'ship' | 'tactical' | 'navigation' | 'local' | 'solar';
export const ADMIRAL_FORMATION = FORMATION_RADIUS;
export const ADMIRAL_SECTOR = FLIGHT_RADIUS;
// In a battle the flight scene keeps true ranges through the theater. Only the
// selected hull is magnified before the orbital chart takes over.
export const ADMIRAL_APPROACH = 128;
export const ADMIRAL_THEATER = 512;
export const LOCAL_LIMIT_KM = 2_000_000;
// The same for the grid of a fight at close quarters. What is farther off is
// on the orbital chart.
export const BATTLE_GRID_KM = 2000;
export const nearOrbitKm = (bodyRadius: number) => bodyRadius * 1.2;
/** What a chart about a body closes in on: its globe, or the ring round a point with nothing in the middle. */
export const reachOf = (body: { radiusKm: number; haloKm?: number }) => (body.haloKm ? body.haloKm * 0.6 : body.radiusKm);
// Inside the station ring the chart keeps closing on the followed ship:
// first a stretch of the ring, then the hulls and yards beside her. Each
// stop is a share of the station fit, and is left out where a small world
// would put it inside the flight scene.
export const CHART_CLOSEUPS = [
  ['Vicinity', 1 / 9],
  ['Quadrant', 1 / 3],
] as const;
// In peace she has no use for two views of one range. The Fleet view goes on
// past the theater on a logarithmic scale, as far as the first chart.
const PLOT_STOPS = [
  ['Vicinity', 2500],
  ['Quadrant', 10_000],
  ['Outer watch', 100_000],
  ['Long watch', 5_000_000],
] as const;
// How far short of that chart it ends. The step across is hardly a change of scale.
const PLOT_SEAM = 1.08;
// The Fleet stop stands this much inside the Orbit stop.
const PLOT_INSIDE = 1.25;
/** Down to two figures, to read well on the ruler. */
function tidy(km: number) {
  const step = 10 ** (Math.floor(Math.log10(km)) - 1);
  return Math.floor(km / step + 1e-9) * step;
}
const BATTLE_TWIN = Math.log(1.15);
type Level = { name: string; zone: Zone; range: string };
type Preset = Level & { tick: number; log: number };
export type SmartView = 'Ship' | 'Fleet' | 'Orbit' | 'Local' | 'Route' | 'Leg' | 'Reach' | 'Arm' | 'Belt' | 'Far' | 'Sol' | 'Edge' | 'Cloud' | 'Stars';
export type SmartFit = {
  name: SmartView;
  position: number;
  log: number;
  range: string;
  /** The closer picture under the same name, for a second press on the stop. */
  near?: SmartFit;
};
/** Where a press on a stop goes: on it already, to the closer picture of that stop, and from there back out. */
export const pressed = (fit: SmartFit, position: number) =>
  fit.near && Math.abs(fit.position - position) < 1e-6 ? fit.near : fit;
// Where a zoom stands, on any ruler: its range, and for a close-up the distance
// of the hull lens, which is measured in lengths of the ship and not in km.
/** `chart` where the Fleet view has the same range, and the orbital chart was the one on screen. */
export type ZoomPlace = { km: number; lens?: number; chart?: boolean };
export type AdmiralScale = {
  levels: Preset[];
  position: number;
  place: ZoomPlace;
  current: Level;
  fits: SmartFit[];
  localFit: SmartFit;
};

// The physical position, not the current instrument, determines the next
// wider fit. For example, a 1 km tactical view still has Fleet ahead of it.
export function nextSmartFit(fits: SmartFit[], position: number, route: boolean) {
  if (route) return fits.find(fit => fit.name === 'Leg') ?? fits[fits.length - 1];
  return fits.find((fit) => fit.position > position + 1e-6) ?? fits[0];
}

// Align labels with the logarithmic marks, moving them just enough to
// preserve thumb space. On short screens borrow the space beside + and −.
export function fitLabels(fits: SmartFit[], height: number, maxLog: number) {
  const count = fits.length;
  const gap = Math.min(44, (height + 84) / count);
  const reach = Math.max(0, height - 16);
  const spare = Math.max(0, (gap * (count - 1) - reach) / 2);
  let previous = 8 - spare - gap;
  return fits.map((fit, i) => {
    const mark = 8 + (reach * fit.log) / maxLog;
    const last = 8 + reach + spare - (count - 1 - i) * gap;
    const center = Math.min(last, Math.max(mark, previous + gap));
    previous = center;
    return { mark, center, gap };
  });
}

/** The stops past Sol, and up to how many AU each one gives its name to the rail. */
const farStops: readonly (readonly [SmartView, number])[] = [['Edge', 3000], ['Cloud', 290_000], ['Stars', Infinity]];
const farStop = (km: number) => farStops.find(([, au]) => km <= au * AU_KM)![0];

export function smartBand(scale: AdmiralScale, route: boolean): SmartView {
  if (route) return 'Route';
  const far = farStops.find(([name]) => name === scale.current.name);
  if (far) return far[0];
  const zone = scale.current.zone;
  if (zone === 'local') return 'Local';
  if (zone === 'solar') {
    const leg = scale.fits.find(fit => fit.name === 'Leg');
    if (leg && (scale.current.name.startsWith('Leg') || Math.abs(scale.position - leg.position) < 1e-6)) return 'Leg';
  }
  return zone === 'ship' ? 'Ship' : zone === 'tactical' ? 'Fleet' : zone === 'solar' ? 'Sol' : 'Orbit';
}

export { admiralRange };

// Between the flight scene's last range and the chart's first close-up there
// is open space around the ship. It is crossed at the pace of the theater.
const SEAM_STEP = 1.32;

// Keep preset indices stable for the menu and Smart zoom. The ruler gives
// each gap enough ticks to bound the change in scale, including when a
// moving engagement or a different planet changes the available presets.
function subdivisions(start: number, end: number, closeup = false, seam = false) {
  // Past the sector the hulls are a few pixels long. Take that decade in
  // larger steps than the formation, where every notch changes the framing.
  // Closing on the ring moves every marker, so those notches stay small too.
  const ratio = seam
    ? SEAM_STEP
    : closeup
      ? 1.2
      : start < ADMIRAL_SECTOR
        ? 1.18
        : start < ADMIRAL_THEATER
          ? 1.32
          : start >= SOLAR_MIN
            ? 1.25
            : 1.5;
  const steps = Math.ceil(Math.log(end / start) / Math.log(ratio) - 1e-9);
  // Two instruments that meet at one range need no notches between them.
  return seam ? Math.max(end / start < 1.2 ? 1 : 3, steps) : Math.max(3, steps);
}

// The Fleet shortcut belongs on the same log ruler as manual zoom. Keep
// the standard 4 km formation tick available even with wider escorts.
export function formationRange(ships: readonly { post: readonly number[]; ship: { span: number } }[]) {
  let km = ADMIRAL_FORMATION;
  for (const { post, ship } of ships)
    km = Math.max(km, Math.ceil(1.35 * (Math.hypot(...post) + ship.span) / 1000));
  return Math.min(ADMIRAL_SECTOR, km);
}

export function admiralZoom(
  orbit: OrbitScale,
  hostDistance: number,
  routeKm: number,
  engagementKm = 0,
  nearKm = 1,
  courseKm = routeKm,
  waypointKm = 0,
  fleetKm = ADMIRAL_FORMATION,
  overviewKm = 0,
  units: DistanceUnit = 'auto',
  plot = false,
  /** The chart is wanted close in too: with the helm in hand its lines are what she flies by. */
  charted = false,
  /** She is at no world. Another than her own may have the chart. */
  adrift = hostDistance > orbit.stations,
  /** Where she leads no formation, the Fleet view opens on a plot of this range. */
  plotKm = 0,
  /** For a chart that goes on past the light-years: how far. Its rail says where it is out there. */
  farKm = 0,
) {
  // At interplanetary distances a plotted leg is a useful scale between
  // the station system and all of Sol. Leave moon hops on the local chart.
  const leg = Math.min(0.8 * SOLAR_MAX, courseKm * 0.75);
  const legKm = plot && courseKm > 0.09 * AU_KM && leg > orbit.system * 3 ? leg : 0;
  const solarNear = legKm ? Math.min(0.75 * AU_KM, legKm * 0.55) : SOLAR_MIN;
  // At fighter and round scale the far side of the hull lens is measured
  // in metres. The ruler and the camera use the same physical seam.
  const rangeText = (zone: Zone, span: number) =>
    zone === 'ship' ? (nearKm / (span * SHIP_MAX)).toFixed(2) + '×' : admiralRange(span, units);
  const levels: Preset[] = [];
  const spans: number[] = [];
  function add(name: string, zone: Zone, span: number) {
    const previous = levels.at(-1);
    const handoff = previous?.zone === 'tactical' && zone !== 'tactical';
    const closeup = zone === 'navigation' && span <= orbit.stations;
    const fine = !!legKm && previous?.zone === 'solar' && span <= Math.max(SOLAR_FIT, legKm);
    const steps = previous && (fine
      ? Math.ceil(Math.log(span / spans.at(-1)!) / Math.log(1.13))
      : subdivisions(spans.at(-1)!, span, closeup, handoff));
    const tick = (previous?.tick ?? 0) + (steps ?? 0);
    const log = previous ? Math.log(span / spans[0]) : 0;
    levels.push({ name, zone, range: rangeText(zone, span), tick, log });
    spans.push(span);
  }
  add('Hull', 'ship', (0.5 * nearKm) / SHIP_MAX);
  add('Ship', 'ship', nearKm / SHIP_MAX);
  // A fight wider than the flight scene has its stop on the chart.
  const wide = engagementKm > ADMIRAL_THEATER;
  const sceneKm = wide ? 0 : engagementKm;
  if (sceneKm !== ADMIRAL_FORMATION) add('Formation', 'tactical', ADMIRAL_FORMATION);
  if (sceneKm) add('Battle', 'tactical', sceneKm);
  if (sceneKm < ADMIRAL_SECTOR) add('Sector', 'tactical', ADMIRAL_SECTOR);
  const local = Math.max(orbit.stations, hostDistance);
  const charts: [string, Zone, number][] = [];
  // The plot of the Fleet view takes the place of the close-ups of the chart.
  const plotted = !engagementKm && !charted;
  if (hostDistance <= orbit.stations) {
    if (!plotted) for (const [name, share] of CHART_CLOSEUPS)
      if (orbit.stations * share >= 2 * ADMIRAL_THEATER) charts.push([name, 'navigation', orbit.stations * share]);
    charts.push(['Stations', 'navigation', orbit.stations]);
  }
  if (hostDistance <= orbit.system) charts.push(['Local system', 'navigation', orbit.system]);
  // A transfer should frame actual course geometry when it spans systems.
  // Never insert a nearly identical stop next to a system or planet fit.
  if (routeKm > Math.max(local, orbit.system) * 1.35 && routeKm < solarNear)
    charts.push(['Transfer', 'navigation', routeKm]);
  if (wide && engagementKm < solarNear) {
    // One stop for one range: the station and system fits stand in for a fight
    // of their size, and any other fit gives way to it.
    const twin = charts.findIndex(([, , span]) => Math.abs(Math.log(span / engagementKm)) < BATTLE_TWIN);
    const keeps = twin >= 0 && ['Stations', 'Local system'].includes(charts[twin][0]);
    if (!keeps) {
      if (twin >= 0) charts.splice(twin, 1);
      const after = charts.findIndex(([, , span]) => span > engagementKm);
      charts.splice(after < 0 ? charts.length : after, 0, ['Battle', 'navigation', engagementKm]);
    }
  }
  if (overviewKm > ADMIRAL_THEATER && overviewKm < solarNear) {
    // At sensor distances the two fits can coincide. Keep one stable tick.
    const twin = charts.findIndex(([, , km]) => Math.abs(Math.log(km / overviewKm)) < BATTLE_TWIN);
    if (twin >= 0) charts.splice(twin, 1);
    const after = charts.findIndex(([, , km]) => km > overviewKm);
    charts.splice(after < 0 ? charts.length : after, 0, ['Overview', 'navigation', overviewKm]);
  }
  if (legKm) charts.push(['Leg detail', 'solar', solarNear]);
  charts.push(['Inner Sol', 'solar', SOLAR_FIT], ['Belt', 'solar', BELT_FIT]);
  charts.push(['Giants', 'solar', 11 * AU_KM], ['Outer Sol', 'solar', SOLAR_MAX]);
  // A leg to an outer world can fall beyond the Belt or Giants stops.
  // Its shortcut works between ticks too, so avoid near-duplicate menu rows.
  if (legKm && !charts.some(([, , km]) => Math.abs(Math.log(km / legKm)) < 0.04)) {
    const index = charts.findIndex(([, , km]) => km > legKm);
    charts.splice(index, 0, ['Leg', 'solar', legKm]);
  }
  for (const range of lightRanges)
    if (range.km > SOLAR_MAX) charts.push([range.name, 'solar', range.km]);
  if (farKm > charts.at(-1)![2]) charts.push(['The nearest stars', 'solar', farKm]);
  // The station ring of a small asteroid is closer than the theater edge.
  // Its chart is then the next thing worth seeing, so stop the flight scene short.
  for (const [name, span] of [
    ['Approach', ADMIRAL_APPROACH],
    ['Theater', ADMIRAL_THEATER],
  ] as const)
    if (span > sceneKm && span * 1.5 <= charts[0][2]) add(name, 'tactical', span);
  // Where the scene ends that is to scale. A chart asked for by name can close in to here.
  const sceneEdge = levels.length - 1;
  if (plotted) {
    const widest = adrift ? PLOT_OPEN_KM : PLOT_LIMIT_KM;
    const room = charts[0][2] / PLOT_SEAM;
    const reach = room < widest ? tidy(room) : widest;
    for (const [name, span] of PLOT_STOPS)
      if (span > spans[sceneEdge] && span * 1.5 <= reach) add(name, 'tactical', span);
    if (reach > spans.at(-1)! * 1.1) add('Perimeter', 'tactical', reach);
  }
  const edge = levels.length - 1;
  for (const chart of charts) add(...chart);

  // The ruler, menu and cycle all use these same live ranges. In a short
  // transfer (e.g. Earth–Moon), keep Orbit inside the fitted course even
  // after the ship has left the station ring.
  // Reopening a Local transfer should frame the fleet at both ends of
  // the trip, even when Aurora has left the outer station ring.
  const orbitKm = waypointKm
    ? Math.max(orbit.stations, waypointKm)
    : hostDistance <= orbit.stations || (courseKm > 0 && courseKm <= orbit.system) ? orbit.stations : orbit.system;
  const fits: SmartFit[] = [];
  function fit(name: SmartView, km: number): SmartFit {
    const position = stopPosition(spans, km);
    const log = Math.log(Math.min(km, SOLAR_MAX) / spans[0]);
    const range = name === 'Ship' ? levels[1].range : admiralRange(km, units);
    return { name, position, log, range };
  }
  // The stops stay in their order down the rail: Orbit is always a step wider than the plot opens.
  // Out between two worlds that is as much of the system as the plot wants.
  const plotRoom = plotted ? Math.min(spans[edge], (adrift ? Math.max(orbitKm, orbit.system) : orbitKm) / PLOT_INSIDE) : 0;
  const close = fit('Fleet', sceneKm || fleetKm);
  const open = Math.min(plotKm, plotRoom);
  const opens = open > fleetKm;
  fits.push(fit('Ship', spans[1]), opens ? { ...fit('Fleet', open), near: close } : close);
  fits.push(fit('Orbit', opens ? Math.max(orbitKm, open * PLOT_INSIDE) : orbitKm));
  if (legKm) fits.push(fit('Leg', legKm));
  if (courseKm > 0) fits.push(fit('Route', Math.max(orbit.stations, courseKm)));
  fits.push(fit('Sol', SOLAR_MAX));
  // Local is an explicit alternate projection, never a stop in the existing
  // wheel, slider, course or Smart zoom sequence.
  const localFit = fit('Local', Math.min(LOCAL_LIMIT_KM, Math.max(spans[sceneEdge] * 1.01, orbitKm * 1.2)));

  function nextFit(position: number) {
    const index = levels.findIndex(
      (level, i) =>
        i > position + 0.01 &&
        !(sceneKm && level.name === 'Formation') &&
        level.name !== 'Approach' &&
        level.name !== 'Quadrant' &&
        level.name !== 'Belt',
    );
    return index < 0 ? { name: 'Flagship', index: 1 } : { name: levels[index].name, index };
  }
  function read(mode: ZoomMode, distance: number, grid = false): AdmiralScale {
    const span =
      mode === 'ship' ? (distance * nearKm) / SHIP_MAX : mode === 'navigation' ? orbitReach(orbit, distance) : distance;
    // Equipment shortcuts may still request a specific instrument range.
    const position = stopPosition(spans, mode === 'tactical' ? Math.min(span, spans[edge]) : span);
    const zone = mode === 'transfer' ? 'navigation' : mode === 'surface' || mode === 'cinematic' ? 'ship' : mode;
    const km = range(position);
    const place = km < nearKm ? { km, lens: (km * SHIP_MAX) / nearKm }
      : mode === 'navigation' && position <= edge ? { km, chart: true } : { km };
    const reading = { levels, position, place, fits, localFit };
    const match = levels[position];
    if (mode === 'navigation' && grid)
      return {
        ...reading,
        current: { name: 'Local', zone: 'local', range: admiralRange(Math.min(span, LOCAL_LIMIT_KM), units) },
      };
    const far = farKm && zone === 'solar' && span > SOLAR_MAX * 1.02 ? farStop(span) : undefined;
    if (far) return { ...reading, current: { name: far, zone, range: admiralRange(span, units) } };
    // The range panel can frame an equipment ring between two stops, or
    // show it at a distance normally occupied by a planetary chart.
    const beyond = zone === 'tactical' && span > spans[edge] + 1e-6;
    if (match?.zone === zone && !beyond) return { ...reading, current: match };
    // Between two stops the ruler keeps the name of the nearer one in the
    // same instrument, so every notch says where it is and how far out.
    const band = (fallback: string) =>
      levels.reduce<{ name: string; gap: number } | undefined>((best, level, i) => {
        const gap = Math.abs(i - position);
        return level.zone === zone && (!best || gap < best.gap) ? { name: level.name, gap } : best;
      }, undefined)?.name ?? fallback;
    const name =
      zone === 'tactical'
        ? (rings.find((r) => r.km === span)?.short ?? (beyond ? 'Tactical' : band('Tactical')))
        : mode === 'transfer'
          ? 'Transfer'
          : band(zone === 'ship' ? 'Ship' : zone === 'solar' ? 'Solar' : 'Orbit');
    return { ...reading, current: { name, zone, range: rangeText(zone, span) } };
  }
  // The orbit ruler's reading at the closest chart, for the camera's limit.
  const chartNear = chartZoom(orbit, spans[sceneEdge]);
  const range = (position: number) => distanceAt(spans, position);
  // A kept range never turns into a close-up, however large the ship now followed.
  const at = ({ km, lens }: ZoomPlace) =>
    stopPosition(spans, lens === undefined ? Math.max(nearKm, km) : (lens * nearKm) / SHIP_MAX);
  const localNear = (radius: number) => stopPosition(spans, Math.max(spans[sceneEdge] * 1.01, nearOrbitKm(radius)));
  const localFar = stopPosition(spans, LOCAL_LIMIT_KM);
  function localAt(position: number, radius: number) {
    return position <= localFar + 1e-6 && position >= localNear(radius) - 1e-6;
  }
  // Land on the boundary before handing back to the wider chart or
  // ship close-ups. Momentum from the same gesture cannot skip the limit.
  function localStep(from: number, to: number, fresh: boolean, radius: number) {
    const near = localNear(radius);
    if (to > localFar && (!fresh || from < localFar - 1e-6)) return localFar;
    if (to < near && (!fresh || from > near + 1e-6)) return near;
    return to;
  }
  // The Orbit button frames the ring of a world, and in open space that can be
  // closer than the Fleet view goes. It is the chart that was asked for then.
  const framed = (position: number) =>
    fits.some((f) => (f.name === 'Orbit' || f.name === 'Route') && Math.abs(f.position - position) < 1e-9);
  /** The instrument for a place on the ruler. `chart` asks for the orbital one wherever it can go. */
  function lens(position: number, chart = false) {
    const span = range(position);
    if (span < nearKm) return { mode: 'ship', distance: (span * SHIP_MAX) / nearKm, following: false } as const;
    if (span >= solarNear) return { mode: 'solar', distance: span, following: false } as const;
    if (position > (chart ? sceneEdge : edge) + 1e-9) return { mode: 'navigation', distance: chartZoom(orbit, span), following: false } as const;
    return { mode: 'tactical', distance: span, following: false } as const;
  }
  // One gesture can reach the last solar tick. Crossing into the orbital
  // chart takes a new notch, key press or pinch, never leftover momentum.
  function solarStep(from: number, to: number, fresh: boolean) {
    if (!legKm) return to;
    const end = stopPosition(spans, solarNear);
    if (to < end && (from > end + 1e-6 || (!fresh && from >= end - 1e-6))) return end;
    return to;
  }
  const boundaries = [orbit.stations, orbit.system, routeKm / 1.35];
  function needsUpdate(distance: number, battleKm: number, localKm = 0, companyKm = ADMIRAL_FORMATION, overview = 0, framed = plotKm) {
    return plotKm !== framed || overviewKm !== overview || fleetKm !== companyKm || waypointKm !== localKm || engagementKm !== battleKm || boundaries.some((km) => hostDistance <= km !== distance <= km);
  }
  return {
    levels,
    units,
    nearKm,
    charted,
    adrift,
    chartNear,
    solarNear,
    legKm,
    plotKm,
    farKm,
    plotRoom,
    solarStep,
    edge,
    read,
    range,
    at,
    framed,
    lens,
    needsUpdate,
    nextFit,
    localAt,
    localStep,
    localNear,
    localFar,
  };
}

// True while the orbital chart is drawn closer than its station fit.
export function chartCloseup({ levels, position, current }: AdmiralScale) {
  const ring = levels.findIndex((level) => level.name === 'Stations');
  return current.zone === 'navigation' && ring > 0 && position < ring - 1e-6;
}

/** A stop that a frame adds to the ruler, for a picture of its own. */
export interface RailStop {
  name: SmartView;
  /** From the middle of the picture to its edge. */
  km: number;
  title: string;
  press: () => void;
}
/** The ruler's place for a range. */
const logAt = (scale: AdmiralScale, km: number) => admiralTick(scale, 'log') + Math.log(km / scale.place.km);
/** Where such a stop stands among the ruler's own. */
export function stopFit(scale: AdmiralScale, { name, km }: RailStop, units: DistanceUnit): SmartFit {
  const log = logAt(scale, km);
  return { name, log, position: admiralPosition(scale.levels, log, 'log'), range: admiralRange(km, units) };
}
/** The same ruler with its mark at the range of that picture, and under the name of the stop that is nearest. */
export function scaleAt(scale: AdmiralScale, km: number, stops: readonly RailStop[], units: DistanceUnit): AdmiralScale {
  const gap = (stop: RailStop) => Math.abs(Math.log(stop.km / km));
  const name = stops.reduce((best, stop) => (gap(stop) < gap(best) ? stop : best)).name;
  return { ...scale, position: admiralPosition(scale.levels, logAt(scale, km), 'log'), place: { km }, current: { name, zone: 'solar', range: admiralRange(km, units) } };
}
/** The range at a place on the ruler. */
export const kmAt = (scale: AdmiralScale, position: number) =>
  scale.place.km * Math.exp(admiralTick({ ...scale, position }, 'log') - admiralTick(scale, 'log'));

// Keys walk instrument ticks. Dragging, pinching and scrolling use log(km)
// so doubling the range takes the same travel at every magnification.
type Coordinate = 'tick' | 'log';
export function admiralTick({ levels, position }: AdmiralScale, axis: Coordinate = 'tick') {
  const i = Math.floor(position);
  const start = levels[i][axis];
  return i === position ? start : start + (position - i) * (levels[i + 1][axis] - start);
}

export function admiralPosition(levels: Preset[], value: number, axis: Coordinate = 'tick') {
  if (value <= 0) return 0;
  const i = levels.findIndex((level) => level[axis] >= value);
  if (i < 0) return levels.length - 1;
  const start = levels[i - 1][axis];
  const width = levels[i][axis] - start;
  return i - 1 + (value - start) / width;
}

export function stepAdmiral(scale: AdmiralScale, delta: number, discrete: boolean) {
  if (!delta) return scale.position;
  if (!discrete) return admiralPosition(scale.levels, admiralTick(scale, 'log') + delta, 'log');
  // A key or button walks the fine ticks, even from a partial gesture.
  const tick = admiralTick(scale);
  const next = delta > 0 ? Math.floor(tick + 1e-6) + 1 : Math.ceil(tick - 1e-6) - 1;
  return admiralPosition(scale.levels, next);
}
