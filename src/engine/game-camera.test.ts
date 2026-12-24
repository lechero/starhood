import { describe, expect, it } from 'vitest';
import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { gameCombat } from './game-combat';
import { deckScale, launchTubes } from './aurora/airframes';
import { gameCamera, inFormation } from './game-camera';
import { advance, ready, training } from '~/lib/game/patrol';
import { command, launchTime } from '~/lib/game/combat';
import { layout, stopFor, views, zoomStep } from '~/lib/game/layout';

const box = layout(1280, 720);
function setup() {
  const target = new EventTarget();
  const camera = gameCamera(target as HTMLElement, () => {});
  const turn = (key: string, count: number) => {
    for (let i = 0; i < count; i++) target.dispatchEvent(Object.assign(new Event('keydown'), { key }));
  };
  return { ...camera, turn };
}

describe('game camera', () => {
  it('moves through the two overview stops in both directions', () => {
    let i = stopFor('Flight', true);
    i = zoomStep(i, -1);
    expect(views[i].mode).toBe('Tactical');
    i = zoomStep(i, -1);
    expect(views[i].mode).toBe('Navigation');
    expect(zoomStep(i, -1)).toBe(i);
    expect(views[zoomStep(zoomStep(i, 1), 1)].mode).toBe('Flight');
    expect(zoomStep(views.length - 1, 1)).toBe(views.length - 1);
  });

  it('starts overhead and projects the target on its 3D mesh after orbiting', () => {
    const orbit = setup();
    const p = training(ready());
    const draw = () => orbit.frame(p, views[1], false, box, 0, 1, true);
    const top = draw();
    expect(top.b).toBe(0);
    expect(top.overlay.ship.y).toBeCloseTo(box.y);
    orbit.turn('ArrowLeft', 5);
    orbit.turn('ArrowDown', 6);
    const tilted = draw();
    expect(tilted.b).toBeGreaterThan(0.5);
    const projected = inFormation(p.contacts[0]).project(orbit.camera);
    const contact = tilted.overlay.contacts[0];
    expect(contact.x).toBeCloseTo(((1 + projected.x) * box.w) / 2);
    expect(contact.y).toBeCloseTo(((1 - projected.y) * box.h) / 2);
    expect(contact.x).not.toBeCloseTo(top.overlay.contacts[0].x);
    expect(orbit.frame(p, views[0], false, box, 0, 1, true).b).toBe(0);
    orbit.dispose();
  });

  it.each([
    [1280, 720],
    [375, 667],
    [800, 1024],
  ])('keeps the route on screen while turning at %i by %i', (w, h) => {
    const orbit = setup(),
      viewport = layout(w, h);
    const draw = () => orbit.frame(ready(), views[0], false, viewport, 0, 1, true).overlay.map;
    const points = draw();
    expect(points[0].x).toBeLessThan(points[4].x);
    for (let i = 0; i < 30; i++) {
      orbit.turn('ArrowLeft', 2);
      orbit.turn(i < 15 ? 'ArrowDown' : 'ArrowUp', 1);
      const points = draw();
      expect(points.every(({ x, y, r }) => x > r && x + r < w && y > r && y + r < h)).toBe(true);
    }
    orbit.dispose();
  });

  it('opens the inner patrol doors and holds true scale until both Eagles clear the bow', () => {
    const ship = new Group();
    const material = new MeshBasicMaterial();
    const combat = gameCombat(ship, material);
    let p = command(training(ready()), 'fighters');
    const seen = new Set<number>();
    for (let i = 0; i < 140; i++) {
      p = advance(p, 1 / 60);
      combat.draw(p, 1, 0, false);
      for (const [j, f] of p.wing.entries()) {
        const craft = combat.root.getObjectByName('Patrol Eagle ' + (j + 1))!;
        const centre = craft.getWorldPosition(new Vector3());
        if (!craft.visible || Math.abs(centre.x - launchTubes[0].x) > 2) continue;
        seen.add(f.side);
        const door = ship.getObjectByName('Lane door A' + (f.side < 0 ? 1 : 2))!;
        // Drawn back by more than its own length.
        const { aft, fore } = launchTubes[0].door;
        expect(door.position.x).toBeLessThan(-Math.max(...fore.map((x, i) => x - aft[i])));
        expect(centre.y).toBeCloseTo(f.side * launchTubes[0].y);
        expect(craft.getWorldScale(new Vector3()).x).toBeCloseTo(deckScale('eagle'));
      }
    }
    expect(seen.size).toBe(2);
    for (const i of [1, 2]) expect(ship.getObjectByName('Lane door A' + i)!.position.x).toBeCloseTo(0);
    combat.dispose();
    material.dispose();
  });

  it('keeps a launched Eagle in focus without restarting the sortie on scale changes', () => {
    const orbit = setup();
    let p = command(training(ready()), 'fighters');
    for (let t = 0; t < launchTime + 0.3; t += 0.05) p = advance(p, 0.05);
    expect(p.wing[0].z).toBeGreaterThan(0);
    const time = p.time;
    orbit.frame(p, views[5], true, box, 0, 1, true);
    const eagle = inFormation(p.wing[0]).project(orbit.camera);
    expect(eagle.x).toBeCloseTo(0);
    expect(((1 - eagle.y) * box.h) / 2).toBeCloseTo(box.y);
    const switching = orbit.frame(p, views[1], false, box, 0, 0.1, false);
    expect(switching.overview).toBeGreaterThan(0);
    expect(switching.overview).toBeLessThan(1);
    const wide = orbit.frame(p, views[2], false, box, 0, 1, true);
    expect(wide.overlay.contacts.every((m) => m.visible)).toBe(true);
    expect(p.time).toBe(time);
    orbit.dispose();
  });
});
