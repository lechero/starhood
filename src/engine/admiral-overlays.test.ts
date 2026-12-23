import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { PD_RANGE } from '../lib/flight/defense';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { flagshipMark, fleetBearings } from './admiral-mark';
import { capitals, fleetKey } from './capitals';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { drawLocal, localFrame } from './ship-local';
import { drawProximity } from './ship-navigation';
import { OrbitalPorts } from './ship-ports';
import { mapHit } from './ship-rendezvous';
import { drawSolar, solarFrame } from './ship-solar';
import { drawRangeScope, tacticalContacts, tacticalProjection } from './ship-tactical';
import { SOLAR_FIT } from './ship-zoom';

function follow() {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const deck = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  return fleetObserver(
    deck,
    capitals.find((ship) => ship.hull === 'avendahl')!,
  )!;
}

// Record visible labels and opacity, leaving rasterisation to the browser.
function scope(clientWidth = 1200, clientHeight = 680) {
  const labels = new Map<string, number>();
  const stack: number[] = [];
  const noop = () => {};
  const ctx = {
    canvas: { clientWidth, clientHeight },
    globalAlpha: 1,
    save() {
      stack.push(this.globalAlpha);
    },
    restore() {
      this.globalAlpha = stack.pop()!;
    },
    fillText(text: string) {
      if (this.globalAlpha > 0) labels.set(text, this.globalAlpha);
    },
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s: string) => ({ width: s.length * 6 }),
    beginPath: noop,
    closePath: noop,
    lineTo: noop,
    moveTo: noop,
    arc: noop,
    ellipse: noop,
    stroke: noop,
    fill: noop,
    strokeText: noop,
    setLineDash: noop,
    fillRect: noop,
    strokeRect: noop,
    roundRect: noop,
    translate: noop,
    rotate: noop,
    clip: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, labels };
}

const options = { independent: true, reference: 'earth', tracks: false, vectors: false };
const dial = tacticalProjection(280, PD_RANGE, 0.4, 0, 0.6);

it.each([
  [1200, 680],
  [390, 422],
])('keeps a centred fighter label steady through camera rounding at %i × %i', (w, h) => {
  const { status } = follow();
  const { ctx } = scope(w, h);
  const id = 'craft/Eagle Bravo 1';
  const ink = { ...options, tactical: 1, navigation: 0 };
  const offsets = [0, Math.PI, 1, 4, 0.7, -0.5].map((a) => {
    const x = 1e-10 * Math.cos(a),
      y = 1e-10 * Math.sin(a);
    const mark = { id, name: 'Eagle Bravo 1', station: false, distance: '595 m', x, y };
    const hits = drawProximity(ctx, status, a, 0.3, [], true, [mark], false, ink);
    const label = hits.find((b) => b.id === id && b.w > 14)!;
    expect(hits).toContainEqual({ id, x, y, w: 14, h: 14 });
    expect(mapHit(hits, label.x, label.y)?.id).toBe(id);
    return [label.x - x, label.y - y];
  });
  for (const [x, y] of offsets) {
    expect(x).toBeCloseTo(offsets[0][0]);
    expect(y).toBeCloseTo(offsets[0][1]);
  }
});

it('nudges a callout around a passing marker and keeps its new position when the obstruction clears', () => {
  const { status } = follow();
  const { ctx } = scope();
  const mark = { id: 'craft/1', name: 'Eagle Alpha 1', station: false, distance: '653 m', x: 190, y: -70 };
  const ink = { ...options, tactical: 1, navigation: 0 };
  const draw = (tracks = [mark]) =>
    drawProximity(ctx, status, 0, 0, [], true, tracks, false, ink).find((b) => b.id === mark.id && b.w > 14)!;
  const first = draw();
  const passing = { ...mark, id: 'craft/2', name: 'Eagle Bravo 1', x: first.x, y: first.y + 29 };
  const moved = draw([mark, passing]);
  expect(passing.y - moved.y).toBeGreaterThanOrEqual(30);
  expect(Math.hypot(moved.x - first.x, moved.y - first.y)).toBeLessThan(12);
  mark.distance = '654 m';
  expect(draw()).toEqual(moved);
  expect(drawProximity(scope().ctx, status, 0, 0, [], true, [mark], false, ink)).toContainEqual(first);
  drawProximity(ctx, status, 0, 0, [], true, [], false, ink);
  expect(draw()).toEqual(first);
});

it('keeps fleet labels on the same side as their bearings cross the vertical axis', () => {
  const { ship, status } = follow();
  const { ctx } = scope();
  const key = fleetKey(ship);
  const target = tacticalContacts(dial, status).find((c) => c.kind === 'ship' && c.id !== key)!;
  const offsets = [-0.001, 0.001].map((delta) => {
    const view = tacticalProjection(230, PD_RANGE, dial.angle - target.p.bearing + delta, 0, dial.polar);
    const hits = fleetBearings(ctx, view, status, [], key).filter((hit) => hit.id === target.id);
    expect(hits).toHaveLength(2);
    return hits[1].x - hits[0].x;
  });
  expect(offsets[1]).toBeCloseTo(offsets[0]);
});

it('keeps the flagship callout clear of the corner without flipping back on a slight reversal', () => {
  const { ctx } = scope();
  const a = flagshipMark(ctx, { x: 373, y: -198 }, 24, true)!;
  const b = flagshipMark(ctx, { x: 371, y: -196 }, 24, true)!;
  expect(a.x + a.w / 2).toBeLessThan(600);
  expect(a.y - a.h / 2).toBeGreaterThan(-340);
  expect(b.x - a.x).toBe(-2);
  expect(b.y - a.y).toBe(2);
});

it('keeps a tactical rim label on its row through an edge-on tilt', () => {
  const { status } = follow();
  const { ctx } = scope();
  const mars = status.bodies.find((p) => p.body.id === 'mars')!;
  const s = { ...status, phase: 'parked' as const, orbit: null, bodies: [mars] };
  const bearing = tacticalContacts(dial, s)[0].p.bearing - dial.angle;
  const offsets = [-0.0001, 0.0001].map((tilt) => {
    const view = tacticalProjection(230, PD_RANGE, 0.3 - bearing, 0, Math.PI / 2 + tilt);
    const ink = { ...options, tactical: 0, navigation: 1 };
    ctx.globalAlpha = 1;
    const hits = drawRangeScope(ctx, view, s, [], true, ink, 0);
    const [mark, label] = hits.filter((h) => h.id === 'mars');
    expect(mapHit(hits, label.x, label.y)?.id).toBe('mars');
    return label.y - mark.y;
  });
  expect(Math.abs(offsets[0])).toBeGreaterThan(10);
  expect(Math.abs(offsets[1] - offsets[0])).toBeLessThan(1);
});

it('keeps solar labels attached when a world crosses the projected north axis', () => {
  const { status } = follow();
  const { ctx } = scope();
  const frame = solarFrame(status, 1200, 680, SOLAR_FIT, 0, false);
  const mars = frame.planets.find((p) => p.body.id === 'mars')!;
  const offsets = [-0.1, 0.1].map((x) => {
    const planets = [{ ...mars, x, y: -160, visible: true }];
    const hits = drawSolar(ctx, { ...frame, planets }, status, false, true, false, [], false);
    const [mark, label] = hits.filter((h) => h.id === 'mars');
    return label.x - mark.x;
  });
  expect(offsets[1]).toBeCloseTo(offsets[0]);
});

it('composes the hull compass and navigation bearings independently on a followed ship', () => {
  const { status } = follow();
  for (const tactical of [0, 1])
    for (const navigation of [0, 1]) {
      const { ctx, labels } = scope();
      drawProximity(ctx, status, dial.angle, dial.polar, [], true, [], false, { ...options, tactical, navigation });
      expect([...labels.keys()].some((s) => s.endsWith('°'))).toBe(!!tactical);
      expect(labels.has('Earth')).toBe(!!navigation);
      expect([...labels.keys()].some((s) => s.startsWith('Meridian'))).toBe(!!navigation);
    }
});

it('keeps ship and station pick targets on their own layers at weapon range', () => {
  const { ship, status } = follow();
  for (const tactical of [0, 1])
    for (const navigation of [0, 1]) {
      const { ctx, labels } = scope();
      const hits = drawRangeScope(
        ctx,
        dial,
        status,
        [],
        true,
        { ...options, tactical, navigation },
        0,
        undefined,
        fleetKey(ship),
      );
      expect(hits.some((h) => h.id.startsWith('fleet/'))).toBe(!!tactical);
      expect(hits.some((h) => h.id.startsWith('station/'))).toBe(!!navigation);
      expect(hits.some((h) => h.id === fleetKey(ship))).toBe(false);
      expect([...labels.keys()].some((s) => s.startsWith('PD'))).toBe(!!tactical);
    }
});

it('keeps the fleet visible while navigation fades and preserves the locked orbital projection', () => {
  const { ship, status } = follow();
  const frame = localFrame(status, 1200, 680, 1, dial.angle, 'earth', dial.polar, undefined, ship);
  expect(frame.resolved).toBe(true);
  for (const navigation of [1, 0.3, 0]) {
    const { ctx, labels } = scope();
    const hits = frame.view.paint(ctx, [], (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation }, blocked),
    );
    expect(hits.some((hit) => hit.id.startsWith('fleet/'))).toBe(true);
    expect([...labels.keys()].some((name) => capitals.some((c) => c.name === name) && labels.get(name) === 1)).toBe(
      true,
    );
    expect(frame.view.screen(frame.ship)).toMatchObject({ x: 0, y: 0 });
  }
});

it('retains pickable bearings for local contacts beyond the resolved station ring', () => {
  const { ship, status } = follow();
  const frame = localFrame(status, 1200, 680, 2, dial.angle, 'earth', dial.polar, undefined, ship);
  expect(frame.resolved).toBe(false);
  const { ctx } = scope(390, 422);
  const mobile = tacticalProjection(162, PD_RANGE, dial.angle, 0, dial.polar);
  const hits = fleetBearings(ctx, mobile, status, [], fleetKey(ship));
  expect(hits.some((h) => h.id === fleetKey(ship))).toBe(false);
  const label = hits.find((h) => h.id.startsWith('fleet/') && h.w > 16)!;
  expect(mapHit(hits, label.x, label.y)?.id).toBe(label.id);
});
