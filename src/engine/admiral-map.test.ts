import { Group, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { AdmiralMap } from './admiral-map';
import { shipOrbit } from './ship-transit';
import { arena } from './battle-trials';
import { sceneUnitsPerMetre, vesselFraming } from './vessel-framing';

it('fits the live battle to the screen orientation without moving the selected contact', () => {
  const game = arena();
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

it('fits a tilted engagement across a short phone screen without cropping ships above the plane', () => {
  const game = arena();
  const layer = { game, focus: game.flag };
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const ship = new Quaternion();
  const other = game.targets[0];
  game.units = [game.flag, other];
  game.flag.position = [0, 0, 0];
  other.position = [0, 0, 9000];
  const overhead = map.fit(layer, ship, 0, 548, 158);
  const edgeOn = map.fit(layer, ship, 0, 548, 158, Math.PI / 2);
  expect(edgeOn).toBeGreaterThan(overhead);
  expect(edgeOn * 1000 * (158 - 82) / 158).toBeGreaterThanOrEqual(9000 + other.length / 2);
  other.position = [9000, 0, 0];
  expect(map.fit(layer, ship, 0, 548, 158, Math.PI / 2)).toBeLessThan(edgeOn);
});

it('pans by screen pixels in a rotated battle, holds a world point through motion and zoom, then rejoins the ship', () => {
  const game = arena();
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
  const game = arena();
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

it('pans a tilted battle over the plane Top down looks at, keeping the pointer on its place and the height', () => {
  const game = arena();
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const ship = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.7);
  const camera = new Quaternion();
  const look = (polar: number) =>
    map.update(game, ship, shipOrbit(-0.9, polar, camera), new Vector3(300, -200, 90), 10, 500);
  // Where a place in the battle stands on the screen, in pixels from the middle.
  const screen = (at: Vector3) => {
    const p = at.clone().sub(map.pivot!).applyQuaternion(ship).applyQuaternion(camera.clone().invert());
    return [p.x / 10, -p.y / 10];
  };
  map.enable(false, true);
  for (const polar of [0, 0.82, 1.05, 2.2]) {
    map.follow();
    look(polar);
    map.drag(0, 0);
    const start = map.pivot!.clone();
    map.drag(64, -38);
    const [x, y] = screen(start);
    expect(x).toBeCloseTo(64);
    expect(y).toBeCloseTo(-38);
    expect(map.pivot!.z).toBeCloseTo(start.z);
  }
  // Edge on, a small drag must not cross the whole battlefield.
  map.follow();
  look(Math.PI / 2);
  map.drag(0, 0);
  const start = map.pivot!.clone();
  map.drag(0, 10);
  expect(map.pivot!.distanceTo(start)).toBeLessThan(300);
  expect(map.pivot!.z).toBeCloseTo(start.z);
});

it('takes only Shift with the arrows away from Top down and holds the panned place across bearings', () => {
  const game = arena();
  const report = vi.fn();
  const map = new AdmiralMap(vi.fn(), report);
  map.enable(false, true);
  map.update(game, new Quaternion(), new Quaternion(), new Vector3(), 10, 500);
  expect(map.key('ArrowRight', true)).toBe(false);
  expect(map.key('KeyD', true, true)).toBe(false);
  map.edge(1, 0);
  expect(map.moving).toBe(false);
  expect(map.key('ArrowRight', true, true)).toBe(true);
  const tapped = map.pivot!.x;
  // The key repeats while it is held. Only the frame clock moves the map.
  expect(map.key('ArrowRight', true, true)).toBe(true);
  expect(map.pivot!.x).toBe(tapped);
  map.tick(1 / 60);
  expect(map.pivot!.x).toBeGreaterThan(tapped);
  map.key('ShiftLeft', false);
  expect(map.moving).toBe(false);
  const place = map.pivot!.clone();
  map.enable(true, true);
  map.enable(false, true);
  expect(map.pivot).toEqual(place);
  expect(report).toHaveBeenCalledExactlyOnceWith(true);
  map.enable(false);
  expect(map.pivot).toBeUndefined();
});

it('says nothing on the sector chart of a raider that nobody has found', () => {
  const game = arena();
  const layer = { game, focus: game.flag };
  const map = new AdmiralMap(vi.fn(), vi.fn());
  const open = map.fit(layer, new Quaternion(), 0, 1200, 480);
  const lit: number[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (o, key) => (key in o ? o[key as string] : key === 'measureText' ? () => ({ width: 10 }) : () => {}),
    set: (o, key, value) => {
      if (key === 'fillStyle' && value === '#ff907c') lit.push(1);
      o[key as string] = value;
      return true;
    },
  });
  const canvas = { width: 352, height: 224, getContext: () => ctx } as unknown as HTMLCanvasElement;
  map.draw(canvas, layer, 1200, 480);
  const found = lit.length;
  expect(found).toBeGreaterThan(0);
  // The same fight, with the raiders gone dark and never seen.
  game.tracks.restore({ ...game.tracks.checkpoint(), hidden: true, entries: [], theirs: [] });
  expect(game.contacts.every((u) => u.friendly)).toBe(true);
  lit.length = 0;
  map.draw(canvas, layer, 1200, 480);
  expect(lit.length).toBe(0);
  expect(map.fit(layer, new Quaternion(), 0, 1200, 480)).toBeLessThanOrEqual(open);
});
