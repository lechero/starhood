import { Line, Mesh, Texture, Vector3, type BufferGeometry, type ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import {
  advanceGrid,
  configure,
  distribute,
  impact,
  initialGrid,
  strikes,
  switchShield,
} from '../../lib/flight/aurora/grid';
import { makeDrill } from './drill';
import { training } from './exercise';
import { explorerGeometry } from './fittings';
import { auroraMaterial } from './mesh';
import { metresPerUnit, section } from './profile';
import { rounds } from './ordnance-flight';
import { illuminate } from './power-lights';
import { fieldLobes, fieldPoint, interceptPoint } from './shield-field';
import { approaches, shieldDuration, shieldReadout, shieldRun } from './shield-run';
import { contactPoint, makeShields } from './shields';
import { weaponHold } from './systems';

describe('Aurora defenses', () => {
  it('discharges on isolation, then draws charging power until reaching the generator health cap', () => {
    const initial = initialGrid();
    const down = switchShield(initial, false);
    expect(distribute(down).rows.shield.power).toBe(0);
    expect(down.shield).toBe(0);
    expect(switchShield(down, false)).toBe(down);
    expect(configure(configure(initial, 'Jump prep'), 'Battle').shield).toBe(0);
    const up = switchShield({ ...down, health: { shield: 72 } }, true);
    expect(distribute(up).rows.shield.power).toBe(37);
    const step = advanceGrid(up, distribute(up), 1);
    expect(step.shield).toBe(4);
    const full = advanceGrid(step, distribute(step), 25);
    expect(full.shield).toBe(72);
    expect(distribute(full).rows.shield.power).toBe(23);
    expect(distribute({ ...full, health: { cooling: 0 } }).shield).toBe(0);
  });

  it.each(strikes)('replays %s with the same losses as damage control without modifying the ship', (kind) => {
    for (const shield of [0, 1, 16, 25, 35.5, 100])
      for (const pd of [0, 100])
        for (const ecm of [0, 100])
          for (const armor of [7, 100]) {
            const state = { ...initialGrid(), shield, health: { pd, ecm, armor } };
            const before = distribute(state);
            const review = shieldRun(before, kind, { review: true });
            const result = impact(state, kind);
            const final = shieldReadout({ ...review, time: shieldDuration });
            expect(final.field).toBe(result.shield);
            expect(final.hull).toBe(result.health.armor);
            expect(final.absorbed + final.stopped + review.hit.damage).toBe(review.hit.energy);
            expect(shieldReadout(review)).toMatchObject({
              field: shield,
              hull: armor,
              loss: 0,
              absorbed: 0,
              stopped: 0,
            });
            expect(state.log).toEqual([]);
            expect(state.health).toEqual({ pd, ecm, armor });
          }
  });

  it('swells the field over the widest part of each body and keeps it clear of every fitting', () => {
    // The aft lobe stands where the after body is widest, and the fore lobe
    // likewise on the forebody.
    const widest = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i).reduce((a, b) => (section(b).w > section(a).w ? b : a));
    expect(Math.abs(fieldLobes.aft - widest(-118, 0))).toBeLessThan(3);
    expect(Math.abs(fieldLobes.fore - widest(20, 118))).toBeLessThan(6);
    const hull = explorerGeometry(true),
      at = hull.attributes.position,
      edge = new Vector3();
    let least = Infinity;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i),
        y = at.getY(i),
        z = at.getZ(i);
      // The field along the ray from the axis through this vertex.
      const beam = Math.abs(fieldPoint(x, 0, edge).y),
        height = fieldPoint(x, Math.PI / 2, edge).z;
      least = Math.min(least, (1 / Math.hypot(y / beam, z / height) - 1) * Math.hypot(y, z));
    }
    // The outer thrust ports come nearest, with over 30 m to spare.
    expect(least * metresPerUnit).toBeGreaterThan(30);
    hull.dispose();
  });

  it('diverts two missiles before the weakened field collapses and exposes the hull', () => {
    const before = distribute(initialGrid());
    const drill = shieldRun(before, 'Missile salvo', { weakened: true });
    const at = (time: number) => shieldReadout({ ...drill, time });
    expect(at(1.9)).toMatchObject({ field: 25, hull: 100, stopped: 30 });
    expect(at(2.31)).toMatchObject({ field: 9, hull: 100 });
    expect(at(2.85)).toMatchObject({ field: 0, stage: 'Field collapse' });
    expect(at(2.85).collapse).toBeGreaterThan(0);
    expect(at(3.9)).toMatchObject({ hull: 69, stage: 'Hull impact', collapse: 0, absorbed: 25 });
    const bare = shieldRun(before, 'Missile salvo', { bypass: true });
    expect(shieldReadout({ ...bare, time: 6 })).toMatchObject({ field: 0, hull: 56, absorbed: 0 });
    expect(before.shield).toBe(100);
  });

  it('projects impacts onto the armor and clears scorch and ripple effects on rewind or exit', () => {
    const dot = new Texture();
    const hull = new Mesh(explorerGeometry(true), auroraMaterial(dot));
    const display = makeShields(hull, dot);
    const field = display.root.getObjectByName('Hybrid shield envelope') as Mesh<BufferGeometry, ShaderMaterial>;
    expect(display.update(100, true, undefined, 0.1, false)).toBe(true);
    expect(display.update(100, true, undefined, 1, false)).toBe(false);
    expect(field.visible).toBe(true);
    for (const site of Object.values(approaches).flat()) {
      const { field, armor, dir } = contactPoint(hull, site.x, site.bearing);
      expect(armor.clone().sub(field).dot(dir)).toBeGreaterThan(0);
      expect(armor.x).toBeCloseTo(site.x);
    }
    const before = distribute(initialGrid());
    const play = shieldRun(before, 'Plasma hit', { reduced: true });
    expect(play.paused).toBe(true);
    display.update(100, true, play, 0, true);
    const u = hull.material.uniforms;
    expect(u.strikes.value[0].w).toBeCloseTo(0.08);
    expect(field.material.uniforms.hits.value[0].w).toBeCloseTo(0.21);
    expect(field.material.uniforms.charge.value).toBe(0.19);
    display.update(100, true, { ...play, time: 0 }, 0, true);
    expect(u.strikes.value[0].w).toBeLessThan(0);
    expect(field.material.uniforms.hits.value[0].w).toBeLessThan(0);
    display.update(100, false, undefined, 0, true);
    expect(u.damageVisible.value).toBe(false);
    expect(display.root.visible).toBe(false);
    display.dispose();
    hull.geometry.dispose();
    hull.material.dispose();
    dot.dispose();
  });

  it('carries the same incoming missile through a finite diversion without a velocity jump', () => {
    const dot = new Texture();
    const hull = new Mesh(explorerGeometry(true), auroraMaterial(dot));
    const display = makeShields(hull, dot);
    const play = shieldRun(distribute(initialGrid()), 'Missile salvo');
    display.update(100, true, play, 0, true);
    const shot = play.contacts[1];
    const incoming = display.root.getObjectByName('Incoming 2')!;
    const body = incoming.children[0];
    const track = incoming.children.find((part) => part instanceof Line)!;
    const sample = (dt: number) => {
      display.update(100, true, { ...play, time: shot.time + dt }, 0, true);
      return body.position.clone().multiplyScalar(metresPerUnit);
    };
    const contact = sample(0);
    const missile = body.children[0] as Mesh;
    const size = missile.geometry.boundingBox!.getSize(new Vector3()).z;
    expect(size * metresPerUnit).toBeCloseTo(rounds.Missiles.length, 4);
    const nose = new Vector3(0, 0, size / 2).applyQuaternion(body.quaternion).add(body.position);
    expect(nose.distanceTo(interceptPoint(shot.x, shot.bearing))).toBeCloseTo(0);
    const before = contact.clone().sub(sample(-0.001)).multiplyScalar(1000);
    const after = sample(0.001).sub(contact).multiplyScalar(1000);
    expect(before.distanceTo(after)).toBeLessThan(0.2);
    expect(sample(0.75).lerp(sample(0.85), 0.5).distanceTo(sample(0.8))).toBeCloseTo(0);
    expect(sample(0)).toEqual(contact);
    expect(track.visible).toBe(true);
    display.update(100, true, { ...play, time: shot.time, camera: 'Impact' }, 0, true);
    expect(track.visible).toBe(false);
    display.dispose();
    hull.geometry.dispose();
    hull.material.dispose();
    dot.dispose();
  });

  it('turns the actual starboard mount toward the intercept and stands down with the circuit off', () => {
    const material = auroraMaterial(),
      dot = new Texture();
    const drill = makeDrill(dot, material);
    const gun = drill.battery.getObjectByName('Mini 6')!;
    const play = shieldRun(distribute(initialGrid()), 'Missile salvo');
    drill.update(undefined, true, { ...play, time: 1.13 });
    const site = play.contacts[0];
    const axis = interceptPoint(site.x, site.bearing).sub(gun.position).normalize();
    expect(new Vector3(1, 0, 0).applyQuaternion(gun.quaternion).dot(axis)).toBeCloseTo(1);
    const state = distribute({ ...initialGrid(), health: { pd: 0 } });
    drill.update(undefined, true, { ...shieldRun(state, 'Missile salvo'), time: 1.13 });
    expect(gun.quaternion.w).toBe(1);
    drill.dispose();
    material.dispose();
    dot.dispose();
  });

  it('gates plasma and flak on their own circuits, sector and playhead', () => {
    const grid = initialGrid();
    const material = auroraMaterial(),
      dot = new Texture();
    const drill = makeDrill(dot, material);
    expect(distribute(grid, { weapon: 'plasma' }).rows.plasma.power).toBe(66);
    expect(weaponHold({ ...grid, health: { cooling: 0 } }, {}, 'Plasma')?.id).toBe('plasma');
    expect(weaponHold({ ...grid, health: { rails: 0 } }, {}, 'Flak')?.id).toBe('rails');
    illuminate(material, distribute({ ...grid, health: { plasma: 0 } }));
    expect(material.uniforms.plasmaPower.value).toBe(0);
    const plasma = training('Plasma', true);
    drill.update(plasma, true);
    expect(drill.battery.getObjectByName('Plasma 1')!.visible).toBe(true);
    expect(drill.battery.getObjectByName('Plasma 2')!.visible).toBe(false);
    const volley = { ...training('Flak', false), time: 0.85, pattern: 'Salvo' as const };
    drill.update(volley, true);
    const spreads = () => drill.battery.getObjectsByProperty('name', 'Canister spread').filter((x) => x.visible);
    expect(spreads()).toHaveLength(8);
    drill.update(volley, false);
    expect(spreads()).toHaveLength(16);
    drill.update(plasma, false);
    expect(spreads()).toHaveLength(0);
    expect(drill.battery.getObjectByName('Plasma 2')!.visible).toBe(true);
    drill.dispose();
    material.dispose();
    dot.dispose();
  });
});
