import { expect, it } from 'vitest';
import { OrbitInput } from './camera';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, rings } from './ship-tactical';
import { AU_KM } from '../lib/astro/constants';
import {
  CameraTravel,
  crossingPose,
  returnStops,
  ZoomGesture,
  zoomRange,
  zoomStops,
  FORMATION_FIT,
  tacticalZoom,
  TACTICAL_FIT,
  TACTICAL_MAX,
  NAV_MAX,
  NAV_LIMIT,
  LOCAL_RING,
  orbitReach,
  orbitZoom,
  SHIP_MAX,
  LOCAL_SYSTEM,
  stopPosition,
  zoomHint,
  zoomDestination,
  stopLabel,
  berthZoom,
} from './ship-zoom';

const paths = [
  ['ship', 'board', 'tactical'],
  ['cinematic', null, 'tactical'],
  ['tactical', 'ship', 'navigation'],
  ['transfer', 'tactical', 'solar'],
  ['navigation', 'tactical', 'solar'],
  ['solar', 'navigation', null],
  ['surface', null, 'navigation'],
] as const;

it('damps zoom jumps equally at 30 and 120 fps and reverses without overshoot', () => {
  const dolly = (fps: number) => {
    const input = new OrbitInput(new EventTarget() as HTMLElement, () => {});
    input.zoomFrequency = 14;
    input.setDistance(1);
    input.zoomTo(TACTICAL_FIT);
    for (let i = 0; i < fps / 5; i++) input.update(1 / fps);
    const turn = input.distance;
    expect(turn).toBeGreaterThan(1);
    expect(turn).toBeLessThan(TACTICAL_FIT);
    input.zoomTo(2);
    let previous = turn;
    for (let i = 0; i < fps; i++) {
      input.update(1 / fps);
      expect(input.distance).toBeLessThanOrEqual(previous);
      expect(input.distance).toBeGreaterThanOrEqual(2);
      previous = input.distance;
    }
    input.update(10);
    expect(input.distance).toBeCloseTo(2);
    input.dispose();
    return turn;
  };
  expect(dolly(30)).toBeCloseTo(dolly(120), 6);
});

it('provides extra stops beyond the tactical overview and the local satellites before handing off', () => {
  const tactical = zoomStops('tactical', PULSE_RANGE);
  expect(tactical.indexOf(TACTICAL_FIT)).toBeGreaterThan(tactical.indexOf(PULSE_RANGE));
  expect(tactical.slice(tactical.indexOf(TACTICAL_FIT) + 1)).toHaveLength(4);
  expect(tactical.at(-1)).toBe(4 * PULSE_RANGE);
  expect(zoomRange('navigation').min).toBe(LOCAL_RING);
  expect(zoomRange('navigation').max).toBeGreaterThan(LOCAL_SYSTEM);
  expect(zoomRange('solar').max).toBeGreaterThan(30 * AU_KM);
});

it('matches physical distances when changing between the range dial, orbit frame and Sun', () => {
  const scale = { stations: 27121, system: 505000, limit: 12 * AU_KM };
  for (const distance of [
    scale.stations,
    65000,
    scale.system,
    1e6,
    zoomRange('tactical').max,
    zoomRange('solar').min,
    scale.limit,
  ]) {
    expect(orbitReach(scale, orbitZoom(scale, distance))).toBeCloseTo(distance, 4);
  }
  expect(orbitZoom(scale, scale.limit)).toBe(NAV_LIMIT);
});

it('reverses at the same stop without traversing the orbital presets or carrying wheel momentum over', () => {
  const scale = { stations: 27121, system: 505000, limit: NAV_MAX };
  const tactical = zoomStops('tactical', 0);
  const nav = zoomStops('transfer', 0);
  const g = new ZoomGesture();
  const edge = g.request(tactical, tactical.at(-2)!, 1, true, true);
  expect(edge).toBe(TACTICAL_MAX);
  g.request(tactical, edge, 1, true);
  expect(g.take(edge, edge)).toBe('far');
  const entry = crossingPose('tactical', 'navigation', Math.exp(Math.log(edge)), scale);
  expect(entry).toEqual({ distance: nav[0], following: true });
  expect(g.request(nav, entry.distance, 1, false)).toBe(edge);
  expect(g.request(nav, edge, -1, true)).toBe(edge);
  expect(g.take(edge, edge)).toBeUndefined();
  expect(zoomHint(nav, edge, -1, zoomDestination('transfer', -1))).toEqual({
    direction: 'in',
    destination: 'Tactical',
    stopped: true,
  });
  g.request(nav, edge, -1, true);
  expect(g.take(edge, edge)).toBe('near');
  expect(crossingPose('transfer', 'tactical', edge, scale)).toEqual({ distance: edge, following: false });
  expect(g.request(tactical, edge, -1, false)).toBe(edge);
  expect(g.request(tactical, edge, -1, true, true)).toBe(tactical.at(-2));
  expect(crossingPose('transfer', 'solar', nav.at(-1)!, scale).distance).toBe(NAV_MAX);
});

it.each([27121, 3735, 80000])(
  'round-trips an explicit station view at %i km without shortening the slider',
  (stations) => {
    const scale = { stations, system: 505000, limit: NAV_MAX };
    const { distance } = crossingPose('navigation', 'tactical', LOCAL_RING, scale);
    const stops = zoomStops('tactical', 0);
    const back = returnStops(stops, distance);
    expect(back.at(-1)).toBe(stations);
    expect(back.at(-2)).toBeLessThan(stations);
    expect(stops.at(-1)).toBe(TACTICAL_MAX);
    const pose = crossingPose('tactical', 'navigation', Math.exp(Math.log(distance)), scale);
    expect(pose.following).toBe(false);
    expect(pose.distance).toBeCloseTo(LOCAL_RING, 8);
  },
);

it.each(paths)('keeps the %s scale calibrated to the same stops as the buttons', (mode) => {
  for (const fit of [1.32, 2.1, 3.8]) {
    const stops = zoomStops(mode, fit);
    for (const [i, value] of stops.entries()) {
      expect(stopPosition(stops, Math.exp(Math.log(value)))).toBe(i);
      expect(stopLabel(mode, value, fit)).toBeTruthy();
      if (i > 0) {
        const halfway = Math.sqrt(value * stops[i - 1]);
        expect(Math.round(stopPosition(stops, halfway * 0.99999))).toBe(i - 1);
        expect(Math.round(stopPosition(stops, halfway * 1.00001))).toBe(i);
      }
    }
  }
});

it('leaves room for manual zoom at a large shipyard and through the formation transition', () => {
  expect(berthZoom(SHIP_MAX, 0)).toBe(SHIP_MAX);
  expect(berthZoom(1, 1)).toBe(1);
  expect(berthZoom(SHIP_MAX, 1)).toBeGreaterThan(1);
  expect(berthZoom(SHIP_MAX, 1)).toBeLessThan(SHIP_MAX);
  expect(tacticalZoom(1).pullback).toBe(0);
  expect(tacticalZoom(8).pullback).toBe(1);
  let prior = 0;
  for (const d of zoomStops('tactical', PULSE_RANGE).filter((d) => d > 1 && d <= 8)) {
    expect(tacticalZoom(d).pullback).toBeGreaterThan(prior);
    prior = tacticalZoom(d).pullback;
  }
});

it('does not bank small unrelated wheel movements at a view boundary', () => {
  const stops = zoomStops('tactical', 0);
  const max = stops.at(-1)!;
  const gesture = new ZoomGesture();
  for (let i = 0; i < 10; i++) {
    gesture.request(stops, max, 0.02, true);
    expect(gesture.take(max, max)).toBeUndefined();
  }
  gesture.request(stops, max, 0.04, false);
  expect(gesture.take(max, max)).toBe('far');
});

it.each(paths)('lands at each %s boundary before handing off on another step', (mode, near, far) => {
  const bounds = zoomRange(mode);
  const stops = zoomStops(mode, PULSE_RANGE);
  expect(bounds.near).toBe(near);
  expect(bounds.far).toBe(far);
  expect(stops.length).toBeGreaterThan(14);
  expect(stops[0]).toBe(bounds.min);
  expect(stops.at(-1)).toBe(bounds.max);
  for (const sign of [-1, 1]) {
    const gesture = new ZoomGesture();
    const sequence = sign === 1 ? stops : [...stops].reverse();
    let distance = sequence[0];
    for (const step of sequence.slice(1)) {
      distance = gesture.request(stops, Math.exp(Math.log(distance)), sign, true, true);
      expect(distance).toBe(step);
      expect(gesture.take(distance, distance)).toBeUndefined();
    }
    for (let i = 0; i < 30; i++) {
      expect(gesture.request(stops, distance, sign, false, true)).toBe(distance);
      expect(gesture.take(distance, distance)).toBeUndefined();
    }
    const request = gesture.request(stops, distance, sign, true, true);
    expect(gesture.take(sequence[0], request)).toBeUndefined();
    expect(gesture.take(distance, request)).toBe(sign === 1 ? 'far' : 'near');
    expect(gesture.take(distance, request)).toBeUndefined();
  }
});

it('uses one orbital ruler from nearby stations to interplanetary transfers', () => {
  const tactical = zoomStops('tactical', 0);
  const navigation = zoomStops('navigation', 3.31);
  for (const km of [FORMATION_FIT, HULL_RANGE, ...rings.map((r) => r.km)]) {
    expect(tactical.filter((d) => d === km)).toHaveLength(1);
  }
  for (const level of [LOCAL_RING, LOCAL_SYSTEM, 3.31, NAV_LIMIT]) expect(navigation).toContain(level);
  for (const stops of [tactical, navigation])
    for (let i = 1; i < stops.length; i++) expect(stops[i] / stops[i - 1]).toBeLessThanOrEqual(1.70001);
  expect(tacticalZoom(FORMATION_FIT).blend).toBe(0);
  expect(tacticalZoom(6).blend).toBeGreaterThan(0);
  expect(tacticalZoom(HULL_RANGE).blend).toBe(1);
});

it.each([1, -1])('stops unlimited scrolling and waits for a new gesture in direction %i', (direction) => {
  const gesture = new ZoomGesture();
  const stops = zoomStops('tactical', 0);
  let target = QUIET_RANGE;
  for (let i = 0; i < 200; i++) {
    target = gesture.request(stops, target, 5 * direction, i === 0);
    expect(gesture.take(target, target)).toBeUndefined();
  }
  expect(target).toBe(direction === 1 ? stops.at(-1) : stops[0]);
  gesture.request(stops, target, 0.1 * direction, true);
  expect(gesture.take(QUIET_RANGE, target)).toBeUndefined();
  expect(gesture.take(target, target)).toBe(direction === 1 ? 'far' : 'near');
  const next = zoomStops(direction === 1 ? 'navigation' : 'ship', 0);
  const entry = direction === 1 ? next[0] : next.at(-1)!;
  for (let i = 0; i < 40; i++) expect(gesture.request(next, entry, 5 * direction, false)).toBe(entry);
  expect(gesture.request(next, entry, 0.1 * direction, true)).not.toBe(entry);
});

it('cancels a pending handoff on reversal, slider movement or an automatic refit', () => {
  const gesture = new ZoomGesture();
  const stops = zoomStops('navigation', 0);
  const max = stops.at(-1)!;
  expect(gesture.request(stops, max - 0.01, 10, true)).toBe(max);
  gesture.request(stops, max, 0.2, true);
  const reversed = gesture.request(stops, max, -0.01, false);
  expect(reversed).toBeLessThan(max);
  expect(gesture.take(max, max)).toBeUndefined();
  gesture.seek(stops, stops.length - 1);
  gesture.request(stops, max, 0.2, true);
  gesture.seek(stops, 1);
  expect(gesture.take(max, max)).toBeUndefined();
  gesture.seek(stops, stops.length - 1);
  gesture.request(stops, max, 0.2, true);
  expect(gesture.take(max, 1)).toBeUndefined();
  expect(gesture.take(max, max)).toBeUndefined();
});

it('requires a first stop after an automatic fit but counts a slider landing as the first stop', () => {
  const gesture = new ZoomGesture();
  const stops = zoomStops('navigation', 0);
  gesture.seek(stops, 0);
  gesture.reset();
  gesture.request(stops, LOCAL_RING, -1, true, true);
  expect(gesture.take(LOCAL_RING, LOCAL_RING)).toBeUndefined();
  gesture.seek(stops, 0);
  expect(gesture.take(LOCAL_RING, LOCAL_RING)).toBeUndefined();
  gesture.request(stops, LOCAL_RING, -1, true, true);
  expect(gesture.take(LOCAL_RING, LOCAL_RING)).toBe('near');
});

it.each(paths)('retraces fractional wheel and touch travel on the %s ruler', (mode) => {
  const gesture = new ZoomGesture();
  const stops = zoomStops(mode, 3.31);
  for (let i = 1; i < stops.length - 2; i++) {
    const outbound = gesture.request(stops, stops[i], 0.2, true);
    expect(stopPosition(stops, outbound)).toBeCloseTo(i + 1.25);
    const inbound = gesture.request(stops, outbound, -0.2, false);
    expect(stopPosition(stops, inbound)).toBeCloseTo(i);
  }
});

it('previews the next view only in the direction of travel and distinguishes terminal limits', () => {
  const stops = zoomStops('tactical', 0);
  expect(zoomHint(stops, stops.at(-3)!, 1, zoomDestination('tactical', 1))).toEqual({
    direction: 'out',
    destination: 'Navigation',
    stopped: false,
  });
  expect(zoomHint(stops, stops.at(-1)!, 1, zoomDestination('tactical', 1))?.stopped).toBe(true);
  expect(zoomHint(stops, stops.at(-2)!, -1, zoomDestination('tactical', -1))).toBeUndefined();
  expect(zoomHint(stops, stops[0], -1, zoomDestination('tactical', -1))).toEqual({
    direction: 'in',
    destination: 'Ship',
    stopped: true,
  });
  const solar = zoomStops('solar', 0);
  expect(zoomHint(solar, solar.at(-1)!, 1, zoomDestination('solar', 1))).toEqual({
    direction: 'out',
    destination: undefined,
    stopped: true,
  });
  expect(zoomDestination('surface', 1)).toBe('Stations');
});

it.each([1, -1])('gives a single bounded rebound at the %i stop and honors reduced motion', (direction) => {
  const gesture = new ZoomGesture();
  const stops = zoomStops('ship', 0);
  const index = direction > 0 ? stops.length - 1 : 0;
  const edge = stops[index];
  const inside = stops[index - direction];
  gesture.seek(stops, index);
  expect(gesture.display(inside, 1, false)).toBe(inside);
  const peak = gesture.display(edge, 0.13, false);
  expect((edge - peak) * direction).toBeGreaterThan(0);
  expect((peak - inside) * direction).toBeGreaterThan(0);
  expect(gesture.moving).toBe(true);
  expect(gesture.display(edge, 0.13, false)).toBe(edge);
  expect(gesture.moving).toBe(false);
  gesture.request(stops, edge, direction, false);
  expect(gesture.display(edge, 0.13, false)).toBe(edge);
  expect(gesture.take(edge, edge)).toBeUndefined();
  gesture.seek(stops, index);
  expect(gesture.display(edge, 0.13, true)).toBe(edge);
  expect(gesture.moving).toBe(false);
});

it('flies straight between requested scales and reverses from the painted frame', () => {
  const travel = new CameraTravel();
  const halfway = travel.update('solar', (0.27 + 0.26 * Math.sqrt(3)) / 2, false);
  expect(halfway.solar).toBeCloseTo(0.5);
  expect(halfway.tactical).toBe(halfway.solar);
  expect(halfway.navigation).toBe(halfway.solar);
  expect(travel.update('tactical', 0, false)).toEqual(halfway);
  const reverse = travel.update('tactical', 0.15, false);
  expect(reverse.tactical).toBeGreaterThan(halfway.tactical);
  expect(reverse.navigation).toBeLessThan(halfway.navigation);
  expect(reverse.navigation).toBe(reverse.solar);
  expect(travel.update('tactical', 1, false)).toEqual({
    tactical: 1,
    navigation: 0,
    solar: 0,
    moving: false,
  });
  expect(travel.update('navigation', 0, true)).toEqual({ tactical: 1, navigation: 1, solar: 0, moving: false });
});

it('keeps the camera ordering and easing independent of frame rate', () => {
  const travel = new CameraTravel();
  for (const mode of ['ship', 'tactical', 'navigation', 'solar', 'navigation', 'tactical', 'ship'] as const) {
    const start = travel.update(mode, 0, false);
    for (let i = 0; i < 60; i++) {
      const t = travel.update(mode, 1 / 60, false);
      expect(t.tactical).toBeGreaterThanOrEqual(t.navigation);
      expect(t.navigation).toBeGreaterThanOrEqual(t.solar);
    }
    const settled = travel.update(mode, 0, false);
    expect(settled.moving).toBe(false);
    if (mode !== 'ship') expect(settled[mode]).toBe(1);
    if (start.moving) expect(settled).not.toEqual(start);
  }
  const jump = new CameraTravel().update('solar', 0.32, false);
  for (let i = 0; i < 19; i++) travel.update('solar', 0.016, false);
  expect(travel.update('solar', 0.016, false).solar).toBeCloseTo(jump.solar, 10);
});
