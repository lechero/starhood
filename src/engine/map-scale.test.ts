import { afterEach, describe, expect, it, vi } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { Nightwatch } from '../lib/flight/theater';
import { fleetClusters } from './ship-markers';
import {
  FLEET_EDGE,
  FLEET_RANGE,
  MAX_RANGE,
  MIN_RANGE,
  RADAR_EDGE,
  SYSTEM_RANGE,
  ZoomTransition,
  clampRange,
  levelAt,
  mixScale,
  sliderPosition,
  sliderRange,
  solarWeight,
  zoomFactor,
} from './map-scale';
import { theaterFrame } from './theater-motion';

describe('Continuous command map', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the same logarithmic radius in both directions across map levels', () => {
    expect(sliderRange(-1)).toBe(MAX_RANGE);
    expect(sliderRange(2)).toBe(MIN_RANGE);
    expect(clampRange(0)).toBe(MIN_RANGE);
    expect([SYSTEM_RANGE, FLEET_EDGE, FLEET_RANGE, RADAR_EDGE, MIN_RANGE].map(levelAt)).toEqual([
      'system',
      'fleet',
      'fleet',
      'radar',
      'radar',
    ]);
    let previous = Infinity;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100,
        range = sliderRange(t);
      expect(range).toBeLessThan(previous);
      expect(sliderPosition(range)).toBeCloseTo(t, 10);
      expect(mixScale(MIN_RANGE, MAX_RANGE, 1 - t) / range).toBeCloseTo(1, 10);
      previous = range;
    }
  });

  it('keeps the active fleet inside the dial while moving off the Sun', () => {
    for (const au of [0.39, 1, 5.2, 30]) {
      const distance = au * AU_KM;
      for (let i = 0; i <= 100; i++) {
        const range = sliderRange(i / 100);
        expect(solarWeight(range, distance) * distance).toBeLessThan(range);
      }
      expect(solarWeight(FLEET_RANGE, distance)).toBe(0);
    }
    expect(solarWeight(SYSTEM_RANGE, AU_KM)).toBe(1);
  });

  it('allows fine control near radar and a quicker trip through deep space', () => {
    const inward = zoomFactor(-100, false, RADAR_EDGE);
    expect(inward).toBeGreaterThan(1);
    expect(zoomFactor(-100, false, SYSTEM_RANGE)).toBeGreaterThan(inward);
    expect(inward * zoomFactor(100, false, RADAR_EDGE)).toBeCloseTo(1);
    expect(zoomFactor(100000, true, MIN_RANGE)).toBeGreaterThan(0);
  });

  it('retargets a pending frame without stalling on consecutive inputs and cancels on disposal', () => {
    const frames: FrameRequestCallback[] = [];
    const cancel = vi.fn();
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const transition = new ZoomTransition(),
      render = vi.fn();
    transition.start(800, render);
    transition.start(400, render);
    expect(frames).toHaveLength(1);
    const now = performance.now();
    frames[0](now + 16);
    expect(render.mock.calls[0][0]).toBeGreaterThan(0);
    transition.start(400, render);
    frames[1](now + 32);
    expect(render.mock.calls[1][0]).toBeGreaterThan(0);
    frames[2](now + 450);
    expect(render).toHaveBeenLastCalledWith(1, true);
    expect(transition.active).toBe(false);
    transition.start(500, render);
    transition.stop();
    expect(cancel).toHaveBeenCalledOnce();
    frames[3](now + 900);
    expect(render).toHaveBeenCalledTimes(3);
  });

  it('keeps the selected ship clickable and separates distant formations and reports', () => {
    const { groups, merged } = fleetClusters(
      [
        { id: 1, point: [0, 0] },
        { id: 2, point: [1, 2] },
        { id: 3, point: [100, 100] },
      ],
      2,
      [
        { number: 1, point: [1, 3] },
        { number: 2, point: [50, 50] },
      ],
    );
    expect(groups.size).toBe(2);
    expect(groups.get(2)).toMatchObject({ count: 2, live: 1 });
    expect(groups.get(3)).toMatchObject({ count: 1, live: 0 });
    expect(merged).toEqual(new Set([1]));
  });
});

describe('Nightwatch rendering', () => {
  it('keeps the theater tied to the moving Earth and interpolates display positions without advancing orders', () => {
    const mission = new Nightwatch();
    mission.move();
    mission.toggle();
    const before = mission.snapshot();
    mission.advance(7.5);
    const after = mission.snapshot();
    const earth = (s: typeof before) => s.system.find((site) => site.body.id === 'earth')!.position;
    expect(earth(after)).not.toEqual(earth(before));
    expect(mission.stepFraction).toBe(0.5);
    const frame = theaterFrame(before, after, mission.stepFraction);
    expect(frame.now).toBe(2.5);
    expect(frame.groups[0].position[0]).toBeCloseTo((before.groups[0].position[0] + after.groups[0].position[0]) / 2);
    expect(frame.groups[0].position).not.toEqual(after.groups[0].position);
    expect(mission.snapshot()).toEqual(after);
    mission.pause();
    const paused = mission.snapshot();
    expect(theaterFrame(before, paused, 0.5)).toBe(paused);
  });

  it('never smooths a lost contact towards a new fix or invents a track in between', () => {
    const mission = new Nightwatch();
    mission.toggle();
    const before = mission.snapshot();
    mission.advance(5);
    const after = mission.snapshot();
    after.targets[0].live = false;
    before.targets[1].live = false;
    const frame = theaterFrame(before, after, 0.25);
    expect(frame.targets[0]).toBe(after.targets[0]);
    expect(frame.targets[1]).toBe(after.targets[1]);
    expect(frame.target).toBe(frame.targets.find((target) => target.selected));
  });
});
