import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { PD_RANGE } from '../lib/flight/defense';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { fleetBearings } from './admiral-mark';
import { capitals, fleetKey } from './capitals';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { drawLocal, localFrame } from './ship-local';
import { drawProximity } from './ship-navigation';
import { OrbitalPorts } from './ship-ports';
import { mapHit } from './ship-rendezvous';
import { drawRangeScope, tacticalProjection } from './ship-tactical';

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
