import { BoxGeometry, Group, Mesh, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { admiralPicker, pickModel, pickShip } from './admiral-pick';

const click = { clientX: 327, clientY: 210, timeStamp: 10, detail: 1 };

it('follows immediately and keeps the original ID if the contact moves before the second click', () => {
  const pick = admiralPicker();
  for (const id of ['fleet/vigil', 'battle/45', 'craft/Eagle Alpha 1', 'aurora', 'flagship']) {
    expect(pick(click, id)).toEqual({ id, close: false });
    expect(pick({ ...click, detail: 2 }, 'fleet/defender')).toEqual({ id, close: true });
  }
  pick(click, 'battle/7');
  expect(pick({ ...click, detail: 2 })).toEqual({ id: 'battle/7', close: true });
});

it('treats separate clicks as independent and leaves navigation hits alone', () => {
  const pick = admiralPicker();
  pick(click, 'battle/1');
  expect(pick(click, 'battle/2')).toEqual({ id: 'battle/2', close: false });
  expect(pick(click)).toBeUndefined();
  expect(pick(click, 'moon')).toEqual({ id: 'moon', close: false });
  expect(pick({ ...click, detail: 2 })).toBeUndefined();
});

it('recognises a nearby second tap on touch screens without a native double-click', () => {
  const pick = admiralPicker();
  const tap = { ...click, pointerType: 'touch' };
  pick(tap, 'battle/8');
  expect(pick({ ...tap, timeStamp: 240, clientX: 335 })).toEqual({ id: 'battle/8', close: true });
  pick(tap, 'battle/8');
  expect(pick({ ...tap, timeStamp: 440 })).toBeUndefined();
  pick(tap, 'battle/8');
  expect(pick({ ...tap, timeStamp: 120, clientX: 220 }, 'battle/5')).toEqual({ id: 'battle/5', close: false });
});

it('can pick a mesh off centre with both overlays hidden and ignores invisible geometry', () => {
  const camera = new PerspectiveCamera(60, 1, 0.01, 100);
  const ship = new Mesh(new BoxGeometry(4, 2, 1));
  ship.position.z = -5;
  const fighter = new Group();
  const wing = new Mesh(new BoxGeometry(0.7, 0.3, 0.2));
  fighter.add(wing);
  fighter.position.set(1, 0, -3);
  ship.updateMatrixWorld();
  fighter.updateMatrixWorld();
  const models = new Map<Group | Mesh, string>([
    [fighter, 'craft/Eagle Alpha 1'],
    [ship, 'flagship'],
  ]);
  expect(pickModel(models, camera, 0.55, 0)).toBe('craft/Eagle Alpha 1');
  wing.visible = false;
  expect(pickModel(models, camera, 0.55, 0)).toBe('flagship');
  expect(pickModel(models, camera, 0.9, 0.95)).toBeUndefined();
});

it('goes through the ships under one place, a click at a time', () => {
  const at = (id: string, x: number, w = 20) => ({ id, x, y: 0, w, h: 20 });
  const hits = [at('fleet/vigil', 0), at('fleet/karuzara', 4), at('fleet/defender', 90), at('moon', 2, 60)];
  // The nearest first, whoever is drawn on top.
  expect(pickShip(hits, 1, 0)?.id).toBe('fleet/vigil');
  expect(pickShip(hits, 1, 0, 'fleet/vigil')?.id).toBe('fleet/karuzara');
  expect(pickShip(hits, 1, 0, 'fleet/karuzara')?.id).toBe('fleet/vigil');
  // A ship picked somewhere else has no turn here, and one alone stays picked.
  expect(pickShip(hits, 1, 0, 'fleet/defender')?.id).toBe('fleet/vigil');
  expect(pickShip(hits, 90, 0, 'fleet/defender')?.id).toBe('fleet/defender');
  expect(pickShip(hits, 28, 0, 'fleet/vigil')?.id).toBe('moon');
  expect(pickShip(hits, 300, 0, 'fleet/vigil')).toBeUndefined();
});
