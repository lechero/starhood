import { expect, test } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { planCourse } from '../lib/flight/navigation';
import type { OrbitWatch, Report } from '../lib/flight/orbit-sensors';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { contactNote, fleetCallout, fleetCompass } from './admiral-fleet';
import { fleetKey } from './capitals';
import { Navigation } from './guidance';
import { courseAhead, plotBriefs } from './plot-brief';
import { drawLocal, localFrame } from './ship-local';
import { PLOT_LIMIT_KM } from './plot-ruler';
import { rangePlot } from './range-plot';
import { OrbitalPorts, type DeckStatus } from './ship-ports';

const [W, H] = [1440, 900];

/** A merchant captain's deck, in orbit or `part` of the way to the Moon. */
function deck(part?: number): DeckStatus {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  if (part !== undefined) {
    const course = planCourse(sim.gravity.layout.system, sim.order('moon', 1));
    sim.execute(course);
    sim.clock.elapsed = course.departure + part * (course.arrival - course.departure);
    sim.clock.paused = true;
    sim.sync();
  }
  return { ...new OrbitalPorts(J2000).snapshot(nav.snapshot()), merchantFleet: true };
}

/** What is on her plot of `km`, in one picture after another. */
function plotOf(s: DeckStatus, km = PLOT_LIMIT_KM, options: { picked?: string; past?: number; still?: boolean } = {}) {
  const briefs = plotBriefs();
  const plot = rangePlot(km, W, H, 0.7, 0.9);
  const offsets = new Map<string, { x: number; y: number }>();
  const draw = (status = s, picked = options.picked) =>
    fleetCompass(status, 'earth', W, H, 0.7, 0.9, offsets, [], [], undefined, undefined, false, false, plot, [], {
      past: options.past ?? 1,
      brief: (marks) => briefs.of(status, 'earth', marks, plot, { picked, room: 4, dt: 1 / 60, still: options.still }),
    });
  return { briefs, plot, draw };
}

test('a few contacts are written out, and every other ship keeps her mark and her name', () => {
  const s = deck();
  const { draw, plot } = plotOf(s);
  const marks = draw();
  const all = marks.flatMap((p) => [p.ship, ...p.brief!.others]).map(fleetKey);
  // No ship is lost: each has a mark, or is counted under one.
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBeGreaterThan(8);
  const strong = marks.filter((p) => p.brief!.weight === 1);
  expect(strong).toHaveLength(4);
  for (const p of marks) {
    const callout = fleetCallout(p, 1, undefined, undefined, plot);
    expect(!!callout.distance).toBe(p.brief!.weight > 0);
    expect(callout.name.startsWith(p.ship.name)).toBe(true);
    if (p.brief!.others.length) expect(callout.name).toMatch(/ \+\d+$/);
  }
});

test('the ships past the rim come in only once the hulls beside her are gone', () => {
  const s = deck();
  expect(plotOf(s, 60, { past: 0 }).draw().filter((p) => p.shown > 0)).toHaveLength(0);
  expect(plotOf(s, 60, { past: 1 }).draw().length).toBeGreaterThan(0);
});

test('a ship picked at the far side is written out, and the others make room by and by', () => {
  const s = deck();
  const { draw, briefs } = plotOf(s);
  const far = draw().filter((p) => p.brief!.weight === 0).at(-1)!;
  const key = fleetKey(far.ship);
  const first = draw(s, key).find((p) => fleetKey(p.ship) === key)!;
  expect(first.brief!.weight).toBeGreaterThan(0);
  expect(first.brief!.weight).toBeLessThan(1);
  expect(briefs.moving).toBe(true);
  for (let i = 0; i < 40; i++) draw(s, key);
  expect(briefs.moving).toBe(false);
  expect(draw(s, key).filter((p) => p.brief!.weight === 1)).toHaveLength(4);
});

test('a contact says how she was found, and who nobody vouches for is not known', () => {
  const plain = deck();
  const [near] = plotOf(plain).draw();
  const key = fleetKey(near.ship);
  const report = (source: Report['source'], via?: string) => ({
    ...plain,
    watch: { tracks: new Map([[key, { source, via, name: near.ship.name, range: near.km, kind: 'ship' }]]) } as unknown as OrbitWatch,
  });
  const callout = (s: DeckStatus) => {
    const { draw, plot } = plotOf(s);
    return fleetCallout(draw().find((p) => fleetKey(p.ship) === key)!, 1, undefined, undefined, plot).orbital!;
  };
  expect(callout(report('Infrared'))).toMatchObject({ standing: 'unknown', tag: { text: 'IR' } });
  expect(callout(report('Infrared', 'Atlas Exchange')).standing).not.toBe('unknown');
  // A broken ring is for who is known by her transponder alone.
  expect(callout(report('IFF')).ring!.dash).not.toEqual([]);
  expect(callout(report('Infrared')).ring!.dash).toEqual([]);
});

test('the note says what comes: a pass, or else closing or opening, and short on a phone', () => {
  const brief = { standing: 'neutral', closing: 1.24, weight: 1, others: [] } as const;
  const km = 8948;
  expect(contactNote({ km, brief: undefined })).toBe('8,948 km');
  expect(contactNote({ km, brief: { ...brief, others: [] } })).toBe('8,948 km · closing 1.24 km/s');
  expect(contactNote({ km, brief: { ...brief, others: [], closing: -0.5 } })).toBe('8,948 km · opening 0.50 km/s');
  expect(contactNote({ km, brief: { ...brief, others: [], closing: 0 } })).toBe('8,948 km · holding');
  const pass = { km: 900, seconds: 720 };
  expect(contactNote({ km, brief: { ...brief, others: [], pass } })).toBe('8,948 km · nearest 900 km in 12 min');
  expect(contactNote({ km, brief: { ...brief, others: [], pass } }, undefined, true)).toBe('8,948 km · 900 km in 12 min');
});

test('the course ahead begins at the ship and ends at the world she is bound for', () => {
  expect(courseAhead(deck(), 'earth')).toEqual([]);
  const s = deck(0.3);
  const course = courseAhead(s, 'earth');
  expect(course[0]).toEqual([0, 0, 0]);
  const moon = s.bodies.find(({ body }) => body.id === 'moon')!;
  const gap = Math.hypot(...course.at(-1)!);
  const range = Math.hypot(...moon.position.map((x, i) => x - s.state.position[i]));
  // The Moon moves on while she flies, so this is near to where the Moon is, and not there.
  expect(Math.abs(gap / range - 1)).toBeLessThan(0.4);
});

test('a ship the helm is pointed at has one name on the orbital chart, with what the helm says of her', () => {
  const s = deck();
  const frame = localFrame(s, W, H, 1, 0.7, 'earth', 0.9);
  const { ship, offset: at } = frame.fleet.find((p) => p.ship.name === 'Wayfarer')!;
  const written: string[] = [];
  const quiet = () => {};
  const ctx = new Proxy({ canvas: { clientWidth: W, clientHeight: H }, globalAlpha: 1 } as Record<string, unknown>, {
    get: (held, key: string) => key in held ? held[key]
      : key === 'measureText' ? (text: string) => ({ width: text.length * 6 })
      : key === 'fillText' ? (text: string) => void written.push(text)
      : key.startsWith('create') ? () => ({ addColorStop: quiet })
      : quiet,
  }) as unknown as CanvasRenderingContext2D;
  const helm = {
    host: 'earth', elapsed: s.state.elapsed, kind: 'orbit' as const,
    target: { to: fleetKey(ship), name: ship.name, at, ready: true, note: '11,480 km · closing 1.98 km/s' },
  };
  frame.view.paint(ctx, [], (blocked) => drawLocal(ctx, frame, s, {
    independent: true, reference: 'earth', tracks: false, vectors: false, tactical: 1, navigation: 1, helm,
  }, blocked));
  expect(written.filter((text) => text.startsWith('Wayfarer'))).toEqual(['Wayfarer · 11,480 km · closing 1.98 km/s']);
});
