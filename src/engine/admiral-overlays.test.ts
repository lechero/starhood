import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import { PD_RANGE } from '../lib/flight/defense';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { closeSensorLayers, showSensorLayer } from '../lib/vessel/sensor-layers';
import { fleetCallout, fleetCompass, fleetMarkers } from './admiral-fleet';
import { flagshipBadge, flagshipMark, fleetBearings, rangeProbe, rangeScale } from './admiral-mark';
import { capitals, fleetKey } from './capitals';
import { ChartLayout, reserveTraffic } from './chart-layout';
import { Outskirts } from './chart-outskirts';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { drawLocal, localFrame, orbitScale } from './ship-local';
import { drawProximity } from './ship-navigation';
import { OrbitalPorts } from './ship-ports';
import { mapHit } from './ship-rendezvous';
import { drawSolar, solarFrame } from './ship-solar';
import { drawRangeScope, tacticalContacts, tacticalProjection } from './ship-tactical';
import { SOLAR_FIT, chartZoom } from './ship-zoom';
import { authorityFor, commandable, rosterFor } from './vessel-roster';

function flagship() {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

function follow() {
  const deck = flagship();
  return fleetObserver(
    deck,
    capitals.find((ship) => ship.hull === 'avendahl')!,
  )!;
}

// Record visible labels and opacity, leaving rasterisation to the browser.
function scope(clientWidth = 1200, clientHeight = 680) {
  const labels = new Map<string, number>();
  const plates: { x: number; y: number; w: number; h: number }[] = [];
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
    roundRect(x: number, y: number, w: number, h: number) {
      plates.push({ x, y, w, h });
    },
    translate: noop,
    rotate: noop,
    clip: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, labels, plates };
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

it('names each world past the chart’s range with its distance and how fast that changes', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  const outskirts = new Outskirts();
  outskirts.begin(1720, 788, [], 1 / 60, true);
  const zoom = chartZoom(scale, 0.36 * 149597870.7);
  const frame = localFrame(status, 1720, 788, zoom, dial.angle, 'earth', dial.polar, scale, { ...ship, outskirts });
  const { ctx, labels } = scope(1720, 788);
  const hits = frame.view.paint(ctx, [], (blocked) =>
    drawLocal(ctx, frame, status, { ...options, tactical: 0, navigation: 1 }, blocked),
  );
  const past = frame.planets.filter((p) => p.away && p.visible);
  expect(past.length).toBeGreaterThan(5);
  for (const p of past) {
    const distance = formatDistance(p.km / AU_KM).toUpperCase();
    const says = [...labels.keys()].find((text) => text.startsWith(distance + ' · '));
    expect(labels.has(p.body.name), p.body.id).toBe(true);
    if (says) expect(says).toMatch(p.rate < 0 ? / · CLOSING [\d.]+ KM\/S$/ : / · OPENING [\d.]+ KM\/S$/);
    expect(hits.some((hit) => hit.id.endsWith(p.body.id))).toBe(true);
  }
  expect([...labels.keys()].filter((text) => / · (CLOSING|OPENING) /.test(text)).length).toBeGreaterThan(5);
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

it('rings the followed ship with round ranges that grow with the zoom and keep clear of every marker', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  const drawn = (km: number) => {
    const frame = localFrame(status, 1200, 680, chartZoom(scale, km), dial.angle, 'earth', dial.polar, scale, ship);
    const { ctx, labels } = scope();
    const boxes = rangeScale(ctx, frame, []);
    return { frame, boxes, labels };
  };
  const seen = new Set<string>();
  for (const km of [660, 1410, 3013, scale.stations / 3, scale.stations]) {
    const { frame, boxes, labels } = drawn(km);
    expect(boxes.length, km + ' km').toBeGreaterThanOrEqual(2);
    expect(labels.size).toBe(boxes.length);
    for (const [text, alpha] of labels) {
      seen.add(text);
      // 1, 2 or 5 of a decade, far enough out to clear her own marker.
      expect(text).toMatch(/^[125](0|,0{3})* km$/);
      const range = Number(text.replace(/[^\d]/g, ''));
      expect((range * frame.radius) / frame.reach).toBeGreaterThan(frame.size * 0.66 + 12);
      expect(alpha).toBeGreaterThanOrEqual(0.5);
    }
    for (const box of boxes) {
      for (const p of frame.fleet)
        expect(Math.abs(box.x - p.x) < (box.w + p.size) / 2 && Math.abs(box.y - p.y) < (box.h + p.size) / 2).toBe(false);
      expect(Math.abs(box.x - frame.view.centre.x)).toBeLessThan(600);
      expect(Math.abs(box.y - frame.view.centre.y)).toBeLessThan(340);
    }
  }
  // Closing in trades far rings for near ones, so every notch reads a distance.
  expect(seen.has('500 km')).toBe(true);
  expect(seen.has('20,000 km')).toBe(true);
  expect([...drawn(660).labels.keys()]).not.toContain('20,000 km');
  // A figure gives way to whatever already holds its place.
  const { frame } = drawn(scale.stations);
  const open = rangeScale(scope().ctx, frame, []);
  const held = rangeScale(scope().ctx, frame, [{ ...open[0], w: 60, h: 30 }]);
  expect(held.some((box) => box.x === open[0].x && box.y === open[0].y)).toBe(false);
  // The interplanetary chart is not measured from her.
  const wide = localFrame(status, 1200, 680, 3, dial.angle, 'earth', dial.polar, scale, ship);
  expect(rangeScale(scope().ctx, wide, [])).toEqual([]);
});

it('reads range and bearing from the followed ship to a hull, a station or a point of open space', () => {
  const { ship, status } = follow();
  const frame = localFrame(status, 1200, 680, 1, dial.angle, 'earth', dial.polar, undefined, ship);
  const { ctx, labels } = scope();
  const apart = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);
  const own = frame.ship;
  const contact = frame.fleet.find((p) => apart(p, own) > 80)!;
  const onHull = rangeProbe(ctx, frame, { x: contact.x + 3, y: contact.y - 2 })!;
  expect(onHull.target).toBe(contact.ship.name);
  expect(onHull.km).toBeCloseTo(contact.km, 6);
  expect(onHull.text).toMatch(/^[\d,]+ km {2}\d{3}°$/);
  expect(labels.has(onHull.text)).toBe(true);
  const ports = frame.facilities.map((site) => ({ ...frame.project(site.offset), site }));
  const port = ports.find((p) => apart(p, own) > 80 && frame.fleet.every((hull) => apart(hull, p) > hull.size))!;
  const onPort = rangeProbe(ctx, frame, port)!;
  expect(onPort.target).toBe(port.site.port.name);
  expect(onPort.km).toBeCloseTo(norm(subtract(port.site.offset, frame.offset)), 6);
  // Open space is read in the plane the fleet circles in.
  const [along, across] = [frame.ring.slots[0], frame.ring.slots[2]];
  const places = [1.5, 2.3].flatMap((radii) =>
    [0.4, 1.3, 2.2, 3.1, 4, 4.9, 5.8].map(
      (turn) => along.map((x, i) => radii * (x * Math.cos(turn) + across[i] * Math.sin(turn))) as typeof along,
    ),
  );
  const place = places.find((at) => {
    const p = frame.project(at);
    return apart(p, own) > 80 && frame.fleet.every((hull) => apart(hull, p) > hull.size) && ports.every((q) => apart(q, p) > 24);
  })!;
  const onSpace = rangeProbe(ctx, frame, frame.project(place))!;
  expect(onSpace.target).toBeUndefined();
  expect(onSpace.km).toBeCloseTo(norm(subtract(place, frame.offset)), 4);
  for (let i = 0; i < 3; i++) expect(frame.planeAt(frame.project(place))![i]).toBeCloseTo(place[i], 4);
  // Her own marker has no range to read.
  expect(rangeProbe(ctx, frame, own)).toBeUndefined();
});

it('writes each sensor tag in its hull’s own name plate and none without the layers', () => {
  const { ship, status } = follow();
  const frame = localFrame(status, 1200, 680, 1, dial.angle, 'earth', dial.polar, undefined, ship);
  const tags = ['IR', 'SIG', 'RADAR', 'NO TRACK', 'HELD · IR', 'HELD · SIG', 'HELD · RADAR'];
  const draw = () => {
    const { ctx, labels } = scope();
    const hits = frame.view.paint(ctx, [], (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
    );
    return { hits, texts: [...labels.keys()] };
  };
  const plain = draw();
  expect(plain.texts.filter((text) => tags.includes(text))).toEqual([]);
  showSensorLayer('heat', true);
  showSensorLayer('signals', true);
  try {
    const { hits, texts } = draw();
    const written = texts.filter((text) => tags.includes(text));
    expect(written.length).toBeGreaterThan(0);
    // A name plate is a second, wider pick target on its hull. A tag only
    // ever rides in one, so there are no more kinds of tag than plates.
    const plates = frame.fleet.filter((p) => hits.filter((hit) => hit.id === fleetKey(p.ship)).length > 1);
    expect(plates.length).toBeGreaterThan(0);
    expect(written.length).toBeLessThanOrEqual(plates.length);
    // Names take their places in order of who matters: every marker first,
    // then the plates of your own ships, the other side's and the rest.
    const roster = new Map(rosterFor('earth').map((vessel) => [vessel.id as string, vessel]));
    const rank = (hull: string) => {
      const vessel = roster.get(hull)!;
      return commandable(vessel) ? 1 : vessel.authority === 'hostile' ? 2 : 3;
    };
    const marked = new Set<string>();
    const order: number[] = [];
    for (const hit of hits.filter((one) => one.id.startsWith('fleet/')))
      if (marked.has(hit.id)) order.push(rank(hit.id.slice(6)));
      else marked.add(hit.id);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(new Set(order).size).toBeGreaterThan(1);
  } finally {
    closeSensorLayers();
  }
});

it('shrinks a hull away at the edge of the clear chart and keeps every name inside it', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  const [width, height] = [1200, 680];
  const fade = { left: 44, top: 40, right: 0, bottom: 40 };
  const chart = (focus: object) =>
    localFrame(status, width, height, chartZoom(scale, 9040), dial.angle, 'earth', dial.polar, scale, focus);
  const frame = chart({ ...ship, fade });
  expect(frame.clear).toEqual({ left: 44 - width / 2, right: width / 2, top: 40 - height / 2, bottom: height / 2 - 40 });
  const { centre } = frame.view;
  const { clear } = frame;
  const whole = Math.max(...frame.fleet.map((p) => p.size));
  const inside = (p: { x: number; y: number }) =>
    Math.min(p.x - centre.x - clear.left, clear.right - p.x + centre.x, p.y - centre.y - clear.top, clear.bottom - p.y + centre.y);
  // Whole while she is on the clear chart, gone once her marker is past its edge.
  const kept = frame.fleet.filter((p) => inside(p) >= 0);
  const gone = frame.fleet.filter((p) => inside(p) <= -whole * 0.6);
  expect(kept.length).toBeGreaterThan(0);
  expect(gone.length).toBeGreaterThan(0);
  for (const p of kept) expect(p.size).toBe(whole);
  for (const p of gone) expect(p.size).toBe(0);
  for (const p of frame.fleet) {
    expect(p.size).toBeCloseTo(whole * p.shown, 9);
    if (!kept.includes(p) && !gone.includes(p)) expect(p.shown).toBeCloseTo(1 + inside(p) / (whole * 0.6), 9);
  }
  // The same hulls with no faded band keep their size up to the edge itself.
  const plain = chart(ship);
  expect(plain.clear).toEqual({ left: -width / 2, right: width / 2, top: -height / 2, bottom: height / 2 });
  for (const [i, p] of frame.fleet.entries()) expect(plain.fleet[i].size).toBeGreaterThanOrEqual(p.size);
  // A hull that is gone has no marker to pick and no name. Every name that is
  // written sits on the clear part of the chart.
  const { ctx, plates, labels } = scope(width, height);
  const hits = frame.view.paint(ctx, [], (blocked) =>
    drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
  );
  for (const p of gone) {
    expect(hits.some((hit) => hit.id === fleetKey(p.ship))).toBe(false);
    expect([...labels.keys()].some((text) => text.startsWith(p.ship.name))).toBe(false);
  }
  for (const p of kept) expect(hits.some((hit) => hit.id === fleetKey(p.ship))).toBe(true);
  expect(plates.length).toBeGreaterThan(kept.length);
  for (const plate of plates) {
    expect(plate.x - centre.x).toBeGreaterThanOrEqual(clear.left);
    expect(plate.x + plate.w - centre.x).toBeLessThanOrEqual(clear.right);
    expect(plate.y - centre.y).toBeGreaterThanOrEqual(clear.top);
    expect(plate.y + plate.h - centre.y).toBeLessThanOrEqual(clear.bottom);
  }
  // A range figure keeps to it as well.
  const figures = frame.view.paint(scope(width, height).ctx, [], () =>
    rangeScale(scope(width, height).ctx, frame, []).map((box, i) => ({ id: String(i), ...box })),
  );
  expect(figures.length).toBeGreaterThan(0);
  for (const box of figures) {
    expect(box.x - box.w / 2).toBeGreaterThan(clear.left);
    expect(box.y - box.h / 2).toBeGreaterThan(clear.top);
    expect(box.y + box.h / 2).toBeLessThan(clear.bottom);
  }
});

const earthFleet = capitals.filter((ship) => ship.id === 'earth');
const overviewSizes = [
  [320, 398],
  [390, 604],
  [844, 273],
  [1360, 608],
];

function overviewFocus(w: number, h: number) {
  const hullSize = w > 900 ? 84 : 56;
  const controls = [
    flagshipBadge({ x: 0, y: 0 }, hullSize),
    { x: w / 2 - 30, y: 20, w: 44, h: 310 },
    { x: w / 2 - 85, y: 20, w: 64, h: 225 },
    { x: 0, y: 20 - h / 2, w: 286, h: 32 },
  ];
  const outskirts = new Outskirts();
  outskirts.begin(w, h, controls, 1 / 60, true);
  return { controls, outskirts, layout: new ChartLayout(), hullSize };
}

function checkPlates(plates: ReturnType<typeof scope>['plates'], markers: { x: number; y: number; size: number }[]) {
  expect(plates.length).toBeGreaterThan(1);
  for (const [i, a] of plates.entries()) {
    for (const b of plates.slice(0, i))
      expect(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h).toBe(true);
    for (const p of markers) {
      const dx = Math.max(a.x - p.x, p.x - a.x - a.w, 0);
      const dy = Math.max(a.y - p.y, p.y - a.y - a.h, 0);
      expect(Math.hypot(dx, dy)).toBeGreaterThan(p.size * 0.5);
    }
  }
}

it.each(overviewSizes)('keeps command ships and their names selectable around Fleet at %i × %i', (w, h) => {
  const status = flagship();
  const focus = overviewFocus(w, h);
  const ships = earthFleet.filter((ship) => authorityFor(ship) === 'command');
  const yard = { x: -18, y: -56, w: 118, h: 90 };
  focus.controls.push(yard);
  const layout = new ChartLayout();
  for (const polar of [0.4, 1.3, Math.PI / 2]) {
    const contacts = fleetCompass(status, 'earth', w, h, 0.8, polar, layout, focus.controls, []);
    expect(contacts).toHaveLength(ships.length);
    const { ctx, plates } = scope(w, h);
    const hits = drawProximity(
      ctx,
      status,
      0.8,
      polar,
      focus.controls,
      true,
      contacts.map((p) => fleetCallout(p)),
      false,
      { ...options, tactical: 1, navigation: 0 },
      32,
    );
    for (const [i, a] of contacts.entries()) {
      expect(mapHit(hits, a.x, a.y)?.id).toBe(fleetKey(a.ship));
      for (const b of contacts.slice(0, i))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.size + b.size) / 2);
      for (const b of focus.controls)
        expect(Math.abs(a.x - b.x) > (a.size + b.w) / 2 || Math.abs(a.y - b.y) > (a.size + b.h) / 2).toBe(true);
    }
    for (const hit of hits) expect(mapHit(hits, hit.x, hit.y)?.id).toBe(hit.id);
    checkPlates(plates, contacts);
    for (const { x, y, w, h } of plates) {
      expect(Math.abs(x + w / 2 - yard.x) >= (w + yard.w) / 2 || Math.abs(y + h / 2 - yard.y) >= (h + yard.h) / 2).toBe(true);
    }
  }
});

it('carries each command hull once from its compass bearing to its Orbit slot', () => {
  const s = flagship();
  const focus = overviewFocus(390, 604);
  const frame = localFrame(s, 390, 604, 1, 0.8, 'earth', 0.6, undefined, focus);
  const compass = (followed?: string, alongside?: string) =>
    fleetCompass(s, 'earth', 390, 604, 0.8, 0.6, new ChartLayout(), focus.controls, [], followed, alongside);
  const [a, b] = compass();
  expect(compass(a.key, b.key).map((p) => p.key)).not.toContain(a.key);
  expect(compass(a.key, b.key).map((p) => p.key)).not.toContain(b.key);
  const end = frame.fleet.find((p) => p.ship.hull === a.key)!;
  expect(a.km).toBeCloseTo(end.km);
  const x = end.x - frame.ship.x;
  const y = end.y - frame.ship.y;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const { fleet } = fleetMarkers(compass(), frame, 1 - t, t);
    expect(new Set(fleet.map((p) => p.ship.hull)).size).toBe(fleet.length);
    const hull = fleet.find((p) => p.ship.hull === a.key)!;
    expect(hull.size).toBeCloseTo(a.size * (1 - t) + end.size * t);
    if (t === 0) expect(hull).toMatchObject({ x: a.x, y: a.y });
    if (t === 1) {
      expect(hull.x).toBeCloseTo(x);
      expect(hull.y).toBeCloseTo(y);
      expect(fleet).toHaveLength(frame.fleet.length);
    }
    if (t > 0 && t < 1) expect(Math.hypot(hull.x - a.x, hull.y - a.y)).toBeLessThan(Math.hypot(x - a.x, y - a.y));
  }
});

it.each(overviewSizes)('separates Orbit hulls, labels and tap targets at %i × %i even edge-on', (w, h) => {
  const status = flagship();
  const focus = overviewFocus(w, h);
  for (const polar of [0.4, 1.3, Math.PI / 2]) {
    const frame = localFrame(status, w, h, 1, 0.8, 'earth', polar, undefined, focus);
    expect(frame.resolve).toBeCloseTo(1);
    const { ctx, plates } = scope(w, h);
    const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
    );
    const ships = frame.fleet.filter((p) => p.shown > 0.2);
    expect(ships).toHaveLength(earthFleet.length);
    for (const [i, a] of ships.entries()) {
      expect(a.fix).toEqual(frame.project(a.offset));
      const { x, y } = frame.view.screen(a);
      expect(mapHit(hits, x, y)?.id).toBe(fleetKey(a.ship));
      expect(Math.hypot(x, y)).toBeGreaterThan((a.size + frame.size) / 2);
      for (const b of ships.slice(0, i))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.58 * (a.size + b.size) + 3);
      for (const b of focus.controls)
        expect(Math.abs(x - b.x) > (a.size + b.w) / 2 || Math.abs(y - b.y) > (a.size + b.h) / 2).toBe(true);
    }
    checkPlates(plates, [...ships, { ...frame.ship, size: frame.size }]);
  }
});

it.each(overviewSizes)('offers a pickable fleet count in Sol without covering the inner worlds at %i × %i', (w, h) => {
  const status = flagship();
  const focus = overviewFocus(w, h);
  for (const polar of [0.4, 1.3, Math.PI / 2]) {
    const frame = solarFrame(status, w, h, 34 * AU_KM, 0.8, true, polar, focus);
    const { ctx, plates, labels } = scope(w, h);
    const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
      drawSolar(ctx, frame, status, false, true, false, blocked, false),
    );
    const fleet = hits.find((p) => p.id === 'fleet-at/earth')!;
    expect(fleet).toBeDefined();
    expect(mapHit(hits, fleet.x, fleet.y)?.id).toBe('fleet-at/earth');
    expect(labels.has('Earth orbit')).toBe(true);
    expect([...labels.keys()].some((s) => s.startsWith(earthFleet.length + ' ships'))).toBe(true);
    const worlds = [...frame.planets, { ...frame.sun, size: frame.sunSize }];
    for (const [i, a] of worlds.entries()) {
      expect(Math.hypot(a.x - frame.ship.x, a.y - frame.ship.y)).toBeGreaterThan(a.size + frame.size / 2);
      for (const b of worlds.slice(0, i))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.size + b.size + 5);
    }
    checkPlates(plates, [...worlds, { ...frame.ship, size: frame.size }]);
  }
});

it('keeps the Sol fleet counts in sync when Vigil leaves Earth or is lost', () => {
  const status = flagship();
  const focus = overviewFocus(390, 604);
  const ships = (impact: string | null) => {
    const moved = { ...status, escortHost: 'moon', escortFix: { ...status.state, impact } };
    const chart = solarFrame(moved, 390, 604, 34 * AU_KM, 0.8, false, 0.4, focus);
    return chart.planets.filter((p) => p.ships).map((p) => [p.body.id, p.ships]);
  };
  const remaining = earthFleet.length - 1;
  expect(ships(null)).toEqual([
    ['earth', remaining],
    ['moon', 1],
  ]);
  expect(ships('moon')).toEqual([['earth', remaining]]);
});

it('compresses the outer system without changing distances inside 1 AU or moving the flight fix', () => {
  const status = flagship();
  const frame = solarFrame(status, 390, 604, 34 * AU_KM, 0, true, 0, overviewFocus(390, 604));
  const radius = (au: number) => frame.project([au * AU_KM, 0, 0]).x;
  expect(radius(34)).toBeCloseTo(frame.radius);
  expect(radius(0.5)).toBeCloseTo(radius(1) / 2);
  expect(radius(1)).toBeGreaterThan(frame.radius / 5);
  expect(radius(30)).toBeGreaterThan(radius(20));
  expect(frame.fix).toEqual(frame.project(status.state.position));
  for (const p of frame.planets) {
    const position = status.bodies.find((body) => body.body.id === p.body.id)!.position;
    expect(p.au).toBeCloseTo(norm(position) / AU_KM);
    expect(p.fix).toEqual(frame.project(position));
  }
});

it('protects fleet markers and visible traffic from later glyphs', () => {
  const blocked = [{ x: 0, y: 0, w: 42, h: 42 }];
  const reserve = reserveTraffic(blocked);
  expect(reserve({ x: 24, y: 0 })).toBe(false);
  expect(reserve({ x: 40, y: 0 })).toBe(true);
  expect(reserve({ x: 44, y: 4 })).toBe(false);
  expect(blocked).toHaveLength(2);
});
