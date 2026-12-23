import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { shipFreeView } from './ship-free-view';

function fixture() {
  const surface = Object.assign(new EventTarget(), {
    clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    setPointerCapture() {},
    hasPointerCapture: () => false,
  }) as unknown as HTMLElement;
  const camera = new PerspectiveCamera(48, 4 / 3, 0.02, 100);
  camera.setViewOffset(800, 600, 32, -40, 800, 600);
  const bearing = { azimuth: 0, polar: 0 };
  const ship = new Group();
  const wake = vi.fn();
  const controls = shipFreeView(surface, camera, bearing, wake);
  function frame() {
    controls.update(10, ship, 1, 1);
    camera.updateMatrixWorld();
    ship.updateMatrixWorld();
  }
  function send(type: string, fields: Record<string, number | string | boolean>) {
    surface.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields));
  }
  frame();
  return { camera, bearing, ship, controls, send, frame, wake };
}

it('orbits from directly above to directly below without changing the flight bearing', () => {
  const { camera, bearing, controls, send, frame } = fixture();
  expect(camera.position.z).toBeCloseTo(1);
  send('pointerdown', { pointerId: 1, clientX: 400, clientY: 590 });
  send('pointermove', { pointerId: 1, clientX: 200, clientY: 0 });
  send('pointerup', { pointerId: 1 });
  frame();
  expect(camera.position.z).toBeCloseTo(-1);
  expect(bearing).toEqual({ azimuth: 0, polar: 0 });
  controls.reset();
  frame();
  expect(camera.position.z).toBeCloseTo(1);
});

it('centers a fitting through a transparent shield and follows that point through a turn', () => {
  const { camera, ship, send, frame } = fixture();
  const fitting = new Mesh(new BoxGeometry(0.06, 0.06, 0.06));
  fitting.position.set(0.2, 0, 0.07);
  const shield = new Mesh(new BoxGeometry(0.9, 0.4, 0.4), new MeshBasicMaterial({ depthWrite: false }));
  ship.add(fitting, shield);
  frame();
  const point = new Vector3(0.2, 0, 0.1);
  const hit = point.clone().project(camera);
  send('click', { clientX: (1 + hit.x) * 400, clientY: (1 - hit.y) * 300 });
  ship.position.set(3, -2, 1);
  ship.rotation.y = Math.PI / 2;
  frame();
  const center = ship.localToWorld(point).project(camera);
  expect(center.x).toBeCloseTo(0);
  expect(center.y).toBeCloseTo(0);
});

it('keeps the lens outside the hull at maximum zoom and pans by screen pixels', () => {
  const { camera, controls, frame, send } = fixture();
  for (let i = 0; i < 20; i++) controls.zoom('in');
  frame();
  expect(camera.position.z - camera.near).toBeGreaterThan(0.5);
  expect(camera.zoom).toBeGreaterThan(50);
  controls.pan(true);
  send('keydown', { key: 'ArrowRight' });
  frame();
  expect(new Vector3().project(camera).x * 400).toBeCloseTo(-20);
  controls.reset();
  frame();
  expect(camera.zoom).toBe(1);
  expect(new Vector3().project(camera).x).toBeCloseTo(0);
});

it('tracks a moving launch door outside the carrier before handing off to the airborne fighter', () => {
  const { camera, controls, ship, send } = fixture();
  ship.scale.setScalar(1 / 360);
  send('keydown', { key: 'ArrowRight' });
  const door = new Vector3(91, 13, 9);
  for (const x of [91, 95, 98]) {
    door.x = x;
    controls.update(10, ship, 0.03, 0.04, door);
    camera.updateMatrixWorld();
    const projected = ship.localToWorld(door.clone()).project(camera);
    expect(projected.x).toBeCloseTo(0);
    expect(projected.y).toBeCloseTo(0);
    expect(camera.position.length()).toBeGreaterThan(118 / 360);
  }
  const direction = camera.quaternion.clone();
  const eagle = new Group();
  eagle.position.set(1, 0, 0);
  controls.update(10, eagle, 0.008, 0.012);
  expect(camera.quaternion.angleTo(direction)).toBeCloseTo(0);
  expect(camera.position.distanceTo(eagle.position)).toBeCloseTo(0.008, 6);
});

it('pans with two fingers and releases all input when returning to the main view', () => {
  const { camera, controls, frame, send, wake } = fixture();
  for (const id of [1, 2]) send('pointerdown', { pointerId: id, clientX: 200 * id, clientY: 200 });
  for (const id of [1, 2]) send('pointermove', { pointerId: id, clientX: 200 * id, clientY: 230 });
  frame();
  expect(new Vector3().project(camera).y * 300).toBeCloseTo(-30);
  controls.dispose();
  wake.mockClear();
  send('keydown', { key: 'ArrowUp' });
  send('wheel', { deltaY: 40 });
  send('pointermove', { pointerId: 2, clientX: 300, clientY: 200 });
  expect(wake).not.toHaveBeenCalled();
});

it('refits a newly watched fighter, keeping the angle and tracking its parent in portrait', () => {
  const { controls, camera, ship, send } = fixture();
  const fighter = new Group();
  ship.add(fighter);
  ship.rotation.z = 0.8;
  controls.update(10, ship, 1, 200, undefined, 1);
  send('keydown', { key: 'ArrowDown' });
  for (let i = 0; i < 10; i++) controls.zoom('in');
  controls.update(10, ship, 1, 200, undefined, 1);
  expect(camera.zoom).toBeGreaterThan(1);
  const direction = camera.quaternion.clone();
  for (const aspect of [1.8, 0.5]) {
    camera.aspect = aspect;
    fighter.position.set(12, 7, aspect);
    controls.update(10, fighter, 0.01, 200, undefined, 5);
    camera.updateMatrixWorld();
    const centre = fighter.getWorldPosition(new Vector3());
    expect(camera.position.distanceTo(centre)).toBeCloseTo(0.0135 / Math.min(1, aspect), 6);
    expect(camera.quaternion.angleTo(direction)).toBeCloseTo(0);
    expect(centre.project(camera).x).toBeCloseTo(0);
    expect(centre.y).toBeCloseTo(0);
  }
  for (let i = 0; i < 25; i++) controls.zoom('out');
  controls.update(10, fighter, 0.01, 200, undefined, 5);
  expect(camera.position.distanceTo(fighter.getWorldPosition(new Vector3()))).toBeGreaterThan(10);
});
