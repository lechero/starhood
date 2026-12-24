import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FlightSimulation } from '../lib/flight/simulation';
import { frontiers, zones } from '../lib/vessel/security';
import { livingSol } from '../lib/world/system';
import { Navigation } from './guidance';
import { drawSecurity, standingInk, type WatchedWorld } from './security-chart';
import { drawSolar, solarFrame } from './ship-solar';

// Records what a frame asks of the canvas. Rasterisation is the browser's.
function ink(clientWidth = 1200, clientHeight = 680) {
  const text: string[] = [];
  const dashes: number[][] = [];
  const strokes: string[] = [];
  const arcs: number[] = [];
  const noop = () => {};
  const ctx = {
    canvas: { clientWidth, clientHeight },
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    arc: (_x: number, _y: number, r: number) => arcs.push(r),
    rect: noop,
    roundRect: noop,
    moveTo: noop,
    lineTo: noop,
    fillRect: noop,
    stroke() {
      strokes.push(String(this.strokeStyle));
    },
    fill: noop,
    fillText: (s: string) => text.push(s),
    setLineDash: (dash: number[]) => dashes.push(dash),
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s: string) => ({ width: s.length * 6 }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, text, dashes, strokes, arcs };
}

// A plan of the ecliptic, the Sun at the middle of the page.
const plan =
  (pixelsPerAu: number) =>
  ([x, y]: Vec3) => ({ x: (x / AU_KM) * pixelsPerAu, y: (-y / AU_KM) * pixelsPerAu });
const within = (half: number) => (p: { x: number; y: number }) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= half;
const world = (id: string, x: number, muster: WatchedWorld['muster']): WatchedWorld => ({
  id,
  p: { x, y: 0 },
  size: 6,
  muster,
});

it('rings every zone on a chart of the whole system and names each ring', () => {
  const page = ink();
  const names: [string, string, number][] = [];
  drawSecurity(page.ctx, plan(10), within(400), []).names((p, _gap, name, color) =>
    names.push([name, color, Math.round(-p.y)]),
  );
  // One stroke a ring, each in the ink of the space it warns of.
  expect(page.strokes).toEqual(frontiers.map((edge) => edge.ink + '6b'));
  // Each name stands at the top of its ring: its radius in AU, ten pixels an AU.
  expect(names).toEqual([
    ['Patrol limit', zones.core.ink, 19],
    ['Raider waters', zones.reaches.ink, 45],
    ['Jung picket line', zones.deep.ink, 140],
  ]);
});

it('names no ring the chart is too close in to show', () => {
  // 300 pixels an AU and a page 400 across: only the patrol limit crosses it.
  const names: string[] = [];
  const page = ink();
  drawSecurity(page.ctx, plan(300), within(600), []).names((_p, _gap, name) => names.push(name));
  expect(names).toEqual(['Patrol limit']);
  // A ring that is off the page is not drawn in pieces across it.
  const far = ink();
  const none: string[] = [];
  drawSecurity(far.ctx, plan(4000), within(600), []).names((_p, _gap, name) => none.push(name));
  expect(none).toEqual([]);
});

it('marks the worlds to be wary of and leaves a policed one alone', () => {
  const page = ink();
  const watched = drawSecurity(page.ctx, plan(10), within(400), [
    world('earth', 10, { police: 5 }),
    world('mercury', 4, {}),
    world('jupiter', 52, { police: 1, pirate: 2 }),
    world('saturn', 95, { pirate: 3 }),
    world('neptune', 300, { hostile: 13 }),
    // Off the page: she is spoken for, and nothing is drawn round her.
    world('uranus', 900, { hostile: 1 }),
  ]);
  expect([...watched.lines]).toEqual([
    ['jupiter', { text: 'Contested · 2 raiders', color: standingInk.contested }],
    ['saturn', { text: 'Lawless · 3 raiders', color: standingInk.lawless }],
    ['neptune', { text: 'Jung · 13 hulls', color: standingInk.hostile }],
    ['uranus', { text: 'Jung · 1 hull', color: standingInk.hostile }],
  ]);
  // A broken ring round each marked world on the page, clear of her disc.
  expect(page.arcs).toEqual([15, 15, 15]);
  expect(page.strokes.slice(frontiers.length)).toEqual(
    [standingInk.contested, standingInk.lawless, standingInk.hostile].map((color) => color + 'd0'),
  );
});

it('writes the watch on the solar chart only when it is asked for', () => {
  const s = new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, 'moon', true).snapshot();
  const frame = solarFrame(s, 1200, 680, 34 * AU_KM, 0, false);
  const draw = (watch: boolean) => {
    const page = ink();
    drawSolar(page.ctx, frame, s, false, true, false, [], false, undefined, undefined, watch);
    return page.text;
  };
  const plain = draw(false);
  expect(plain.some((line) => /Jung|raider|Patrol limit/.test(line))).toBe(false);
  const watched = draw(true);
  // With no traffic to count, the chart still knows the hulls that hold an orbit.
  expect(watched).toContain('Jung · 13 hulls');
  expect(watched).toContain('Jung · 4 hulls');
  expect(watched).toContain('Jung picket line');
  // Every world keeps its name.
  for (const name of ['Neptune', 'Uranus', 'Saturn', 'Jupiter']) expect(watched).toContain(name);
});
