import { expect, it } from 'vitest';
import { AU_KM, J2000, SECONDS_PER_DAY } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { formatDistance } from '../lib/astro/format';
import { PD_RANGE } from '../lib/flight/defense';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { norm, planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { closeSensorLayers, showSensorLayer } from '../lib/vessel/sensor-layers';
import { fleetCallout, fleetCompass, fleetMarkers } from './admiral-fleet';
import {
  flagshipBadge,
  flagshipMark,
  fleetBearings,
  orbitalRanges,
  rangeInk,
  rangeProbe,
  rangeScale,
} from './admiral-mark';
import { ADMIRAL_THEATER } from './admiral-zoom';
import { DETAIL_PX } from './capital-markers';
import { facilityKey } from './facilities';
import { capitals, fleetFor, fleetKey, fleetPositions, type Hull } from './capitals';
import { pickShip } from './admiral-pick';
import { reserveTraffic } from './chart-layout';
import { edgeMarks } from './chart-outskirts';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { Harbour } from './harbour';
import { MARKED_RING, atWorld, drawLocal, localFrame, orbitScale } from './ship-local';
import { drawProximity } from './ship-navigation';
import { OrbitalPorts } from './ship-ports';
import { mapHit } from './ship-rendezvous';
import { drawSolar, solarFrame } from './ship-solar';
import { drawRangeScope, rings, tacticalContacts, tacticalProjection } from './ship-tactical';
import { LOCAL_SYSTEM, SOLAR_FIT, chartZoom } from './ship-zoom';
import { authorityFor, commandable, rosterFor } from './vessel-roster';
import { beltSite } from '../lib/flight/ship-belt';

function flagship() {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

// Aurora on her way from Earth to the Moon, `part` of the way through the flight.
function underWay(part: number) {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const course = planCourse(sim.gravity.layout.system, sim.order('moon', 1));
  sim.execute(course);
  sim.clock.elapsed = course.departure + part * (course.arrival - course.departure);
  sim.clock.paused = true;
  sim.sync();
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

// The deck as a hull of the fleet sees it, round the world she circles.
function follow(hull: Hull = 'avendahl') {
  const deck = flagship();
  return fleetObserver(
    deck,
    capitals.find((ship) => ship.hull === hull)!,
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
    createLinearGradient: () => ({ addColorStop: noop }),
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
    scale: noop,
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

it('counts the ships docked at each station of the orbit and leaves empty ones without a number', () => {
  const { ship, status } = follow();
  const frame = localFrame(status, 1200, 680, 1, dial.angle, 'earth', dial.polar, undefined, ship);
  const keys = frame.facilities.map(({ port }) => facilityKey(port));
  const [busy] = keys;
  const draw = (docked?: (station: string) => number) => {
    const { ctx, labels } = scope();
    const hits = frame.view.paint(ctx, [], (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1, docked }, blocked),
    );
    return { hits, labels };
  };
  const badge = (hits: ReturnType<typeof draw>['hits']) => hits.filter((hit) => hit.w === 15 && hit.h === 15);
  expect(badge(draw().hits)).toEqual([]);
  expect(badge(draw(() => 0).hits)).toEqual([]);
  // A press on the number picks the station it belongs to.
  const { hits, labels } = draw((station) => (station === busy ? 87 : 0));
  expect(badge(hits).map((hit) => hit.id)).toEqual([busy]);
  expect(labels.has('87')).toBe(true);
});

it('names each world past the chart’s range with its distance and how fast that changes', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  const zoom = chartZoom(scale, 0.36 * 149597870.7);
  const frame = localFrame(status, 1720, 788, zoom, dial.angle, 'earth', dial.polar, scale, { ...ship, admiral: true });
  const { ctx, labels } = scope(1720, 788);
  const hits = frame.view.paint(ctx, [], (blocked) =>
    drawLocal(ctx, frame, status, { ...options, tactical: 0, navigation: 1 }, blocked),
  );
  const past = frame.planets.filter((p) => p.away && p.body.id !== 'earth');
  const marked = frame.beyond.flatMap((mark) => mark.members.map((p) => p.id));
  expect(past.length).toBeGreaterThan(5);
  for (const p of past) {
    // On the view, or marked at its edge. A mark shared by two names the first.
    expect(p.visible, p.body.id).toBe(!marked.includes(p.body.id));
    expect(hits.some((hit) => hit.id.endsWith(p.body.id))).toBe(true);
    if (!p.visible && !frame.beyond.some((mark) => mark.members[0].id === p.body.id)) continue;
    const distance = formatDistance(p.km / AU_KM).toUpperCase();
    const says = [...labels.keys()].find((text) => text.startsWith(distance + ' · '));
    expect([...labels.keys()].some((text) => text.startsWith(p.body.name)), p.body.id).toBe(true);
    if (says) expect(says).toMatch(p.rate < 0 ? / · CLOSING [\d.]+ KM\/S$/ : / · OPENING [\d.]+ KM\/S$/);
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

it('draws each of her range rings on the Admiral chart as a zoom out brings it into view, and names it', () => {
  const status = flagship();
  const scale = orbitScale(status, 'earth');
  const focus = { admiral: true, hullSize: 44, name: 'Aurora' };
  type Room = { x: number; y: number; w: number; h: number };
  const drawn = (km: number, width = 1200, height = 680, blocked: Room[] = [], deck = status) => {
    const zoom = chartZoom(scale, km);
    const frame = localFrame(deck, width, height, zoom, dial.angle, 'earth', dial.polar, scale, focus);
    const { ctx, labels } = scope(width, height);
    let strokes = 0;
    ctx.stroke = () => void strokes++;
    const boxes = orbitalRanges(ctx, frame, deck, blocked);
    return { frame, ctx, boxes, names: [...labels.keys()], strokes: () => strokes };
  };
  const named = (short: string) =>
    short + ' ' + rings.find((ring) => ring.short === short)!.km.toLocaleString('en-US') + ' km';
  const touching = (a: Room, b: Room) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  // The flight scene ends at the theater. Just past it none of them reaches the chart yet.
  expect(drawn(1.5 * ADMIRAL_THEATER).names).toEqual([]);
  for (const [width, height] of [
    [1200, 680],
    [390, 422],
  ])
    for (const [km, shorts] of [
      [scale.stations / 9, ['PD']],
      [scale.stations / 3, ['PD']],
      [60_000, ['Railguns', 'Passive']],
      [scale.system, ['Missiles']],
      [3_000_000, ['Pulse']],
    ] as const) {
      const { frame, ctx, boxes, names } = drawn(km, width, height);
      const at = `${Math.round(km)} km on ${width} × ${height}`;
      expect(names, at).toEqual(expect.arrayContaining(shorts.map(named)));
      // No other name is written, and each has its own room.
      expect(names.every((name) => rings.some((ring) => name === named(ring.short)))).toBe(true);
      expect(boxes.length).toBe(names.length);
      const { centre } = frame.view;
      for (const box of boxes) {
        // On the part of the chart that is clear to read, and off every hull.
        expect(Math.abs(box.x - centre.x) + box.w / 2, at).toBeLessThan(width / 2);
        expect(Math.abs(box.y - centre.y) + box.h / 2, at).toBeLessThan(height / 2);
        for (const p of frame.fleet) expect(touching(box, { x: p.x, y: p.y, w: p.size, h: p.size }), at).toBe(false);
      }
      // The round ranges write their figures round the names.
      for (const figure of rangeScale(ctx, frame, boxes))
        for (const box of boxes) expect(touching(figure, box), at).toBe(false);
    }
  // A name gives way to whatever already holds its place, and the ring is still drawn.
  const open = drawn(scale.stations / 3);
  const held = drawn(scale.stations / 3, 1200, 680, [{ ...open.boxes[0], w: 90, h: 30 }]);
  expect(held.boxes.some((box) => box.x === open.boxes[0].x && box.y === open.boxes[0].y)).toBe(false);
  expect(held.strokes()).toBe(open.strokes());
  // In free flight the chart is fitted small about her world, and the view reaches
  // far past its rim. A ring is drawn wherever it is on the view, and no further.
  const host = status.orbitFor('earth').position;
  const out = subtract(status.state.position, host);
  const position = host.map((v, i) => v + (out[i] * 160_000) / norm(out));
  const away = { ...status, state: { ...status.state, position } } as typeof status;
  for (const [km, shorts, rounds] of [
    [1100, ['PD'], 1],
    [20_000, ['Railguns', 'Passive'], 3],
    // By now the point defense ring is a few pixels across, and is left out.
    [250_000, ['Railguns', 'Passive', 'Missiles'], 3],
  ] as const) {
    const flight = drawn(km, 1200, 680, [], away);
    // The rim is a small part of the view, and each of these rings lies beyond it.
    expect(flight.frame.radius).toBeLessThan(680 / 2 - 60);
    expect(rings.find((ring) => ring.short === shorts.at(-1))!.km).toBeGreaterThan(1.6 * km);
    expect(flight.names, `${km} km in flight`).toEqual(expect.arrayContaining(shorts.map(named)));
    expect(flight.strokes(), `${km} km in flight`).toBe(rounds);
  }
});

it('draws her range rings with the navigation ink until the layers are chosen by hand', () => {
  // On the Orbit chart the tactical ink is off by default. The rings still show.
  expect(rangeInk(0, 1, false)).toBe(1);
  // They fade with whichever ink is stronger while the view crosses from the fleet.
  expect(rangeInk(0.4, 0.7, false)).toBe(0.7);
  expect(rangeInk(1, 0, false)).toBe(1);
  // Once either switch is set by hand, they follow the tactical switch alone.
  expect(rangeInk(0, 1, true)).toBe(0);
  expect(rangeInk(1, 1, true)).toBe(1);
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
  expect(onHull.text).toMatch(/^\S.* {2}[\d,]+ km {2}\d{3}°$/);
  expect(onHull.text.startsWith(contact.ship.name + '  ')).toBe(true);
  expect(labels.has(onHull.text)).toBe(true);
  const ports = frame.facilities.map((site) => ({ ...frame.project(site.offset), site }));
  const port = ports.find((p) => apart(p, own) > 80 && frame.fleet.every((hull) => apart(hull, p) > hull.size))!;
  const onPort = rangeProbe(ctx, frame, port)!;
  expect(onPort.target).toBe(port.site.port.name);
  expect(onPort.km).toBeCloseTo(norm(subtract(port.site.offset, frame.offset)), 6);
  // Open space is read in the level plane through her, where her range rings lie.
  const places = [9_000, 20_000].flatMap((km) =>
    [0.4, 1.3, 2.2, 3.1, 4, 4.9, 5.8].map(
      (turn) => [frame.offset[0] + km * Math.cos(turn), frame.offset[1] + km * Math.sin(turn), frame.offset[2]] as Vec3,
    ),
  );
  const place = places.find((at) => {
    const p = frame.project(at);
    return apart(p, own) > 80 && frame.fleet.every((hull) => apart(hull, p) > hull.size) && ports.every((q) => apart(q, p) > 24);
  })!;
  const onSpace = rangeProbe(ctx, frame, frame.project(place))!;
  expect(onSpace.target).toBeUndefined();
  expect(onSpace.km).toBeCloseTo(norm(subtract(place, frame.offset)), 4);
  for (let i = 0; i < 3; i++) expect(frame.levelAt(frame.project(place))![i]).toBeCloseTo(place[i], 4);
  // The plane the fleet circles in has a place under the pointer of its own.
  const [along, across] = [frame.ring.slots[0], frame.ring.slots[2]];
  const berth = along.map((x, i) => 1.5 * (x * Math.cos(1.3) + across[i] * Math.sin(1.3))) as Vec3;
  for (let i = 0; i < 3; i++) expect(frame.planeAt(frame.project(berth))![i]).toBeCloseTo(berth[i], 4);
  // Her own marker has no range to read.
  expect(rangeProbe(ctx, frame, own)).toBeUndefined();
});

it('draws each distance circle about the world once, and round its globe', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  const follower = { ...ship, admiral: true };
  const frame = localFrame(status, 1200, 680, chartZoom(scale, 2_500_000), 0.4, 'earth', 0.6, scale, follower);
  const { ctx } = scope();
  const clips: boolean[] = [];
  let [dash, clipped, circle] = ['', false, NaN];
  const circles: { r: number; clipped: boolean }[] = [];
  Object.assign(ctx, {
    save: () => void clips.push(clipped),
    restore: () => void (clipped = clips.pop()!),
    clip: () => void (clipped = true),
    setLineDash: (to: number[]) => void (dash = to.join()),
    beginPath: () => void (circle = NaN),
    arc: (x: number, y: number, r: number) => void (circle = x || y ? NaN : r),
    stroke: () => void (dash === '2,5' && circle > 0 && circles.push({ r: circle, clipped })),
  });
  frame.view.paint(ctx, [], (blocked) =>
    drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
  );
  expect(circles.length).toBeGreaterThan(0);
  expect(new Set(circles.map(({ r }) => r)).size).toBe(circles.length);
  expect(circles.every((one) => one.clipped)).toBe(true);
});

it('lays every ring about a ship in one level plane, whichever way she looks and however her orbit is tilted', () => {
  const { ship, status } = follow();
  const scale = orbitScale(status, 'earth');
  for (const polar of [0.6, 1.1, 1.9])
    for (const angle of [0, 0.4, 2.5, 4.4]) {
      const zoom = chartZoom(scale, scale.stations / 3);
      const frame = localFrame(status, 1200, 680, zoom, angle, 'earth', polar, scale, ship);
      // Her orbit is not level, so a ring drawn in its plane would show.
      expect(Math.abs(frame.ring.slots[0][2]) + Math.abs(frame.ring.slots[2][2])).toBeGreaterThan(1000);
      const { ctx } = scope();
      let line: { x: number; y: number }[] = [];
      const drawn: (typeof line)[] = [];
      const add = (x: number, y: number) => void line.push({ x, y });
      Object.assign(ctx, {
        beginPath: () => void (line = []),
        moveTo: add,
        lineTo: add,
        stroke: () => void drawn.push(line),
      });
      orbitalRanges(ctx, frame, { ...status, watch: undefined } as typeof status, [], rings);
      const weapons = drawn.length;
      rangeScale(ctx, frame, []);
      expect(weapons).toBeGreaterThan(0);
      expect(drawn.length).toBeGreaterThan(weapons + 1);
      const tilt = Math.cos(polar);
      for (const points of drawn) {
        // Each is the same ellipse about her, as wide as its range and level across the view.
        const reach = points.map((p) => Math.hypot(p.x - frame.fix.x, (p.y - frame.fix.y) / tilt));
        // Where the world cuts a ring, the cut lies on the chord between two of its 96 points: 0.05% inside.
        expect(Math.min(...reach) / Math.max(...reach)).toBeGreaterThan(0.999);
      }
    }
});

it('writes each sensor tag in its hull’s own name plate and none without the layers', () => {
  const tags = ['IR', 'SIG', 'RADAR', 'NO TRACK', 'HELD · IR', 'HELD · SIG', 'HELD · RADAR'];
  // The chart of a world, from one of the hulls that circle it.
  const chart = (hull: Hull) => {
    const { ship, status } = follow(hull);
    const frame = localFrame(status, 1200, 680, 1, dial.angle, ship.id, dial.polar, undefined, ship);
    const ink = { ...options, reference: ship.id, tactical: 1, navigation: 1 };
    const draw = () => {
      const { ctx, labels } = scope();
      const hits = frame.view.paint(ctx, [], (blocked) => drawLocal(ctx, frame, status, ink, blocked));
      return { hits, texts: [...labels.keys()] };
    };
    return { host: ship.id, frame, draw };
  };
  // Your own ships and your allies circle Earth. The other side lies off
  // Neptune, and a tag is written where a raider is.
  const charts = [chart('avendahl'), chart('ton-emora')];
  expect(charts.map((one) => one.host)).toEqual(['earth', 'neptune']);
  for (const { draw } of charts) expect(draw().texts.filter((text) => tags.includes(text))).toEqual([]);
  showSensorLayer('heat', true);
  showSensorLayer('signals', true);
  try {
    for (const { host, frame, draw } of charts) {
      const { hits, texts } = draw();
      const written = texts.filter((text) => tags.includes(text));
      if (host === 'neptune') expect(written.length).toBeGreaterThan(0);
      // A name plate is a second, wider pick target on its hull. A tag only
      // ever rides in one, so there are no more kinds of tag than plates.
      const plates = frame.fleet.filter((p) => hits.filter((hit) => hit.id === fleetKey(p.ship)).length > 1);
      expect(plates.length).toBeGreaterThan(0);
      expect(written.length).toBeLessThanOrEqual(plates.length);
      // Names take their places in order of who matters: every marker first,
      // then the plates of your own ships, the other side's and the rest.
      const roster = new Map(rosterFor(host).map((vessel) => [vessel.id as string, vessel]));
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
      // Round Earth your own ships come before your allies. Off Neptune every plate is the other side's.
      if (host === 'earth') expect(new Set(order).size).toBeGreaterThan(1);
      else expect(new Set(order)).toEqual(new Set([2]));
    }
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
const earthOffset = (s: ReturnType<typeof flagship>, hull: string) =>
  fleetPositions(s, s.orbitFor('earth')).find((p) => p.ship.hull === hull)!.offset;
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
  return { controls, admiral: true, hullSize };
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
  const layout = new Map();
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

it('keeps the lunar squadron distinct from ships of the same class at Earth', () => {
  const status = underWay(1);
  const focus = overviewFocus(390, 604);
  const contacts = fleetCompass(status, 'moon', 390, 604, 0.8, 0.6, new Map(), focus.controls, [], 'defender');
  const ships = contacts.map((p) => fleetCallout(p).id);
  expect(ships).toContain('fleet/shackleton');
  expect(ships).not.toContain('fleet/defender');
});

it('leaves the ships of a world behind once she is out of its reach, and keeps those still near her', () => {
  const compass = (s: ReturnType<typeof flagship>, host: string) =>
    fleetCompass(s, host, 1360, 608, 0.8, 0.6, new Map(), [], []);
  const docked = flagship();
  const fleet = compass(docked, 'earth');
  expect(fleet.length).toBeGreaterThan(3);
  for (const part of [0.2, 0.5, 0.8])
    for (const host of ['earth', 'moon']) expect(compass(underWay(part), host)).toEqual([]);

  // Out past the farthest of them, abreast of one: she is near, the far side is not.
  const { stations } = orbitScale(docked, 'earth');
  const { position } = docked.orbitFor('earth');
  const near = fleet[0];
  const offset = earthOffset(docked, near.key);
  const out = offset.map((v, i) => position[i] + v * ((stations * 1.2) / norm(offset))) as typeof position;
  const away = { ...docked, state: { ...docked.state, position: out } };
  expect(atWorld(away, 'earth')).toBe(false);
  const kept = compass(away, 'earth');
  expect(kept.map((p) => p.key)).toContain(near.key);
  expect(kept.length).toBeLessThan(fleet.length);
  for (const { km } of kept) expect(km).toBeLessThanOrEqual(stations);
});

it.each(overviewSizes)('names the worlds around her in open space with no two labels touching at %i × %i', (w, h) => {
  const { controls } = overviewFocus(w, h);
  for (const part of [0.2, 0.5, 0.8]) {
    const status = underWay(part);
    for (const polar of [0.4, 0.9, 1.3])
      for (const azimuth of [0, 0.8, 2.4, 4]) {
        const { ctx, labels, plates } = scope(w, h);
        const layers = { ...options, tactical: 1, navigation: 0, open: { ink: 1 } };
        drawProximity(ctx, status, azimuth, polar, controls, true, [], false, layers, 32);
        checkPlates(plates, []);
        expect(labels.has('Aurora')).toBe(false);
        for (const plate of plates)
          for (const b of controls)
            expect(
              Math.abs(plate.x + plate.w / 2 - b.x) >= (plate.w + b.w) / 2 ||
                Math.abs(plate.y + plate.h / 2 - b.y) >= (plate.h + b.h) / 2,
            ).toBe(true);
        // Where she is bound, where she is from and the Sun, wherever their marks fall.
        for (const name of ['Moon', 'Earth', 'Sun']) expect(labels.has(name)).toBe(true);
      }
  }
});

it('carries each command hull once from its compass bearing to its Orbit slot', () => {
  const s = flagship();
  const focus = overviewFocus(390, 604);
  const frame = localFrame(s, 390, 604, 1, 0.8, 'earth', 0.6, undefined, focus);
  const compass = (followed?: string, alongside?: string) =>
    fleetCompass(s, 'earth', 390, 604, 0.8, 0.6, new Map(), focus.controls, [], followed, alongside);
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
      expect(fleet.map((p) => [p.ship.hull, p.depth, p.size])).toEqual(
        frame.fleet.map((p) => [p.ship.hull, p.depth, p.size]),
      );
    }
    if (t > 0 && t < 1) expect(Math.hypot(hull.x - a.x, hull.y - a.y)).toBeLessThan(Math.hypot(x - a.x, y - a.y));
  }
});

// Click where a ship is until she is the one picked, as a hand would.
function reach(hits: ReturnType<typeof drawLocal>, at: { x: number; y: number }, key: string) {
  let picked: string | undefined;
  for (let i = 0; i <= earthFleet.length && picked !== key; i++) picked = pickShip(hits, at.x, at.y, picked)?.id;
  return picked;
}

it.each(overviewSizes)('keeps every Orbit hull on her true place and in reach of a click at %i × %i', (w, h) => {
  const status = flagship();
  const focus = overviewFocus(w, h);
  for (const polar of [0.4, 1.3, Math.PI / 2]) {
    const frame = localFrame(status, w, h, 1, 0.8, 'earth', polar, undefined, focus);
    expect(frame.resolve).toBeCloseTo(1);
    const { ctx, plates } = scope(w, h);
    const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
    );
    expect(frame.fleet).toHaveLength(earthFleet.length);
    for (const p of frame.fleet) expect({ x: p.x, y: p.y }).toEqual(frame.project(p.offset));
    // She is drawn there, marked at the edge, or named with the ship that covers her.
    const drawn = frame.fleet.filter((p) => p.shown > 0.2);
    const marked = frame.edges.flatMap((mark) => mark.members);
    expect(drawn.length + marked.length + frame.company.length).toBe(earthFleet.length);
    expect(drawn.length).toBeGreaterThan(earthFleet.length * 0.6);
    for (const p of drawn) expect(reach(hits, frame.view.screen(p), fleetKey(p.ship))).toBe(fleetKey(p.ship));
    // Small enough to sit side by side on a crowded orbit.
    expect(Math.max(...drawn.map((p) => p.size))).toBeLessThanOrEqual(24);
    checkPlates(plates, [...drawn, { ...frame.ship, size: frame.size }]);
  }
});

it.each(overviewSizes)('marks the ships off a close-up at the edge of the view at %i × %i', (w, h) => {
  const status = flagship();
  const scale = orbitScale(status, 'earth');
  const focus = { ...overviewFocus(w, h), fade: { left: 0, top: 20, right: 0, bottom: 20 } };
  let seen = 0;
  for (const km of [3013, 9040])
    for (const turn of [0.8, 2.6, 5]) {
      const frame = localFrame(status, w, h, chartZoom(scale, km), turn, 'earth', 0.9, scale, focus);
      const { ctx } = scope(w, h);
      const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
        drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
      );
      const { clear } = frame;
      const inside = (p: { x: number; y: number }) =>
        Math.min(p.x - clear.left, clear.right - p.x, p.y - clear.top, clear.bottom - p.y);
      const off = frame.fleet.filter((p) => p.off);
      expect(frame.edges.flatMap((mark) => mark.members.map((p) => p.ship.hull)).sort()).toEqual(
        off.map((p) => p.ship.hull).sort(),
      );
      for (const mark of frame.edges) {
        const at = frame.view.screen(mark);
        expect(inside(at)).toBeCloseTo(11);
        for (const b of focus.controls)
          expect(Math.abs(at.x - b.x) > b.w / 2 + 10.9 || Math.abs(at.y - b.y) > b.h / 2 + 10.9).toBe(true);
        for (const p of mark.members) {
          const place = frame.view.screen(frame.project(p.offset));
          expect(inside(place)).toBeLessThan(0);
          expect(reach(hits, at, fleetKey(p.ship))).toBe(fleetKey(p.ship));
          // Nothing of hers is left where the view cuts her off.
          expect(p.shown).toBeLessThanOrEqual(0.2);
        }
        const [first] = mark.members;
        const place = frame.view.screen(frame.project(first.offset));
        expect(mark.bearing).toBeCloseTo(Math.atan2(place.y - at.y, place.x - at.x));
        seen++;
      }
    }
  expect(seen).toBeGreaterThan(6);
});

it('slides a covered edge mark along the edge, never into the view', () => {
  const clear = { left: -400, right: 400, top: -300, bottom: 300 };
  const ship = (x: number, y: number, km = 1) => ({ x, y, km });
  const [free] = edgeMarks([ship(-900, 0)], clear, [], 10);
  expect([free.x, free.y]).toEqual([-390, 0]);
  expect(Math.abs(free.bearing)).toBeCloseTo(Math.PI);
  // A card on that side leaves her the nearest open place beside it.
  const card = { x: -330, y: -20, w: 140, h: 200 };
  const [moved] = edgeMarks([ship(-900, 0)], clear, [card], 10);
  expect([moved.x, moved.y]).toEqual([-390, 90]);
  expect(moved.bearing).toBeCloseTo(Math.atan2(-90, -510));
  // One that covers the corner sends her round it.
  const corner = { x: -300, y: 200, w: 200, h: 240 };
  const [round] = edgeMarks([ship(-900, 660)], clear, [corner], 10);
  expect([round.x, round.y]).toEqual([-190, 290]);
  // Ships that leave together share a mark, the nearest first.
  const [shared, other] = edgeMarks([ship(900, 20, 9), ship(900, 0, 2), ship(0, -900, 4)], clear, [], 10);
  expect(shared.members.map((p) => p.km)).toEqual([2, 9]);
  expect([other.x, other.y]).toEqual([0, -290]);
  expect(edgeMarks([ship(900, 0)], clear, [{ x: 0, y: 0, w: 900, h: 700 }], 10)).toEqual([]);
});

it('rings the ship picked and draws the whole of her orbit', () => {
  const status = flagship();
  const focus = overviewFocus(1360, 608);
  const strokes = (picked?: string) => {
    const frame = localFrame(status, 1360, 608, 1, 0.8, 'earth', 0.9, undefined, { ...focus, picked });
    const { ctx } = scope(1360, 608);
    let points = 0;
    ctx.lineTo = () => void points++;
    frame.view.paint(ctx, focus.controls, (blocked) =>
      drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
    );
    return points;
  };
  expect(strokes('fleet/defender')).toBeGreaterThan(strokes() + 40);
});

it.each(overviewSizes)('offers a pickable fleet count in Sol with every world on her orbit at %i × %i', (w, h) => {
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
    expect(frame.sun).toEqual({ x: 0, y: 0 });
    for (const p of frame.planets) {
      const at = frame.project(status.bodies.find(({ body }) => body.id === p.body.id)!.position);
      expect({ x: p.x, y: p.y }).toEqual({ x: at.x, y: at.y });
    }
    checkPlates(plates, [...worlds.filter((p) => p.size > 0), { ...frame.ship, size: frame.size }]);
  }
});

it.each(overviewSizes)('says whose fleet lies at a world to be wary of in Sol at %i × %i', (w, h) => {
  const status = flagship();
  const focus = overviewFocus(w, h);
  const frame = solarFrame(status, w, h, 34 * AU_KM, 0.8, true, 0.4, focus);
  const { ctx, plates, labels } = scope(w, h);
  const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
    drawSolar(ctx, frame, status, false, true, false, blocked, false, undefined, undefined, true),
  );
  const said = [...labels.keys()];
  // The plate that opens a world's orbit names the Jung in place of a bare count.
  for (const id of ['neptune', 'uranus']) {
    const hulls = capitals.filter((ship) => ship.id === id).length;
    if (!hits.some((hit) => hit.id === 'fleet-at/' + id)) continue;
    expect(said.some((text) => text.startsWith('Jung · ' + hulls + ' hulls'))).toBe(true);
    expect(said.some((text) => text.startsWith(hulls + ' ships'))).toBe(false);
  }
  // On the widest chart both plates fit, and Earth's still counts her ships.
  if (w > 900) {
    expect(hits.some((hit) => hit.id === 'fleet-at/neptune')).toBe(true);
    expect(hits.some((hit) => hit.id === 'fleet-at/uranus')).toBe(true);
  }
  expect(said.some((text) => text.startsWith(earthFleet.length + ' ships'))).toBe(true);
  // The names of the zone rings take only the room the plates have left.
  const worlds = [...frame.planets.filter((p) => p.visible), { ...frame.sun, size: frame.sunSize }];
  checkPlates(plates, [...worlds, { ...frame.ship, size: frame.size }]);
});

// The pilot's zoom from the whole system down to the inner worlds, in AU.
const solRanges = [34, 11, 3.6, 2.3, 1.72, 1.48];
it.each(overviewSizes)('keeps every world in her place on the wide Orbit chart, or marks her, at %i × %i', (w, h) => {
  const status = flagship();
  const scale = orbitScale(status, 'earth');
  const focus = { ...overviewFocus(w, h), fade: { left: 0, top: 20, right: 0, bottom: 20 } };
  let seen = 0;
  for (const au of [0.02, 0.07, 0.12, 0.4, 0.9])
    for (const turn of [0.8, 2.6, 5])
      for (const polar of [0.4, 1.3]) {
        const zoom = chartZoom(scale, au * AU_KM);
        const frame = localFrame(status, w, h, zoom, turn, 'earth', polar, scale, focus);
        const { ctx } = scope(w, h);
        const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
          drawLocal(ctx, frame, status, { ...options, tactical: 1, navigation: 1 }, blocked),
        );
        const { clear } = frame;
        const inside = (p: { x: number; y: number }) =>
          Math.min(p.x - clear.left, clear.right - p.x, p.y - clear.top, clear.bottom - p.y);
        const marked = frame.beyond.flatMap((mark) => mark.members.map((p) => p.id));
        for (const p of frame.planets) {
          const site = status.bodies.find(({ body }) => body.id === p.body.id)!;
          const at = frame.project(subtract(site.position, frame.ring.position));
          expect({ x: p.x, y: p.y }, p.body.id).toEqual({ x: at.x, y: at.y });
          if (p.body.id === 'earth' || p.ink <= 0.05) continue;
          expect(marked.includes(p.body.id), p.body.id).toBe(!p.visible);
          if (!p.visible) expect(inside(frame.view.screen(p))).toBeLessThan(0);
        }
        const sun = frame.project(subtract([0, 0, 0], frame.ring.position));
        expect(frame.sun).toMatchObject({ x: sun.x, y: sun.y });
        expect(marked.includes('sun')).toBe(!frame.sun!.visible);
        const taken = [
          ...focus.controls,
          ...frame.edges.map((mark) => ({ ...frame.view.screen(mark), w: 26, h: 26 })),
          ...frame.planets
            .filter((p) => p.visible && p.body.id !== 'earth')
            .map((p) => ({ ...frame.view.screen(p), w: 2 * p.size, h: 2 * p.size })),
        ];
        for (const mark of frame.beyond) {
          const place = frame.view.screen(mark);
          expect(inside(place)).toBeCloseTo(11);
          for (const b of taken)
            expect(Math.abs(place.x - b.x) > b.w / 2 + 10.9 || Math.abs(place.y - b.y) > b.h / 2 + 10.9).toBe(true);
          const ids = mark.members.map((p) => p.id);
          if (ids.some((id) => id !== 'sun'))
            expect(ids).toContain(mapHit(hits, place.x, place.y)?.id.replace('host/', ''));
          seen++;
        }
      }
  expect(seen).toBeGreaterThan(60);
});

it.each(overviewSizes)('keeps every world on her orbit, or marks her at the edge of Sol, at %i × %i', (w, h) => {
  const status = flagship();
  const focus = { ...overviewFocus(w, h), fade: { left: 0, top: 20, right: 0, bottom: 20 } };
  let seen = 0;
  for (const au of solRanges)
    for (const turn of [0.8, 2.6, 5]) {
      const frame = solarFrame(status, w, h, au * AU_KM, turn, true, 0.4, focus);
      const { ctx, plates } = scope(w, h);
      const drawn: { x: number; y: number }[] = [];
      const arc = ctx.arc.bind(ctx);
      ctx.arc = (x: number, y: number, ...rest: [number, number, number]) => {
        drawn.push({ x, y });
        arc(x, y, ...rest);
      };
      const hits = frame.view.paint(ctx, focus.controls, (blocked) =>
        drawSolar(ctx, frame, status, true, true, false, blocked, false, undefined, undefined, true),
      );
      const { clear } = frame;
      const inside = (p: { x: number; y: number }) =>
        Math.min(p.x - clear.left, clear.right - p.x, p.y - clear.top, clear.bottom - p.y);
      for (const p of frame.planets) {
        const at = frame.project(status.bodies.find(({ body }) => body.id === p.body.id)!.position);
        expect({ x: p.x, y: p.y }, p.body.id).toEqual({ x: at.x, y: at.y });
        // Never drawn anywhere but there, and never left at the edge in full.
        if (p.visible) expect(drawn).toContainEqual({ x: at.x, y: at.y });
        else expect(inside(frame.view.screen(p))).toBeLessThan(0);
      }
      const off = frame.planets.filter((p) => !p.visible).map((p) => p.body.id);
      if (!frame.sunShown) off.push('sun');
      expect(frame.edges.flatMap((mark) => mark.members.map((p) => p.id)).sort()).toEqual(off.sort());
      for (const mark of frame.edges) {
        const at = frame.view.screen(mark);
        expect(inside(at)).toBeCloseTo(11);
        for (const b of focus.controls)
          expect(Math.abs(at.x - b.x) > b.w / 2 + 10.9 || Math.abs(at.y - b.y) > b.h / 2 + 10.9).toBe(true);
        for (const p of mark.members) {
          const place = frame.planets.find((q) => q.body.id === p.id) ?? frame.sun;
          expect([p.x, p.y]).toEqual([expect.closeTo(place.x), expect.closeTo(place.y)]);
        }
        const ids = mark.members.map((p) => p.id);
        if (ids.some((id) => id !== 'sun')) expect(ids).toContain(mapHit(hits, at.x, at.y)?.id);
        // A planet speaks for the mark before an asteroid does.
        const planet = ids.findIndex((id) => id === 'sun' || !beltSite(id));
        expect(planet).toBeLessThanOrEqual(0);
        seen++;
      }
      // Every name stands on the clear chart, and beside something it can name.
      const { centre } = frame.view;
      for (const plate of plates) {
        expect(plate.x - centre.x).toBeGreaterThanOrEqual(clear.left);
        expect(plate.x + plate.w - centre.x).toBeLessThanOrEqual(clear.right);
        expect(plate.y - centre.y).toBeGreaterThanOrEqual(clear.top);
        expect(plate.y + plate.h - centre.y).toBeLessThanOrEqual(clear.bottom);
      }
      const shown = frame.planets.filter((p) => p.visible);
      checkPlates(plates, [...shown, { ...frame.ship, size: frame.size }]);
    }
  expect(seen).toBeGreaterThan(20);
});

it('names a world in Sol right beside her, with no line to her', () => {
  const status = flagship();
  const [w, h] = [1360, 608];
  const focus = overviewFocus(w, h);
  for (const au of solRanges) {
    const frame = solarFrame(status, w, h, au * AU_KM, 0.8, true, 0.4, focus);
    const { ctx, plates } = scope(w, h);
    const lines: { x: number; y: number }[] = [];
    ctx.lineTo = (x: number, y: number) => void lines.push({ x, y });
    // The plate each text is written on.
    const said = new Map<string, (typeof plates)[number]>();
    ctx.fillText = (text: string) => void said.set(text, plates.at(-1)!);
    // Without the orbits, only the brackets round Aurora and the arrows are ruled.
    frame.view.paint(ctx, focus.controls, (blocked) =>
      drawSolar(ctx, frame, status, false, true, false, blocked, false),
    );
    expect(lines).toHaveLength(8 + 3 * frame.edges.length);
    const gap = (a: (typeof plates)[number], p: { x: number; y: number }) =>
      Math.hypot(Math.max(a.x - p.x, p.x - a.x - a.w, 0), Math.max(a.y - p.y, p.y - a.y - a.h, 0));
    let named = 0;
    for (const p of frame.planets.filter((p) => p.visible)) {
      const plate = said.get(p.body.name);
      if (!plate) continue;
      // Saturn's name keeps off her rings.
      const rim = (p.size * (p.body.rings?.outerKm ?? p.body.radiusKm)) / p.body.radiusKm;
      // One that Aurora covers has her name beside Aurora's marker.
      const covered = Math.hypot(p.x - frame.ship.x, p.y - frame.ship.y) < frame.size * 0.45;
      expect(gap(plate, p) - rim, p.body.name + ' at ' + au).toBeLessThan(covered ? 28 + frame.size : 28);
      named++;
    }
    expect(named).toBeGreaterThan(5);
    for (const mark of frame.edges) {
      const [lead, ...rest] = mark.members;
      const plate = said.get(lead.name + (rest.length ? ' +' + rest.length : ''));
      if (plate) expect(gap(plate, mark)).toBeLessThan(28);
    }
  }
});

it('goes on to the next world of a shared mark with each click', () => {
  const status = flagship();
  const [w, h] = [390, 604];
  const focus = overviewFocus(w, h);
  const marks = (target: string, closed = '') => {
    const deck = { ...status, target };
    for (let turn = 0; turn < 6; turn += 0.1) {
      const frame = solarFrame(deck, w, h, 1.48 * AU_KM, turn, true, 0.4, focus);
      const mark = frame.edges.find((m) => m.members.length > 1 && m.members.every((p) => p.id !== 'sun'));
      if (!mark) continue;
      const hits = frame.view.paint(scope(w, h).ctx, focus.controls, (blocked) =>
        drawSolar(scope(w, h).ctx, frame, deck, false, true, false, blocked, false),
      );
      const at = frame.view.screen(mark);
      const open = hits.filter((hit) => hit.id !== closed);
      return { ids: mark.members.map((p) => p.id), next: mapHit(open, at.x, at.y)!.id };
    }
  };
  const { ids, next } = marks('')!;
  expect(next).toBe(ids[0]);
  const visited = ids.map((id) => marks(id)!.next);
  expect(visited).toEqual([...ids.slice(1), ids[0]]);
  // One that no course can be plotted for is passed over.
  expect(marks(ids[0], ids[1])!.next).toBe([...ids.slice(2), ids[0]][0]);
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
  // The Jung line off Neptune and its pickets off Uranus are counted where they lie.
  const jung = ['uranus', 'neptune'].map((id) => [id, capitals.filter((ship) => ship.id === id).length]);
  expect(jung.every(([, count]) => (count as number) > 0)).toBe(true);
  // The Moon keeps a squadron of her own, and Vigil is counted with it while she lies there.
  const lunar = fleetFor('moon').length;
  expect(lunar).toBeGreaterThan(0);
  expect(ships(null)).toEqual([['earth', remaining], ['moon', lunar + 1], ...jung]);
  // With Vigil lost the Moon is too close to Earth to have a place of her own on this chart.
  expect(ships('moon')).toEqual([['earth', remaining], ...jung]);
});

it('marks and names a ship of the fleet under way between Earth and the Moon on a chart wide enough for both', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const ports = new OrbitalPorts(J2000);
  const at = (elapsed: number) => {
    sim.clock.elapsed = elapsed;
    sim.sync();
    return ports.snapshot(nav.snapshot());
  };
  const harbour = new Harbour(J2000, at(0));
  // Wait for one of them to be well out in the gap, clear of both worlds.
  let status = at(0);
  const out = () =>
    harbour
      .update(status)
      .fleet('earth')
      .find(({ seen, offset }) => seen.between && norm(offset) > 90_000 && norm(offset) < 300_000);
  for (let elapsed = 0; elapsed < 4 * SECONDS_PER_DAY && !out(); elapsed += 900) status = at(elapsed);
  const contact = out()!;
  expect(contact).toBeDefined();
  const scale = orbitScale(status, 'earth');
  for (const [w, h] of [
    [1200, 680],
    [375, 600],
  ]) {
    const frame = localFrame(status, w, h, LOCAL_SYSTEM, 0.4, 'earth', 0.6, scale, undefined, harbour);
    const run = frame.runs.find((p) => p.seen.id === contact.seen.id)!;
    // Her marker has room for her own model, on a chart far too wide to show the ring's hulls.
    expect(run).toMatchObject({ ink: 1, shown: 1 });
    expect(run.size).toBeGreaterThanOrEqual(DETAIL_PX);
    expect((frame.radius * frame.ring.radius) / frame.reach).toBeLessThan(MARKED_RING);
    const { ctx, labels } = scope(w, h);
    const ink = { ...options, tactical: 0, navigation: 1, harbour };
    const hits = frame.view.paint(ctx, [], (blocked) => drawLocal(ctx, frame, status, ink, blocked));
    // On a phone there may be no room to say where she is bound. Her name is there all the same.
    expect(labels.get(contact.ship.name)).toBeGreaterThan(0.9);
    if (w > 900) expect([...labels.keys()]).toContain(contact.seen.label.toUpperCase());
    // On the vessel's own chart she is traffic, and nothing to pick.
    expect(hits.some((hit) => hit.id === fleetKey(contact.ship))).toBe(false);
    // The Admiral picks her by her marker, as a hull of the ring.
    const focus = overviewFocus(w, h);
    const charted = localFrame(status, w, h, LOCAL_SYSTEM, 0.4, 'earth', 0.6, scale, focus, harbour);
    const marked = charted.runs.find((p) => p.seen.id === contact.seen.id)!;
    expect(marked).toMatchObject({ off: false, ink: 1 });
    const arriving = fleetMarkers([], charted, 0, 1).fleet.filter((p) => fleetKey(p.ship) === fleetKey(contact.ship));
    expect(arriving).toHaveLength(1);
    expect(arriving[0]).toMatchObject({
      x: marked.x - charted.ship.x,
      y: marked.y - charted.ship.y,
      size: marked.size,
    });
    const pick = (view: typeof charted) => {
      const drawn = scope(w, h);
      const picks = view.view.paint(drawn.ctx, focus.controls, (blocked) =>
        drawLocal(drawn.ctx, view, status, ink, blocked),
      );
      return { picks: picks.filter((hit) => hit.id === fleetKey(contact.ship)), labels: drawn.labels };
    };
    const onChart = pick(charted).picks;
    expect(onChart.length).toBeGreaterThan(0);
    expect(onChart[0].w).toBeCloseTo(marked.size, 6);
    // At the station fit she is far off the view: her mark is at its edge, with her name and her range.
    const close = localFrame(status, w, h, 1, 0.4, 'earth', 0.6, scale, focus, harbour);
    const gone = close.runs.find((p) => p.seen.id === contact.seen.id)!;
    expect(gone).toMatchObject({ off: true, size: 0 });
    const edge = close.edges.find((mark) => mark.members.some((p) => p.ship === contact.ship))!;
    expect(edge).toBeDefined();
    const atEdge = pick(close);
    expect(atEdge.picks.some((hit) => hit.w === 30 && hit.h === 30)).toBe(true);
    const lead = edge.members[0];
    const said = [...atEdge.labels.keys()];
    expect(said.some((text) => text.startsWith(lead.ship.name))).toBe(true);
    // A phone may have no room for the range. Her name is there all the same.
    if (lead.ship === contact.ship && w > 900)
      expect(said).toContain((Math.round(gone.km / 10) * 10).toLocaleString('en-US') + ' km');
    // Without the working traffic there is no run to draw, and no name for her.
    expect(localFrame(status, w, h, LOCAL_SYSTEM, 0.4, 'earth', 0.6, scale).runs).toEqual([]);
  }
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
    expect(p.x).toBeCloseTo(frame.project(position).x);
    expect(p.y).toBeCloseTo(frame.project(position).y);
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
