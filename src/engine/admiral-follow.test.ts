import { Group, PerspectiveCamera, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { capitals } from './capitals';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { solarFrame } from './ship-solar';
import { shipOrbit } from './ship-transit';
import { chartZoom, NAV_LIMIT, SOLAR_FIT, SOLAR_MAX, SOLAR_MIN } from './ship-zoom';
import { VesselBattle } from './vessel-battle';
import { battleFleet } from './vessel-battle-view';
import { engagementRange, vesselFraming } from './vessel-framing';

function deck() {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

it('keeps the selected orbital hull at the origin on a round trip without a duplicate fleet icon', () => {
  const status = deck();
  const ship = capitals.find((c) => c.hull === 'avendahl')!;
  const contact = fleetObserver(status, ship)!;
  const scale = orbitScale(status, 'earth');
  for (const [w, h] of [
    [390, 422],
    [1280, 461],
  ]) {
    for (const tilt of [0, 0.92, 1.57]) {
      const local = (zoom: number) => localFrame(contact.status, w, h, zoom, 0.4, 'earth', tilt, scale, ship);
      const solar = (range: number) => solarFrame(contact.status, w, h, range, 0.4, true, tilt, ship);
      const stations = local(1);
      expect(stations.fleet.some((p) => p.ship.hull === ship.hull)).toBe(false);
      for (const chart of [stations, local(1.3), local(2), solar(SOLAR_FIT), solar(SOLAR_MAX), local(2), local(1)]) {
        expect(chart.view.screen(chart.ship)).toMatchObject({ x: 0, y: 0 });
        expect(chart.view.follow?.name).toBe(ship.name);
        for (const planet of chart.planets.filter((p) => p.visible)) {
          const point = chart.view.screen(planet);
          expect(Math.abs(point.x)).toBeLessThan(w / 2);
          expect(Math.abs(point.y)).toBeLessThan(h / 2);
        }
      }
    }
  }
  expect(localFrame(status, 1280, 500, 1, 0, 'earth').view.centre).toEqual({ x: 0, y: 0 });
});

it('opens and closes the Admiral charts about the followed ship, out to the log-scaled edge of Sol', () => {
  const status = deck();
  const scale = orbitScale(status, 'earth');
  const focus = { admiral: true, hullSize: 44, name: 'Aurora' };
  for (const [w, h] of [
    [390, 422],
    [1280, 592],
  ]) {
    for (const tilt of [0, 0.92]) {
      const local = (zoom: number) => localFrame(status, w, h, zoom, 0.4, 'earth', tilt, scale, focus);
      const solar = (range: number) => solarFrame(status, w, h, range, 0.4, true, tilt, focus);
      // From the closest close-up of the ring to Neptune, she is the middle.
      const closeup = chartZoom(scale, scale.stations / 9);
      for (const chart of [local(closeup), local(1), local(2), local(NAV_LIMIT)])
        expect(chart.view.screen(chart.ship)).toMatchObject({ x: 0, y: 0 });
      const [near, far] = [solar(SOLAR_FIT), solar(SOLAR_MAX)];
      for (const chart of [solar(SOLAR_MIN), near, far]) {
        expect(chart.overview).toBe(true);
        expect(chart.view.screen(chart.ship)).toMatchObject({ x: 0, y: 0 });
      }
      // Past 1 AU that chart is logarithmic about the Sun. On screen a zoom
      // is still one scaling about her: every world keeps its bearing from
      // her, and they all close in by the same share.
      const sun = [near, far].map((chart) => chart.view.screen(chart.sun));
      const share = Math.hypot(sun[1].x, sun[1].y) / Math.hypot(sun[0].x, sun[0].y);
      expect(share).toBeLessThan(0.5);
      let worlds = 0;
      for (const planet of near.planets) {
        const other = far.planets.find((p) => p.body === planet.body);
        if (!other) continue;
        const [from, to] = [near.view.screen(planet), far.view.screen(other)];
        expect(to.x).toBeCloseTo(from.x * share, 6);
        expect(to.y).toBeCloseTo(from.y * share, 6);
        worlds++;
      }
      expect(worlds).toBeGreaterThan(4);
    }
  }
});

it('draws the ship the chart is about where she is, over her world and far side alike', () => {
  const status = deck();
  const scale = orbitScale(status, 'earth');
  const vigil = capitals.find((c) => c.hull === 'vigil')!;
  const other = fleetObserver(status, vigil)!;
  let over = 0;
  const behind = new Set<number>();
  for (const [s, focus] of [
    [status, {}],
    [other.status, vigil],
  ] as const) {
    for (const tilt of [0, 0.92, 1.3, 1.57])
      for (let turn = 0; turn < 8; turn++) {
        const angle = (turn * Math.PI) / 4;
        for (const zoom of [0.1, 0.5, 1, 1.3, 2]) {
          const chart = localFrame(s, 1280, 580, zoom, angle, 'earth', tilt, scale, focus);
          expect(chart.ship).toMatchObject(chart.project(chart.offset));
          const world = chart.planets.find((p) => p.body.id === 'earth')!;
          if (Math.hypot(chart.ship.x - world.x, chart.ship.y - world.y) < world.size) over++;
          behind.add(Math.round(chart.behind));
        }
        const solar = solarFrame(s, 1280, 580, SOLAR_FIT, angle, true, tilt, focus);
        expect(solar.ship).toEqual(solar.project(s.state.position));
      }
  }
  // The angles above do take her across the disc, before it and behind it.
  expect(over).toBeGreaterThan(20);
  expect(behind).toEqual(new Set([0, 1]));
});

it('uses the same displacement for the orbital canvas, control collisions and hit tests', () => {
  const status = deck();
  const chart = localFrame(status, 1280, 580, 1, 0.5, 'earth', 0.6, undefined, {});
  const target = chart.fleet[0];
  const screen = chart.view.screen(target);
  const bounds = { x: screen.x, y: screen.y, w: 40, h: 40 };
  const ctx = {
    save() {},
    restore() {},
    translate(x: number, y: number) {
      expect(target.x + x).toBeCloseTo(screen.x);
      expect(target.y + y).toBeCloseTo(screen.y);
    },
  } as CanvasRenderingContext2D;
  const [hit] = chart.view.paint(ctx, [bounds], ([box]) => {
    expect(box.x).toBeCloseTo(target.x);
    expect(box.y).toBeCloseTo(target.y);
    return [{ ...box, id: target.ship.hull }];
  });
  expect(hit.x).toBeCloseTo(screen.x);
  expect(hit.y).toBeCloseTo(screen.y);
});

it('keeps the battle camera on the contact through the tactical pullback, rotation and a mid-zoom reversal', () => {
  const game = new VesselBattle();
  const fleet = battleFleet(new Texture());
  const ship = new Group();
  ship.add(fleet.root);
  const camera = new PerspectiveCamera(48, 1.6, 0.02, 100);
  const missile = game.order('Missiles')!;
  for (const focus of [game.flag, game.units[1], missile]) {
    const frame = vesselFraming();
    const battle = { game, focus };
    const km = engagementRange(battle, 900, 450, true);
    for (const unit of game.units) {
      const reach = new Vector3(...unit.position).distanceTo(new Vector3(...focus.position)) + unit.length / 2;
      expect(km * 1000).toBeGreaterThanOrEqual(reach);
    }
    for (const proximity of [0, 0.4, 1, 0.75, 1, 0.2, 0]) {
      game.advance(0.01);
      fleet.update(game);
      ship.rotation.set(0.2, -0.5, game.time);
      shipOrbit(game.time, 0.55 + proximity, camera.quaternion);
      ship.scale.setScalar(1 / 360);
      camera.position.set(0, 0, 1.5).applyQuaternion(camera.quaternion);
      const blend = proximity === 1 ? 0.4 : 0;
      frame(camera, ship, {
        dt: 1,
        radius: 1.5,
        shipEdge: 3,
        zoom: 1,
        fit: 1,
        km,
        proximity,
        blend,
        focal: 850,
        span: 450,
        battle,
        locked: true,
      });
      camera.updateMatrixWorld();
      ship.updateMatrixWorld();
      const p = fleet.root.localToWorld(new Vector3(...focus.position)).project(camera);
      expect(p.x).toBeCloseTo(0, 7);
      expect(p.y).toBeCloseTo(0, 7);
      expect(Math.abs(p.z)).toBeLessThan(1);
      if (focus !== game.flag && blend) {
        fleet.mark(focus, 0.05);
        expect(fleet.marker.children).toHaveLength(1);
        expect(fleet.marker.scale.x * focus.length).toBeCloseTo(0.05);
        expect(fleet.root.children.filter((c) => !c.visible)).toHaveLength(1);
      }
    }
  }
  fleet.dispose();
});

it('translates the chart without resizing its orbits when picking another ship', () => {
  const status = deck();
  const ship = capitals.find((c) => c.hull === 'avendahl')!;
  const contact = fleetObserver(status, ship)!;
  const initial = localFrame(status, 1280, 540, 1, 0.4, 'earth', 0.55, undefined, {});
  const after = localFrame(contact.status, 1280, 540, 1, 0.4, 'earth', 0.55, undefined, {
    ...ship,
    radius: initial.radius,
  });
  expect(after.view.screen(after.ship)).toMatchObject({ x: 0, y: 0 });
  expect(after.radius).toBe(initial.radius);
  expect(after.planets.map((p) => [p.x, p.y, p.size])).toEqual(initial.planets.map((p) => [p.x, p.y, p.size]));
  const solar = solarFrame(status, 1280, 540, SOLAR_FIT, 0.4, true, 0.55, {});
  const wide = solarFrame(contact.status, 1280, 540, SOLAR_FIT, 0.4, true, 0.55, { ...ship, radius: solar.radius });
  expect(wide.radius).toBe(solar.radius);
  expect(wide.view.screen(wide.ship)).toMatchObject({ x: 0, y: 0 });
});

it('keeps projected metres and angle through retargeting at hull and tactical ranges', () => {
  const game = new VesselBattle();
  const missile = game.order('Missiles')!;
  const fighter = game.order('Wing')!;
  const camera = new PerspectiveCamera(48, 1.6, 0.001, 100);
  const ship = new Group();
  shipOrbit(1.7, 0.8, camera.quaternion);
  const attitude = camera.quaternion.clone();
  for (const proximity of [0, 1]) {
    const frame = vesselFraming();
    const render = (focus: typeof game.flag, heldDistance?: number, dt = 1) => {
      ship.scale.setScalar(1 / 360);
      const result = frame(camera, ship, {
        dt,
        radius: 1.6,
        shipEdge: 3,
        zoom: 1,
        fit: 1,
        km: 18,
        proximity,
        blend: 0,
        focal: 850,
        span: 450,
        battle: { game, focus },
        locked: true,
        heldDistance,
      });
      expect(camera.quaternion.equals(attitude)).toBe(true);
      return result;
    };
    const initial = render(game.flag);
    for (const unit of [fighter, game.units[1], missile]) {
      for (const dt of [0.016, 0.25, 1]) {
        const next = render(unit, initial.distance, dt);
        expect(next.depth / next.scale).toBeCloseTo(initial.depth / initial.scale, 9);
      }
    }
    const fitted = render(missile);
    if (!proximity) expect(fitted.distance).toBeLessThan(initial.distance / 10);
  }
});

it('holds the same metres per pixel when switching between fleet models with different spans', () => {
  const frame = vesselFraming();
  const camera = new PerspectiveCamera();
  const ship = new Group();
  const options = {
    dt: 1,
    radius: 1.75,
    shipEdge: 3,
    zoom: 1,
    fit: 1,
    km: 4,
    proximity: 0,
    blend: 0,
    focal: 850,
    span: 450,
    locked: true,
  };
  const initial = frame(camera, ship, options);
  for (const hullLength of [400, 4851]) {
    const next = frame(camera, ship, { ...options, hullLength, heldDistance: initial.distance });
    expect(next.distance).toBeCloseTo(initial.distance, 9);
  }
});

it('centres a launched fighter and keeps its projected position through chart magnification', () => {
  const frame = vesselFraming();
  const camera = new PerspectiveCamera();
  const ship = new Group();
  ship.rotation.set(0.7, 0.2, 0.3);
  shipOrbit(0.5, 1.1, camera.quaternion);
  const escort = { position: new Vector3(80, 60, 8), length: 17 };
  for (const blend of [0, 0.4, 0.9]) {
    ship.scale.setScalar(1 / 360);
    frame(camera, ship, {
      dt: 1,
      radius: 1,
      shipEdge: 3,
      zoom: 1,
      fit: 1,
      km: 60,
      proximity: 1,
      blend,
      focal: 850,
      span: 450,
      locked: true,
      escort,
    });
    camera.updateMatrixWorld();
    const p = ship.localToWorld(escort.position.clone()).project(camera);
    expect(p.x).toBeCloseTo(0, 7);
    expect(p.y).toBeCloseTo(0, 7);
  }
});

it('dollies out gradually from a newly picked contact and from an explicit close-up', () => {
  const game = new VesselBattle();
  const camera = new PerspectiveCamera(48, 1.6, 0.001, 100);
  const ship = new Group();
  for (const focus of [game.order('Wing')!, game.order('Missiles')!, game.order('Torpedoes')!]) {
    const frame = vesselFraming();
    const settings = {
      dt: 1,
      radius: 1,
      shipEdge: 2.8,
      zoom: 1,
      fit: 1,
      km: 1,
      proximity: 0,
      blend: 0,
      focal: 850,
      span: 450,
      locked: true,
    };
    const original = frame(camera, ship, { ...settings, battle: { game, focus: game.flag } });
    const battle = { game, focus };
    const held = frame(camera, ship, { ...settings, battle, heldDistance: original.distance, heldLens: original.lens });
    const nudge = frame(camera, ship, { ...settings, battle, zoom: 1.1, heldLens: held.lens });
    expect(nudge.distance).toBeCloseTo(original.distance * 1.1, 8);
    const fitted = frame(camera, ship, { ...settings, battle, zoom: 2.8 });
    const km = fitted.lens.nearKm;
    expect(km).toBeLessThan(1);
    const edge = frame(camera, ship, { ...settings, battle, proximity: 1, km });
    expect(edge.distance).toBeCloseTo(fitted.distance, 8);
    const farther = frame(camera, ship, { ...settings, battle, proximity: 1, km: 1.1 * km });
    expect(farther.distance).toBeGreaterThan(edge.distance);
    expect(farther.distance).toBeLessThanOrEqual(1.1 * edge.distance);
  }
});
