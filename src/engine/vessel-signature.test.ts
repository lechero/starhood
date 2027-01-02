import { afterEach, describe, expect, it } from 'vitest';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { airKm } from '../lib/flight/ranges';
import { fleetBook } from '../lib/vessel/fleet-book';
import type { Plan, Ring } from '../lib/vessel/orders';
import { cooling, heatReach, holds, rangeOf, shadowed } from '../lib/vessel/signature';
import { fleetPositions } from './capitals';
import { charted, commandable } from './vessel-roster';
import {
  burnSeconds,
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
type World = { id: string; globe: number; radius: number; period: number };
const home: World = { id: 'earth', globe: earth, radius, period };
// The Jung line lies off Neptune and its pickets off Uranus. Their rings are
// built the same way: 52,900 and 54,500 km out, round in eight and nine hours.
const neptune: World = { id: 'neptune', globe: 24_622, radius: 52_900, period: 29_270 };
const uranus: World = { id: 'uranus', globe: 25_362, radius: 54_500, period: 33_240 };
// The Moon's ring, 4,760 km out, round in under six hours.
const moon: World = { id: 'moon', globe: 1737, radius: 4_760, period: 20_480 };
function ringAt(elapsed: number, world = home) {
  const turned = (TAU * elapsed) / world.period;
  const slot = (n: number): Vec3 => {
    const a = turned + (TAU * n) / 8;
    return [world.radius * Math.cos(a), world.radius * Math.sin(a), 0];
  };
  return {
    host: { id: world.id, radiusKm: world.globe },
    period: world.period,
    slots: Array.from({ length: 8 }, (_, n) => slot(n)),
  } as unknown as RingView;
}
const sky = (elapsed: number) => ({ state: { elapsed }, jd: epoch + elapsed / 86_400 }) as Sky;
// Aurora has taken her escort out to Neptune. Vigil lies where her own flight
// has her, on a round orbit through `position`, and not on a charted ring.
const neptuneMu = 6.8365e6;
function escorted(elapsed: number, position: Vec3) {
  const r = Math.hypot(...position);
  const speed = Math.sqrt(neptuneMu / r);
  const velocity: Vec3 = [(-position[1] / r) * speed, (position[0] / r) * speed, 0];
  const s = { ...sky(elapsed), escortHost: neptune.id, escortFix: { position, velocity } } as Sky;
  const centre = { position: [0, 0, 0], velocity: [0, 0, 0], mu: neptuneMu };
  return { s, ring: { ...ringAt(elapsed, neptune), ...centre } as unknown as RingView };
}
const seen = (elapsed: number, world = home) => emitters(sky(elapsed), ringAt(elapsed, world));
const hull = (id: string, elapsed: number, world = home) => seen(elapsed, world).find((one) => one.id === id)!;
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
    for (const world of [home, neptune, uranus]) {
      const all = seen(4000, world);
      const places = fleetPositions(sky(4000), ringAt(4000, world));
      expect(all.length).toBeGreaterThan(0);
      expect(all.map((one) => one.id)).toEqual(places.map((p) => p.ship.hull));
      expect(all.some((one) => one.id === 'aurora')).toBe(false);
      for (const one of all) expect(one.at).toEqual(places.find((p) => p.ship.hull === one.id)!.offset);
      // Each side keeps to its own worlds: no raider circles Earth.
      expect(all.every((one) => one.side === (world === home ? 'ours' : 'theirs'))).toBe(true);
    }
  });

  it('senses a sister at the Moon on her own orbit, cold under an order to her class leader', () => {
    const before = seen(4000, moon);
    expect(before.map((one) => one.vessel.name)).toEqual(['Shackleton', 'Takaran picket', 'Tranquility', 'Clavius']);
    for (const one of before) expect(one).toMatchObject({ side: 'ours', ordered: false, heat: 0, cool: 0 });
    // Wayfarer at Earth takes the order. Tranquility is a Wayfarer too, and takes none.
    const plan = order('wayfarer', { kind: 'orbit', radius: 1.6 }, 1000);
    fleetBook.emit('wayfarer', 'silent', epoch);
    const burn = burnSeconds(plan.deltaV[0], 0.95);
    expect(hull('wayfarer', 1000 + burn / 2)).toMatchObject({ heat: 1, ordered: true, posture: 'silent' });
    const sister = hull('wayfarer', 1000 + burn / 2, moon);
    expect(sister.vessel.name).toBe('Tranquility');
    expect(sister).toMatchObject({ heat: 0, cool: 0, ordered: false, posture: 'link' });
    const charted = (elapsed: number) =>
      fleetPositions({ state: { elapsed } } as Sky, ringAt(elapsed, moon)).find((p) => p.ship.hull === 'wayfarer')!;
    for (const elapsed of [1000 + burn / 2, plan.arrive + 1])
      expect(hull('wayfarer', elapsed, moon).at).toEqual(charted(elapsed).offset);
  });

  it('gives each flag its habit until an order says otherwise', () => {
    expect(hull('vigil', 0)).toMatchObject({ posture: 'link', ordered: false, side: 'ours', heat: 0, cool: 0 });
    expect(hull('avendahl', 0)).toMatchObject({ posture: 'link', side: 'ours' });
    expect(hull('ton-emora', 0)).toBeUndefined();
    expect(hull('ton-emora', 0, neptune)).toMatchObject({ posture: 'silent', ordered: false, side: 'theirs' });
    fleetBook.emit('vigil', 'silent', epoch);
    expect(hull('vigil', 0)).toMatchObject({ posture: 'silent', ordered: true });
    // An order in the book for a hull that takes none changes nothing.
    fleetBook.emit('ton-emora', 'radar', epoch);
    fleetBook.emit('avendahl', 'silent', epoch);
    expect(hull('ton-emora', 0, neptune).posture).toBe('silent');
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
      // A line of sight has to clear the air as well as the ground.
      expect(picture.radius).toBe(earth + airKm.earth);
      for (const one of picture.all) {
        const others = picture.all.filter((other) => other.side !== one.side);
        const track = picture.held.get(one.id);
        const able = others.filter((other) => holds(other, one, picture.radius));
        expect(!!track).toBe(able.length > 0);
        if (!track) continue;
        const by = picture.all.find((other) => other.id === track.by)!;
        expect(by.side).not.toBe(one.side);
        expect(shadowed(by.at, one.at, picture.radius)).toBe(false);
        expect(track.range).toBeCloseTo(rangeOf(by.at, one.at), 6);
      }
    }
  });

  it('cannot lose a hull twenty kilometres long, unless the world hides her', () => {
    // She lies off Neptune. No hull of ours circles that world, so today
    // nothing there has her in sight and she reads NO TRACK.
    const picture = sensorPicture(sky(0), ringAt(0, neptune));
    const raider = picture.all.find((one) => one.id === 'ton-emora')!;
    expect(heatReach(raider)).toBeGreaterThan(200_000);
    const ours = picture.all.filter((one) => one.side === 'ours');
    const clear = ours.some((one) => !shadowed(one.at, raider.at, neptune.globe));
    expect(!!picture.held.get('ton-emora')).toBe(clear);
    expect(sensorTag(picture, raider)!.text).toBe(clear ? 'IR' : 'NO TRACK');
  });

  it('hides a silent escort that running on the link would give away', () => {
    // Vigil has followed Aurora out to Neptune and stands off Ton-Emora, further
    // from the world so it can hide neither: past where a silent frigate shows,
    // and well inside where one under way does.
    const vigil = hull('vigil', 0);
    const range = 2 * heatReach({ ...vigil, posture: 'silent' });
    expect(range).toBeLessThan(heatReach(vigil) / 4);
    const standOff = (elapsed: number) => {
      const raider = hull('ton-emora', elapsed, neptune).at;
      const out = 1 + range / Math.hypot(...raider);
      return raider.map((x) => x * out) as Vec3;
    };
    // A moment no other hull of the line is nearer to her than the platform.
    const at = Array.from({ length: 400 }, (_, i) => i * 250).find((elapsed) => {
      const post = standOff(elapsed);
      return seen(elapsed, neptune).every((one) => one.id === 'ton-emora' || rangeOf(one.at, post) > range);
    });
    expect(at).toBeDefined();
    // Without her the world's picture is the Jung line alone, and nothing has it in sight.
    const alone = sensorPicture(sky(at!), ringAt(at!, neptune));
    expect(alone.all.some((one) => one.side === 'ours')).toBe(false);
    expect(alone.held.get('ton-emora')).toBeUndefined();
    const { s, ring } = escorted(at!, standOff(at!));
    const before = sensorPicture(s, ring);
    const find = (picture: typeof before, id: string) => picture.all.find((one) => one.id === id)!;
    expect(find(before, 'vigil').side).toBe('ours');
    expect(rangeOf(find(before, 'vigil').at, find(before, 'ton-emora').at)).toBeCloseTo(range, 3);
    expect(before.held.get('vigil')).toMatchObject({ source: 'Heat', by: 'ton-emora' });
    expect(sensorTag(before, find(before, 'vigil'))!.text).toBe('HELD · IR');
    // And she has the platform by its heat.
    expect(before.held.get('ton-emora')).toMatchObject({ source: 'Heat', by: 'vigil' });
    expect(sensorTag(before, find(before, 'ton-emora'))!.text).toBe('IR');
    fleetBook.emit('vigil', 'silent', epoch);
    const after = sensorPicture(s, ring);
    expect(after.held.get('vigil')).toBeUndefined();
    expect(sensorTag(after, find(after, 'vigil'))).toBeUndefined();
    // Silence hides her and costs her nothing: heat needs no link.
    expect(after.held.get('ton-emora')).toMatchObject({ source: 'Heat', by: 'vigil' });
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
  const draw = (shown: { heat: boolean; signals: boolean }, focus?: string, world = home) => {
    const picture = sensorPicture(sky(0), ringAt(0, world));
    const marks = new Map<string, SensorMark>(picture.all.map((one) => [one.id, { ...project(one.at), size: 30 }]));
    const paper = canvas();
    drawSensors(paper.ctx, picture, shown, project, basis, marks, focus);
    return { ...paper, picture };
  };

  it('draws nothing with both layers off', () => {
    const { strokes, gradients } = draw({ heat: false, signals: false });
    expect(strokes).toEqual([]);
    expect(gradients).toEqual([]);
  });

  it('rings the hulls a captain decides about, each layer in its own ink', () => {
    const heat = draw({ heat: true, signals: false }, 'vigil');
    // Seven ships under your flag round Earth, all under way: each shows past the
    // edge of the chart, so none has a ring. Off Neptune, every hostile hull
    // whose reach fits the chart: 100 km to the pixel, and a ring is dropped
    // past 450 pixels. The raider's reach is wider than that.
    const deep = draw({ heat: true, signals: false }, undefined, neptune);
    const flagged = heat.picture.all.filter((one) => one.side === 'ours' && commandable(one.vessel));
    const fitting = deep.picture.all.filter((one) => one.side === 'theirs' && heatReach(one) < 45_000);
    expect(flagged).toHaveLength(7);
    expect(fitting.length).toBeGreaterThan(0);
    expect(deep.picture.all.some((one) => one.id === 'ton-emora')).toBe(true);
    expect(fitting.some((one) => one.id === 'ton-emora')).toBe(false);
    const cold = (lines: typeof heat.strokes) =>
      lines.filter((line) => line.color.startsWith('#ff9d5c') && line.dash[0] === 2);
    expect(cold(heat.strokes)).toHaveLength(0);
    expect(cold(deep.strokes)).toHaveLength(fitting.length);
    expect(heat.strokes.some((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toBe(false);
    // Every hull has a halo and nothing else is filled. No gradient runs backwards.
    expect(heat.gradients).toHaveLength(heat.picture.all.length);
    for (const [, , inner, , , outer] of heat.gradients) expect(outer).toBeGreaterThan(inner);
    const signals = draw({ heat: false, signals: true });
    expect(signals.strokes.filter((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toHaveLength(7);
    expect(signals.gradients).toEqual([]);
    fleetBook.emit('vigil', 'silent', epoch);
    // Silent, Vigil has a reach worth reading, and it is drawn.
    expect(cold(draw({ heat: true, signals: false }, 'vigil').strokes)).toHaveLength(1);
    fleetBook.emit('scout', 'radar', epoch);
    const ordered = draw({ heat: false, signals: true });
    expect(ordered.strokes.filter((line) => line.color.startsWith('#b8a6ff') && line.dash[0] === 6)).toHaveLength(5);
    expect(ordered.strokes.filter((line) => line.color.startsWith('#b8a6ff') && !line.dash.length)).toHaveLength(1);
  });

  it('tags the raider with the fleet’s track and your ships with hers', () => {
    // The raider lies off Neptune, and your ships and your allies round Earth.
    const deep = draw({ heat: true, signals: true }, undefined, neptune);
    const { text, picture } = draw({ heat: true, signals: true });
    // The chart writes each tag in its hull's name plate. The reaches write nothing.
    expect(text).toEqual([]);
    expect(deep.text).toEqual([]);
    const tags = deep.picture.all.flatMap((one) => sensorTag(deep.picture, one)?.text ?? []);
    expect(tags.some((tag) => tag === 'IR' || tag === 'NO TRACK')).toBe(true);
    // An ally the raider holds answers for herself.
    const allies = picture.all.filter((one) => one.side === 'ours' && one.vessel.authority === 'allied');
    expect(allies.length).toBeGreaterThan(0);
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
