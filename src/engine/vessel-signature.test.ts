import { afterEach, describe, expect, it } from 'vitest';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { fleetBook } from '../lib/vessel/fleet-book';
import type { Plan, Ring } from '../lib/vessel/orders';
import { cooling, heatReach, holds, rangeOf, shadowed } from '../lib/vessel/signature';
import { fleetPositions } from './capitals';
import { charted, commandable } from './vessel-roster';
import {
  burnSeconds,
  drawSensorTags,
  drawSensors,
  emitters,
  sensorPicture,
  sensorTag,
  type SensorMark,
} from './vessel-signature';
import { closeSensorLayers, sensorLayers, showSensorLayer } from '../lib/vessel/sensor-layers';

// A flat Earth ring: 13,700 km out, in the x–y plane, turning with the yard.
const radius = 13_700;
const period = 15_950;
const earth = 6371;
const measure: Ring = { period, speed: (TAU * radius) / period, radius };
const epoch = 2_461_398.5;
type Sky = Parameters<typeof fleetPositions>[0];
type RingView = Parameters<typeof fleetPositions>[1];
function ringAt(elapsed: number) {
  const turned = (TAU * elapsed) / period;
  const slot = (n: number): Vec3 => {
    const a = turned + (TAU * n) / 8;
    return [radius * Math.cos(a), radius * Math.sin(a), 0];
  };
  return {
    host: { id: 'earth', radiusKm: earth },
    period,
    slots: Array.from({ length: 8 }, (_, n) => slot(n)),
  } as unknown as RingView;
}
const sky = (elapsed: number) => ({ state: { elapsed }, jd: epoch + elapsed / 86_400 }) as Sky;
const seen = (elapsed: number) => emitters(sky(elapsed), ringAt(elapsed));
const hull = (id: string, elapsed: number) => seen(elapsed).find((one) => one.id === id)!;
const chart = charted('earth');
function order(id: string, plan: Parameters<typeof fleetBook.quote>[1], now: number) {
  const quote = fleetBook.quote(id, plan, now, measure, chart, { budget: 24 });
  if (!quote.ok) throw new Error(quote.reason);
  fleetBook.issue(id, quote, now, epoch);
  return quote as Plan;
}

afterEach(() => fleetBook.clear());

describe('the fleet as sensors see it', () => {
  it('lists every hull in orbit where the charts draw her, and leaves the flagship out', () => {
    const all = seen(4000);
    const places = fleetPositions(sky(4000), ringAt(4000));
    expect(all.map((one) => one.id)).toEqual(places.map((p) => p.ship.hull));
    expect(all.some((one) => one.id === 'aurora')).toBe(false);
    for (const one of all) expect(one.at).toEqual(places.find((p) => p.ship.hull === one.id)!.offset);
  });

  it('gives each flag its habit until an order says otherwise', () => {
    expect(hull('vigil', 0)).toMatchObject({ posture: 'link', ordered: false, side: 'ours', heat: 0, cool: 0 });
    expect(hull('avendahl', 0)).toMatchObject({ posture: 'link', side: 'ours' });
    expect(hull('ton-emora', 0)).toMatchObject({ posture: 'silent', ordered: false, side: 'theirs' });
    fleetBook.emit('vigil', 'silent', epoch);
    expect(hull('vigil', 0)).toMatchObject({ posture: 'silent', ordered: true });
    // An order in the book for a hull that takes none changes nothing.
    fleetBook.emit('ton-emora', 'radar', epoch);
    fleetBook.emit('avendahl', 'silent', epoch);
    expect(hull('ton-emora', 0).posture).toBe('silent');
    expect(hull('avendahl', 0).posture).toBe('link');
  });

  it('lights a ship for each burn of her order and lets her cool between them', () => {
    const plan = order('vigil', { kind: 'orbit', radius: 1.6 }, 1000);
    const burn = burnSeconds(plan.deltaV[0], 0.95);
    // 0.95 g is 9.3 m/s²: a kilometre a second takes under two minutes.
    expect(burnSeconds(1, 0.95)).toBeCloseTo(107.3, 1);
    expect(burn).toBeGreaterThan(10);
    expect(hull('vigil', 1000).heat).toBe(0);
    expect(hull('vigil', 1000 + burn / 2).heat).toBe(1);
    expect(hull('vigil', 1000 + burn + cooling).heat).toBeCloseTo(1 / Math.E, 9);
    expect(hull('vigil', 1000 + burn + cooling).cool).toBeGreaterThan(0);
    // Hours later she is cold on the way up, and lit again at the second burn.
    expect(hull('vigil', plan.arrive - 1).heat).toBeLessThan(0.05);
    expect(hull('vigil', plan.arrive + 1).heat).toBe(1);
    expect(hull('wayfarer', plan.arrive + 1).heat).toBe(0);
  });
});

describe('who holds whom around the world', () => {
  it('agrees with the model for every pair, and never looks through the world', () => {
    for (const elapsed of [0, 3000, 9000, 20_000]) {
      const picture = sensorPicture(sky(elapsed), ringAt(elapsed));
      expect(picture.radius).toBe(earth);
      for (const one of picture.all) {
        const others = picture.all.filter((other) => other.side !== one.side);
        const track = picture.held.get(one.id);
        const able = others.filter((other) => holds(other, one, earth));
        expect(!!track).toBe(able.length > 0);
        if (!track) continue;
        const by = picture.all.find((other) => other.id === track.by)!;
        expect(by.side).not.toBe(one.side);
        expect(shadowed(by.at, one.at, earth)).toBe(false);
        expect(track.range).toBeCloseTo(rangeOf(by.at, one.at), 6);
      }
    }
  });

  it('cannot lose a hull twenty kilometres long, unless the world hides her', () => {
    const picture = sensorPicture(sky(0), ringAt(0));
    const raider = picture.all.find((one) => one.id === 'ton-emora')!;
    expect(heatReach(raider.metres, 0)).toBeGreaterThan(100_000);
    const ours = picture.all.filter((one) => one.side === 'ours');
    const clear = ours.some((one) => !shadowed(one.at, raider.at, earth));
    expect(!!picture.held.get('ton-emora')).toBe(clear);
    expect(sensorTag(picture, raider)!.text).toBe(clear ? 'IR' : 'NO TRACK');
  });

  it('hides a silent frigate that a link would give away', () => {
    // Find a moment the raider is in line of sight of Vigil, between her heat and her link.
    const at = Array.from({ length: 400 }, (_, i) => i * 250).find((elapsed) => {
      const all = seen(elapsed);
      const vigil = all.find((one) => one.id === 'vigil')!;
      const raider = all.find((one) => one.id === 'ton-emora')!;
      const range = rangeOf(vigil.at, raider.at);
      return !shadowed(vigil.at, raider.at, earth) && range > heatReach(vigil.metres, 0) && range < 9000;
    });
    expect(at).toBeDefined();
    const before = sensorPicture(sky(at!), ringAt(at!));
    expect(before.held.get('vigil')).toMatchObject({ source: 'Signals', by: 'ton-emora' });
    expect(sensorTag(before, before.all.find((one) => one.id === 'vigil')!)!.text).toBe('HELD · SIG');
    fleetBook.emit('vigil', 'silent', epoch);
    const after = sensorPicture(sky(at!), ringAt(at!));
    expect(after.held.get('vigil')).toBeUndefined();
    expect(sensorTag(after, after.all.find((one) => one.id === 'vigil')!)).toBeUndefined();
  });
});

// A canvas that records what was asked of it.
function canvas() {
  const strokes: { color: string; dash: number[] }[] = [];
  const text: string[] = [];
  const gradients: number[][] = [];
  let dash: number[] = [];
  const noop = () => {};
  const ctx = {
    canvas: { clientWidth: 800, clientHeight: 600 },
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    save: noop,
    restore: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    fill: noop,
    roundRect: noop,
    setLineDash: (next: number[]) => (dash = next),
    stroke() {
      strokes.push({ color: String(this.strokeStyle), dash });
    },
    measureText: (value: string) => ({ width: value.length * 5.4 }),
    fillText: (value: string) => text.push(value),
    createRadialGradient: (...at: number[]) => {
      gradients.push(at);
      return { addColorStop: noop };
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes, text, gradients };
}

describe('heat and signals on the chart', () => {
  // 100 km to the pixel, looking straight down on the orbits.
  const project = ([x, y]: Vec3) => ({ x: x / 100, y: y / 100 });
  const basis: [Vec3, Vec3] = [
    [1, 0, 0],
    [0, 1, 0],
  ];
  const draw = (shown: { heat: boolean; signals: boolean }, focus?: string) => {
    const picture = sensorPicture(sky(0), ringAt(0));
    const marks = new Map<string, SensorMark>(picture.all.map((one) => [one.id, { ...project(one.at), size: 30 }]));
    const paper = canvas();
    drawSensors(paper.ctx, picture, shown, project, basis, marks, focus);
    // The chart writes tags only when a layer is on.
    if (shown.heat || shown.signals) drawSensorTags(paper.ctx, picture, marks);
    return { ...paper, picture };
  };

  it('draws nothing with both layers off', () => {
    const { strokes, gradients } = draw({ heat: false, signals: false });
    expect(strokes).toEqual([]);
    expect(gradients).toEqual([]);
  });

  it('rings the hulls a captain decides about, each layer in its own ink', () => {
    const heat = draw({ heat: true, signals: false }, 'vigil');
    // Five ships under your flag, and every hostile hull whose reach fits the
    // chart: 100 km to the pixel, and a ring is dropped past 1,200 pixels. The
    // raider's reach is wider than that.
    const flagged = heat.picture.all.filter((one) => one.side === 'ours' && commandable(one.vessel));
    const fitting = heat.picture.all.filter((one) => one.side === 'theirs' && heatReach(one.metres, 0) < 120_000);
    expect(flagged).toHaveLength(5);
    expect(fitting.some((one) => one.id === 'ton-emora')).toBe(false);
    const cold = heat.strokes.filter((line) => line.color.startsWith('#ff9d5c') && line.dash[0] === 2);
    expect(cold).toHaveLength(flagged.length + fitting.length);
    expect(heat.strokes.some((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toBe(false);
    // Every hull has a halo, and no gradient runs backwards.
    expect(heat.gradients.length).toBeGreaterThanOrEqual(heat.picture.all.length);
    for (const [, , inner, , , outer] of heat.gradients) expect(outer).toBeGreaterThan(inner);
    const signals = draw({ heat: false, signals: true });
    expect(signals.strokes.filter((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toHaveLength(5);
    expect(signals.gradients).toEqual([]);
    fleetBook.emit('vigil', 'silent', epoch);
    fleetBook.emit('scout', 'radar', epoch);
    const ordered = draw({ heat: false, signals: true });
    expect(ordered.strokes.filter((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toHaveLength(3);
    expect(ordered.strokes.filter((line) => line.color.startsWith('#b8a6ff') && !line.dash.length)).toHaveLength(1);
  });

  it('tags the raider with the fleet’s track and your ships with hers', () => {
    const { text, picture } = draw({ heat: true, signals: true });
    const expected = picture.all.flatMap((one) => sensorTag(picture, one)?.text ?? []);
    expect(text).toEqual(expected);
    expect(text.some((tag) => tag === 'IR' || tag === 'NO TRACK')).toBe(true);
    // An ally the raider holds answers for herself.
    const allies = picture.all.filter((one) => one.side === 'ours' && one.vessel.authority === 'allied');
    for (const ally of allies) expect(sensorTag(picture, ally)).toBeUndefined();
  });

  it('keeps the layers off until a view switches them on, and off again when it leaves', () => {
    expect(sensorLayers()).toEqual({ heat: false, signals: false });
    showSensorLayer('heat', true);
    expect(sensorLayers()).toEqual({ heat: true, signals: false });
    closeSensorLayers();
    expect(sensorLayers()).toEqual({ heat: false, signals: false });
  });
});
