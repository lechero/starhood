import { Group, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { AdmiralMap } from './admiral-map';
import { VesselBattle } from './vessel-battle';
import { sceneUnitsPerMetre, vesselFraming } from './vessel-framing';

it('fits the live battle to the screen orientation without moving the selected contact', () => {
  const game = new VesselBattle();
  const layer = { game, focus: game.flag };
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const ship = new Quaternion();
  const landscape = map.fit(layer, ship, 0, 1200, 480);
  const portrait = map.fit(layer, ship, 0, 480, 1200);
  expect(landscape).toBeLessThan(portrait);
  expect(map.fit(layer, ship, Math.PI / 2, 1200, 480)).toBe(portrait);
  expect(map.fit(layer, ship, Math.PI / 2, 480, 1200)).toBe(landscape);
  expect(map.pivot).toBeUndefined();
  game.units = [game.flag];
  expect(map.fit(layer, ship, 0, 1200, 480)).toBe(4);
});

it('pans by screen pixels in a rotated battle, holds a world point through motion and zoom, then rejoins the ship', () => {
  const game = new VesselBattle();
  const report = vi.fn();
  const map = new AdmiralMap(vi.fn(), report);
  const camera = new PerspectiveCamera(48, 1.5, 0.02, 100);
  camera.rotation.z = -1.15;
  const ship = new Group();
  ship.rotation.set(0.08, -0.17, 0.77);
  const frame = vesselFraming();
  const focal = camera.projectionMatrix.elements[5] * 400;
  const draw = (km: number) => {
    ship.scale.setScalar(1 / 360);
    const framing = frame(camera, ship, {
      dt: 1,
      radius: 1,
      shipEdge: 2.8,
      zoom: 1,
      fit: 1,
      km,
      proximity: 1,
      blend: 0,
      focal,
      span: 560,
      locked: true,
      battle: { game, focus: game.flag },
      mapCentre: map.pivot,
    });
    camera.updateMatrixWorld();
    map.update(
      game,
      ship.quaternion,
      camera.quaternion,
      framing.pivot.clone().multiplyScalar(1 / sceneUnitsPerMetre),
      framing.depth / (focal * framing.scale * sceneUnitsPerMetre),
      560,
    );
    return (at: Vector3) => {
      const p = at
        .clone()
        .sub(new Vector3(...game.flag.position))
        .applyQuaternion(ship.quaternion)
        .multiplyScalar(sceneUnitsPerMetre * framing.scale)
        .project(camera);
      return [p.x * 600, -p.y * 400];
    };
  };
  map.enable(true);
  draw(4);
  const start = new Vector3(...game.flag.position);
  map.drag(91, -55);
  const [x, y] = draw(4)(start);
  expect(x).toBeCloseTo(91);
  expect(y).toBeCloseTo(-55);
  const pivot = map.pivot!.clone();
  game.advance(3);
  const project = draw(32);
  const after = project(pivot);
  const [dx, dy] = project(new Vector3(...map.destination(-155, 85)));
  expect(dx).toBeCloseTo(-155);
  expect(dy).toBeCloseTo(85);
  expect(after[0]).toBeCloseTo(0);
  expect(after[1]).toBeCloseTo(0);
  expect(report).toHaveBeenCalledExactlyOnceWith(true);
  map.follow();
  const back = draw(32)(new Vector3(...game.flag.position));
  expect(back[0]).toBeCloseTo(0);
  expect(back[1]).toBeCloseTo(0);
  expect(report).toHaveBeenLastCalledWith(false);
});

it('moves from the inset, keyboard and screen edges even when paused and releases all controls on exit', () => {
  const game = new VesselBattle();
  const map = new AdmiralMap(vi.fn(), vi.fn());
  expect(map.key('KeyD', true)).toBe(false);
  map.enable(true);
  map.update(game, new Quaternion(), new Quaternion(), new Vector3(), 10, 500);
  map.locate(0.5, 0.5);
  expect(map.pivot!.length()).toBeCloseTo(0);
  expect(map.key('KeyD', true)).toBe(true);
  map.tick(1 / 60);
  expect(map.pivot!.x).toBeCloseTo(150);
  map.key('KeyD', false);
  expect(map.moving).toBe(false);
  map.edge(-1, 0);
  map.tick(1 / 30);
  expect(map.pivot!.x).toBeCloseTo(0);
  map.key('ArrowUp', true);
  expect(map.pivot!.y).toBeGreaterThan(0);
  expect(game.time).toBe(0);
  map.enable(false);
  expect(map.moving).toBe(false);
  map.drag(100, 50);
  map.tick(1 / 60);
  expect(map.pivot).toBeUndefined();
});
