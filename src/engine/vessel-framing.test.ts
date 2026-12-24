import { Group, PerspectiveCamera, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { metresPerUnit } from './aurora/profile';
import { modelNear } from './camera';
import { shipOrbit } from './ship-transit';
import { VesselBattle } from './vessel-battle';
import { battleFleet, type BattleLayer } from './vessel-battle-view';
import { ADMIRAL_THEATER } from './admiral-zoom';
import {
  admiralHullSize,
  hullMagnification,
  engagementRange,
  formationBlend,
  localDolly,
  theaterBlend,
  vesselFraming,
} from './vessel-framing';

it('resolves raised deck markings in a 24-bit depth buffer at orbit distances', () => {
  for (const distance of [30, 300, 600]) {
    const lens = new PerspectiveCamera(38, 1, modelNear(distance), 2000);
    const depth = (d: number) => Math.round((new Vector3(0, 0, -d).project(lens).z + 1) * (2 ** 23 - 1));
    expect(depth(distance) - depth(distance - 0.006)).toBeGreaterThanOrEqual(3);
  }
});

it('keeps the hull and station in the same 3D range when tactical layers change', () => {
  for (const edge of [2.8, 8]) {
    let last = edge;
    for (const km of [1, 1.4, 2, 4, 8, 10, 16, 32]) {
      const distance = localDolly(km, edge, 1.3);
      expect(distance).toBeGreaterThanOrEqual(last);
      expect(formationBlend(km)).toBe(0);
      last = distance;
    }
    expect(localDolly(10, edge, 1.3)).toBeCloseTo(13);
  }
  expect(formationBlend(96)).toBe(1);
});

it('fits live contacts along the long axis in both orientations and stays inside the local lens', () => {
  const game = new VesselBattle();
  const layer = { game, focus: game.flag };
  const wide = engagementRange(layer, 1200, 480);
  expect(engagementRange(layer, 480, 1200)).toEqual(wide);
  expect(wide).toBeLessThan(engagementRange(layer, 480, 480));
  game.units[2].position[0] += 35000;
  expect(engagementRange(layer, 1200, 480)).toBeGreaterThan(wide);
  expect(formationBlend(engagementRange(layer, 375, 350))).toBe(0);
});

it('preserves the original dock composition and shared camera when enabling battle', () => {
  const camera = new PerspectiveCamera(48, 1.65, 0.02, 100);
  shipOrbit(0.75, 1.12, camera.quaternion);
  const dock = new Vector3(0.15, 0.12, 0);
  const home = new Vector3(0, 0, 3.8).applyQuaternion(camera.quaternion).add(dock);
  const game = new VesselBattle();
  const ship = new Group();
  const frame = vesselFraming();
  const draw = (battle?: BattleLayer, proximity = 0) => {
    camera.position.copy(home).addScaledVector(dock, -proximity);
    ship.scale.setScalar(1 / 360);
    frame(camera, ship, {
      dt: 1,
      radius: 3.8,
      shipEdge: 6,
      zoom: 1,
      fit: 1,
      km: 10,
      proximity,
      blend: 0,
      focal: 900,
      span: 550,
      battle,
    });
    camera.updateMatrixWorld();
    ship.updateMatrixWorld();
    return [0, 118, -118].map((x) => new Vector3(x, 0, 0).applyMatrix4(ship.matrixWorld).project(camera));
  };
  const atDock = draw();
  const enabled = draw({ game, focus: game.flag });
  atDock.forEach((point, i) => expect(point.distanceTo(enabled[i])).toBeLessThan(1e-8));
  // Isolate scale from the intentional shift to the fleet's midpoint.
  game.units = [game.flag];
  const size = (points: Vector3[]) => points[1].distanceTo(points[2]);
  expect(size(draw({ game, focus: game.flag }, 1))).toBeCloseTo(size(draw(undefined, 1)), 6);
});

it('renders each contact once on the flight hull and keeps the selected missile centred through motion and rotation', () => {
  const game = new VesselBattle();
  const ship = new Group();
  const dot = new Texture();
  const fleet = battleFleet(dot);
  ship.add(fleet.root);
  const camera = new PerspectiveCamera(48, 0.75, 0.02, 100);
  const frame = vesselFraming();
  const missile = game.order('Missiles')!;
  for (const time of [0.1, 1.7, 3]) {
    game.advance(time);
    fleet.update(game);
    expect(fleet.root.children).toHaveLength(game.units.length - 1);
    ship.rotation.set(0.1, 0.25, time);
    ship.scale.setScalar(1 / 360);
    shipOrbit(-time, 1.1, camera.quaternion);
    camera.position.set(0, 0, 1).applyQuaternion(camera.quaternion);
    frame(camera, ship, {
      dt: 1,
      radius: 1,
      shipEdge: 2.8,
      zoom: 1,
      fit: 1,
      km: 10,
      proximity: 0,
      blend: 0,
      focal: 900,
      span: 550,
      battle: { game, focus: missile },
    });
    camera.updateMatrixWorld();
    ship.updateMatrixWorld();
    const world = fleet.root.localToWorld(new Vector3(...missile.position));
    expect((world.length() * metresPerUnit) / ship.scale.x).toBeCloseTo(
      new Vector3(...missile.position).distanceTo(new Vector3(...game.flag.position)),
    );
    const projected = world.project(camera);
    expect(projected.x).toBeCloseTo(0, 7);
    expect(projected.y).toBeCloseTo(0, 7);
    expect(Math.abs(projected.z)).toBeLessThan(1);
  }
  game.advance(20);
  fleet.update(game);
  expect(fleet.root.children).toHaveLength(game.units.length - 1);
  fleet.dispose();
  expect(ship.children).toHaveLength(0);
  dot.dispose();
});

it('flies the Admiral flagship to scale out to the theater and holds an escort at a readable size', () => {
  // The flight scene carries every stop of the ladder up to the theater.
  for (const km of [1, 32, 128, ADMIRAL_THEATER]) expect(theaterBlend(km)).toBe(0);
  expect(theaterBlend(2 * ADMIRAL_THEATER)).toBeGreaterThan(0);
  expect(theaterBlend(3 * ADMIRAL_THEATER)).toBe(1);
  expect(formationBlend(ADMIRAL_THEATER)).toBe(1);

  const hull = (km: number, trueScale: boolean) => {
    const camera = new PerspectiveCamera(48, 1.65, 0.02, 100);
    shipOrbit(0.75, 1.12, camera.quaternion);
    camera.position.set(0, 0, 3.8).applyQuaternion(camera.quaternion);
    const ship = new Group();
    ship.scale.setScalar(1 / 360);
    vesselFraming()(camera, ship, {
      dt: 1,
      radius: 3.8,
      shipEdge: 6,
      zoom: 1,
      fit: 1,
      km,
      proximity: 1,
      blend: theaterBlend(km),
      focal: 900,
      span: 550,
      locked: true,
      chartDistance: 40,
      trueScale,
    });
    camera.updateMatrixWorld();
    ship.updateMatrixWorld();
    const [bow, stern] = [118, -118].map((x) => new Vector3(x, 0, 0).applyMatrix4(ship.matrixWorld).project(camera));
    return bow.distanceTo(stern);
  };
  // Four times the range, a quarter of the hull: no floor under the dolly.
  expect(hull(32, true) / hull(128, true)).toBeCloseTo(4, 1);
  expect(hull(128, true) / hull(ADMIRAL_THEATER, true)).toBeCloseTo(4, 1);
  // A followed ship stops shrinking at its chart silhouette instead.
  expect(hull(ADMIRAL_THEATER, false)).toBeCloseTo(hull(128, false), 6);
  expect(hull(ADMIRAL_THEATER, false)).toBeGreaterThan(8 * hull(ADMIRAL_THEATER, true));
});

it('holds a readable ship silhouette through the theater while the camera keeps pulling back', () => {
  for (const span of [320, 390, 768, 1080]) {
    const floor = admiralHullSize(span);
    let previous = Infinity;
    for (const km of [1, 2, 4, 6, 8, 12, 32, 128, 341, ADMIRAL_THEATER]) {
      const px = (1.477 * span) / (2 * km);
      const displayed = px * hullMagnification(px, floor);
      expect(displayed).toBeGreaterThanOrEqual(floor - 1e-8);
      expect(displayed).toBeLessThanOrEqual(previous + 1e-8);
      if (km === 1) expect(displayed).toBe(px);
      if (km === 341) expect(displayed).toBeCloseTo(floor, 6);
      previous = displayed;
    }
  }
});
