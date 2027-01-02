import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { idle, type Stick } from './aurora/helm';
import { closest, flySpeed, shipFreeView, standoff, widest } from './ship-free-view';

function fixture(open?: (controls: ReturnType<typeof shipFreeView>, camera: PerspectiveCamera) => void) {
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
  open?.(controls, camera);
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

it('flies the lens by hand, slowing as it closes on the hull, and rides along with the ship', () => {
  const { camera, ship, controls, send, frame } = fixture();
  // The deck is a tenth of a length above the keel line.
  ship.add(new Mesh(new BoxGeometry(0.9, 0.3, 0.2)));
  frame();
  controls.fly(true);
  expect(controls.mode).toBe('fly');
  frame();
  // It starts where the orbit stood, looking the same way, on a plain lens.
  expect(camera.position.z).toBeCloseTo(1);
  expect(camera.zoom).toBe(1);
  const tick = () => controls.update(1 / 60, ship, 1, 1, undefined, undefined, 1 / 60);
  send('keydown', { code: 'KeyW', key: 'w' });
  for (let i = 0; i < 60; i++) tick();
  const closing = 1 - camera.position.z;
  expect(closing).toBeGreaterThan(0.3);
  expect(camera.position.x).toBeCloseTo(0);
  // Held for a minute it stops just short of the deck it looks at, with the deck still in view.
  for (let i = 0; i < 3600; i++) tick();
  expect(camera.position.z - 0.1).toBeCloseTo(standoff, 6);
  expect(camera.near).toBeLessThan(standoff);
  send('keyup', { code: 'KeyW', key: 'w' });
  // Sideways and up are the lens's own axes. Looking down, its right is the ship's bow.
  send('keydown', { code: 'KeyD', key: 'd' });
  for (let i = 0; i < 30; i++) tick();
  send('keyup', { code: 'KeyD', key: 'd' });
  expect(camera.position.x).toBeGreaterThan(0);
  expect(camera.position.y).toBeCloseTo(0);
  // With the keys let go it glides to a stop.
  for (let i = 0; i < 120; i++) tick();
  const rest = camera.position.clone();
  expect(tick()).toBe(false);
  expect(camera.position.distanceTo(rest)).toBe(0);
  // It keeps its place on the hull while she moves and turns.
  const place = ship.worldToLocal(rest.clone());
  ship.position.set(4, -3, 2);
  ship.rotation.z = 1.2;
  ship.updateMatrixWorld();
  tick();
  expect(camera.position.distanceTo(ship.localToWorld(place.clone()))).toBeCloseTo(0, 9);
});

it('carries a flying lens toward the hull with the wheel and orbits on from where it stops', () => {
  const { camera, ship, controls, send, frame } = fixture();
  ship.add(new Mesh(new BoxGeometry(0.9, 0.3, 0.2)));
  frame();
  controls.fly(true);
  frame();
  send('wheel', { deltaY: -100 });
  frame();
  // A sixth of the way to the deck, which is 0.9 below.
  expect(1 - camera.position.z).toBeCloseTo(0.9 * (1 - Math.exp(-0.16)), 6);
  controls.zoom('in');
  frame();
  const flown = camera.position.clone();
  expect(flown.z).toBeLessThan(0.75);
  // Shift and a drag slide it across the hull.
  send('pointerdown', { pointerId: 1, clientX: 400, clientY: 300 });
  send('pointermove', { pointerId: 1, clientX: 430, clientY: 300, shiftKey: true });
  send('pointerup', { pointerId: 1 });
  frame();
  expect(camera.position.x).toBeLessThan(flown.x);
  expect(camera.position.z).toBeCloseTo(flown.z, 9);
  const slid = camera.position.clone();
  const direction = camera.quaternion.clone();
  controls.fly(false);
  expect(controls.mode).toBe('orbit');
  frame();
  // Back in orbit the lens has not moved, and it turns about the deck below it.
  expect(camera.position.distanceTo(slid)).toBeCloseTo(0, 6);
  expect(camera.quaternion.angleTo(direction)).toBeCloseTo(0);
  expect(camera.zoom).toBeCloseTo(1);
  send('keydown', { key: 'ArrowDown' });
  frame();
  expect(camera.position.distanceTo(new Vector3(slid.x, 0, 0.1))).toBeCloseTo(slid.z - 0.1, 6);
  // Flying keys mean nothing to an orbit.
  send('keydown', { code: 'KeyW', key: 'w' });
  const still = camera.position.clone();
  frame();
  expect(camera.position.distanceTo(still)).toBe(0);
});

it('sets the pace of a flying lens by what lies ahead', () => {
  expect(flySpeed(10, 1477)).toBeCloseTo(11);
  expect(flySpeed(0, 1477)).toBeCloseTo(1477 * 4e-4);
  expect(flySpeed(1e6, 1477)).toBeCloseTo(1477 * 0.75);
  expect(flySpeed(undefined, 1477)).toBeCloseTo(1477 / 4);
});

it('rides astern of a fighter under the pilot’s hand and gives the keys to the stick', () => {
  const { camera, controls, send, ship } = fixture();
  const fighter = new Group();
  ship.add(fighter);
  fighter.position.set(2, 1, 0.5);
  const sticks: Stick[] = [];
  controls.chase((stick) => sticks.push(stick));
  expect(controls.mode).toBe('chase');
  const tick = () => {
    const moving = controls.update(1 / 60, fighter, 0.01, 1, undefined, undefined, 1 / 60);
    camera.updateMatrixWorld();
    return moving;
  };
  tick();
  tick();
  const centre = fighter.getWorldPosition(new Vector3());
  const ahead = () => new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const above = () => new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  // Behind her tail and a little above, looking along her nose with her canopy up.
  expect(ahead().x).toBeCloseTo(1);
  expect(above().z).toBeCloseTo(1);
  expect(camera.position.x - centre.x).toBeCloseTo(-0.034, 6);
  expect(camera.position.y - centre.y).toBeCloseTo(0, 9);
  expect(camera.position.z - centre.z).toBeCloseTo(0.034 * 0.15, 6);
  expect(camera.zoom).toBe(1);
  // W and the arrows fly her. The arrows no longer turn the camera.
  send('keydown', { code: 'KeyW', key: 'w' });
  expect(sticks.at(-1)).toMatchObject({ thrust: 1, yaw: 0 });
  send('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' });
  expect(sticks.at(-1)).toMatchObject({ thrust: 1, yaw: -1 });
  tick();
  expect(ahead().x).toBeCloseTo(1);
  send('keyup', { code: 'KeyW', key: 'w' });
  expect(sticks.at(-1)).toMatchObject({ thrust: 0, yaw: -1 });
  // A key with Ctrl or Cmd held is the browser's, not the pilot's.
  const before = sticks.length;
  send('keydown', { code: 'KeyR', key: 'r', metaKey: true });
  expect(sticks).toHaveLength(before);
  // She turns to port. The camera comes round behind her a moment later.
  fighter.rotation.z = Math.PI / 2;
  tick();
  expect(ahead().y).toBeGreaterThan(0);
  expect(ahead().y).toBeLessThan(0.5);
  for (let i = 0; i < 240; i++) tick();
  expect(ahead().y).toBeCloseTo(1, 5);
  expect(camera.position.y - centre.y).toBeCloseTo(-0.034, 5);
  // Losing the keyboard lets every key go.
  send('blur', {});
  expect(sticks.at(-1)).toEqual(idle());
  send('keydown', { code: 'KeyX', key: 'x' });
  expect(sticks.at(-1)).toMatchObject({ brake: true });
  // Handing her back releases the stick and returns to the orbit it left.
  controls.chase();
  expect(sticks.at(-1)).toEqual(idle());
  expect(controls.mode).toBe('orbit');
  const count = sticks.length;
  send('keydown', { code: 'KeyW', key: 'w' });
  expect(sticks).toHaveLength(count);
});

/** What the middle of the view points at, as a direction. */
function sight(camera: PerspectiveCamera) {
  camera.updateMatrixWorld();
  return new Vector3(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
}

it('takes up a free look where the main view stands, without a jump', () => {
  const stood = new Vector3(0.3, -2, 0.9);
  let way = new Vector3();
  const { camera, bearing } = fixture((controls, camera) => {
    camera.up.set(0, 0, 1);
    camera.position.copy(stood);
    camera.lookAt(0.05, 0, 0.1);
    way = sight(camera);
    controls.look(true);
  });
  expect(camera.position.distanceTo(stood)).toBeCloseTo(0);
  expect(sight(camera).angleTo(way)).toBeCloseTo(0);
  expect(camera.zoom).toBe(1);
  expect(bearing).toEqual({ azimuth: 0, polar: 0 });
});

it('stands beside her when the main view is too far off to see her', () => {
  const { camera } = fixture((controls, camera) => {
    camera.position.set(0, -400, 30);
    controls.look(true);
  });
  expect(camera.position.length()).toBeLessThan(3);
  expect(new Vector3().project(camera).length()).toBeLessThan(1.01);
});

it('turns on the spot with the sky under the finger, and rides along with her', () => {
  const { camera, controls, ship, send, frame } = fixture((controls, camera) => {
    camera.up.set(0, 0, 1);
    camera.position.set(0, -2, 0);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    controls.look(true);
  });
  const star = sight(camera).multiplyScalar(1e5).add(camera.position);
  const drag = (x: number, y: number) => {
    send('pointerdown', { pointerId: 1, clientX: 400, clientY: 300 });
    send('pointermove', { pointerId: 1, clientX: 400 + x, clientY: 300 + y });
    send('pointerup', { pointerId: 1 });
    frame();
    return star.clone().project(camera);
  };
  expect(drag(40, 0).x).toBeGreaterThan(0.1);
  controls.reset();
  frame();
  expect(star.clone().project(camera).x).toBeCloseTo(0);
  const down = drag(0, 40);
  expect(down.y).toBeLessThan(-0.1);
  expect(down.x).toBeCloseTo(0);
  expect(camera.position.y).toBeCloseTo(-2);
  // Shift slides an orbit. Here there is nothing to slide.
  send('keydown', { key: 'ArrowRight', shiftKey: true });
  frame();
  expect(camera.position.y).toBeCloseTo(-2);
  ship.position.set(3, 1, 0);
  frame();
  expect(camera.position.x).toBeCloseTo(3);
  expect(camera.position.y).toBeCloseTo(-1);
});

it('closes the lens of a free look and turns it more finely, and goes back to circling her', () => {
  const { camera, controls, send, frame } = fixture((controls) => controls.look(true));
  const turn = () => {
    const before = camera.quaternion.clone();
    send('pointerdown', { pointerId: 1, clientX: 400, clientY: 300 });
    send('pointermove', { pointerId: 1, clientX: 400, clientY: 310 });
    send('pointerup', { pointerId: 1 });
    frame();
    return camera.quaternion.angleTo(before);
  };
  const stood = camera.position.clone();
  const wide = turn();
  for (let i = 0; i < 20; i++) controls.zoom('in');
  frame();
  expect(camera.zoom).toBeCloseTo(closest);
  // One more frame lets the drag know how close the lens is.
  camera.updateProjectionMatrix();
  frame();
  expect(turn()).toBeCloseTo(wide / closest, 3);
  for (let i = 0; i < 30; i++) controls.zoom('out');
  frame();
  expect(camera.zoom).toBeCloseTo(widest);
  expect(camera.position.distanceTo(stood)).toBeCloseTo(0);
  controls.look(false);
  frame();
  expect(controls.mode).toBe('orbit');
  expect(new Vector3().project(camera).x).toBeCloseTo(0);
  expect(new Vector3().project(camera).y).toBeCloseTo(0);
});
