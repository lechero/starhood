import { expect, it } from 'vitest';
import { OrbitInput } from './camera';
import { PULSE_RANGE, QUIET_RANGE } from '../lib/flight/sensors';
import { HULL_RANGE, rings } from './ship-tactical';
import { AU_KM } from '../lib/astro/constants';
import {
  CameraTravel,
  ZoomGesture,
  zoomRange,
  zoomStops,
  FORMATION_FIT,
  tacticalZoom,
  TACTICAL_FIT,
  NAV_LIMIT,
  LOCAL_RING,
  orbitReach,
  orbitZoom,
  SHIP_MAX,
  LOCAL_SYSTEM,
  nearestStop,
  stopLabel,
  berthZoom,
} from './ship-zoom';

const paths = [
  ['ship', 'board', 'tactical'],
  ['cinematic', null, 'tactical'],
  ['tactical', 'ship', 'navigation'],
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
  expect(tactical.slice(tactical.indexOf(TACTICAL_FIT) + 1)).toHaveLength(2);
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

it.each(paths)('keeps the %s scale calibrated to the same stops as the buttons', (mode) => {
  for (const fit of [1.32, 2.1, 3.8]) {
    const stops = zoomStops(mode, fit);
    for (const [i, value] of stops.entries()) {
      expect(nearestStop(stops, Math.exp(Math.log(value)))).toBe(i);
      expect(stopLabel(mode, value, fit)).toBeTruthy();
      if (i > 0) {
        const halfway = Math.sqrt(value * stops[i - 1]);
        expect(nearestStop(stops, halfway * 0.99999)).toBe(i - 1);
        expect(nearestStop(stops, halfway * 1.00001)).toBe(i);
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
  const bounds = zoomRange('tactical');
  const gesture = new ZoomGesture();
  for (let i = 0; i < 10; i++) {
    gesture.request(bounds, bounds.max, 0.05, true, 1);
    expect(gesture.take(bounds.max, bounds.max)).toBeUndefined();
  }
  gesture.request(bounds, bounds.max, 0.08, false, 1);
  expect(gesture.take(bounds.max, bounds.max)).toBe('far');
});

it.each(paths)('lands at each %s boundary before handing off on another step', (mode, near, far) => {
  const bounds = zoomRange(mode);
  const stops = zoomStops(mode, PULSE_RANGE);
  expect(bounds.near).toBe(near);
  expect(bounds.far).toBe(far);
  expect(stops.length).toBeGreaterThan(3);
  expect(stops[0]).toBe(bounds.min);
  expect(stops.at(-1)).toBe(bounds.max);
  for (const sign of [-1, 1]) {
    const gesture = new ZoomGesture();
    const sequence = sign === 1 ? stops : [...stops].reverse();
    let distance = sequence[0];
    for (const step of sequence.slice(1)) {
      distance = gesture.request(bounds, Math.exp(Math.log(distance)), sign, true, 1, stops);
      expect(distance).toBe(step);
      expect(gesture.take(distance, distance)).toBeUndefined();
    }
    const request = gesture.request(bounds, distance, sign, true, 1, stops);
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
    for (let i = 1; i < stops.length; i++) expect(stops[i] / stops[i - 1]).toBeLessThanOrEqual(3.50001);
  expect(tacticalZoom(FORMATION_FIT).blend).toBe(0);
  expect(tacticalZoom(6).blend).toBeGreaterThan(0);
  expect(tacticalZoom(HULL_RANGE).blend).toBe(1);
});

it.each([1, -1])('limits each wheel burst or continuous pinch to one camera change in direction %i', (direction) => {
  const gesture = new ZoomGesture();
  const bounds = zoomRange('tactical');
  let target = QUIET_RANGE;
  for (let i = 0; i < 30; i++) target = gesture.request(bounds, target, 5 * direction, i === 0, 2.55);
  expect(gesture.take(QUIET_RANGE, target)).toBeUndefined();
  expect(gesture.take(target, target)).toBe(direction === 1 ? 'far' : 'near');
  const next = zoomRange(direction === 1 ? 'navigation' : 'ship');
  const entry = direction === 1 ? next.min : next.max;
  for (let i = 0; i < 40; i++) expect(gesture.request(next, entry, 5 * direction, false, 1)).toBe(entry);
  expect(gesture.request(next, entry, 0.1 * direction, true, 1)).not.toBe(entry);
});

it('cancels a pending handoff on reversal or an automatic refit and ignores small edge jitter', () => {
  const gesture = new ZoomGesture();
  const bounds = zoomRange('navigation');
  const { max } = bounds;
  expect(gesture.request(bounds, max - 0.01, 10, true, 0.65)).toBe(max);
  expect(gesture.request(bounds, max, 0.02, false, 0.65)).toBe(max);
  expect(gesture.take(max, max)).toBeUndefined();
  gesture.request(bounds, max, 0.2, false, 0.65);
  const reversed = gesture.request(bounds, max, -0.01, false, 0.65);
  expect(reversed).toBeLessThan(max);
  expect(gesture.take(max, reversed)).toBeUndefined();
  gesture.request(bounds, max, 0.2, true, 0.65);
  expect(gesture.take(max, 1)).toBeUndefined();
  expect(gesture.take(max, max)).toBeUndefined();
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
