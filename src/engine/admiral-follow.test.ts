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
import { SOLAR_FIT, SOLAR_MAX } from './ship-zoom';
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
