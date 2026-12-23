import { Box3, Line, Mesh, ShaderMaterial, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { modelMetres } from '../capitals';
import { lengthM, slot } from './airframes';
import { makeDrill } from './drill';
import { drillReport, launchAt, training } from './exercise';
import { burnState, gravity } from './flight-physics';
import { interceptorGeometry } from './interceptors';
import { cellRadius, cells, missileBanks, tubeRadius } from './launchers';
import { roundGeometry } from './ordnance';
import { droneRadius, lanes, rounds, roundState, type Round } from './ordnance-flight';
import { metresPerUnit } from './profile';

it('opens every missile cover clear of its neighbours and the fighter lanes', () => {
  const drill = makeDrill(new Texture(), new ShaderMaterial());
  const frame = { ...training('Missiles', false), pattern: 'Salvo' as const };
  for (const time of [0, 0.12, 0.24, 0.32, 0.45]) {
    drill.update({ ...frame, time }, false);
    const lids = cells.map((_, i) => new Box3().setFromObject(drill.battery.getObjectByName('Cell ' + (i + 1))!, true));
    for (const [i, lid] of lids.entries()) {
      expect(Math.max(-lid.min.y, lid.max.y)).toBeLessThan(slot.inner);
      for (const other of lids.slice(0, i)) expect(lid.intersectsBox(other), 'lid ' + (i + 1)).toBe(false);
    }
  }
  drill.dispose();
});

it('separates all twelve rounds and range targets in a simultaneous three-bank salvo', () => {
  expect(missileBanks).toHaveLength(3);
  for (const index of missileBanks.keys()) expect(cells.filter((c) => c.bank === index)).toHaveLength(4);
  const salvo = lanes.Missiles;
  expect(salvo).toHaveLength(12);
  for (const [i, a] of salvo.entries()) {
    for (const b of salvo.slice(0, i)) {
      expect(new Vector3(...a.target).distanceTo(new Vector3(...b.target))).toBeGreaterThan(2 * droneRadius);
      let gap = Infinity;
      for (let t = 0; t < Math.min(a.impact, b.impact); t += 0.04) {
        const pa = new Vector3(...roundState(a, t).position);
        const pb = new Vector3(...roundState(b, t).position);
        gap = Math.min(gap, pa.distanceTo(pb));
      }
      expect(gap).toBeGreaterThan(rounds.Missiles.span);
    }
  }
});

it('fits the actual openings, in the stowage order given by Brown', () => {
  function fighter(type: 'corinari' | 'takaran' | 'falcon') {
    const geometry = interceptorGeometry(type);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!.getSize(new Vector3());
    geometry.dispose();
    const length = type === 'falcon' ? modelMetres.falcon : lengthM[type];
    return (length * length * box.y) / box.x;
  }
  function footprint(kind: Round) {
    const shape = roundGeometry(kind);
    shape.computeBoundingBox();
    const size = shape.boundingBox!.getSize(new Vector3()).multiplyScalar(metresPerUnit);
    const v = shape.attributes.position;
    let radius = 0;
    for (let i = 0; i < v.count; i++) radius = Math.max(radius, Math.hypot(v.getX(i), v.getY(i)));
    expect(radius).toBeLessThan(kind === 'Missiles' ? cellRadius : tubeRadius);
    expect(size.z).toBeCloseTo(rounds[kind].length, 4);
    expect(size.x).toBeCloseTo(rounds[kind].span, 4);
    shape.dispose();
    return size.z * size.x;
  }
  const missile = footprint('Missiles');
  const torpedo = footprint('Torpedoes');
  expect(fighter('falcon')).toBeGreaterThan(missile);
  expect(missile).toBeGreaterThan(torpedo);
  expect(torpedo).toBeGreaterThan(Math.max(fighter('corinari'), fighter('takaran')));
});

it.each(['Missiles', 'Torpedoes'] as const)('conserves momentum through release, burn and cutoff for %s', (kind) => {
  for (const lane of lanes[kind]) {
    const { burn, spec, cutoff, impact } = lane;
    const axis = new Vector3(...burn.velocity).normalize();
    const origin = new Vector3(...lane.mouth);
    const nose = new Vector3(...burn.position).addScaledVector(axis, spec.length / 2);
    expect(nose.distanceTo(origin)).toBeCloseTo(0);
    const start = roundState(lane, burn.ignition);
    expect(start.velocity).toEqual(burn.velocity);
    expect(new Vector3(...start.position).sub(origin).dot(axis)).toBeGreaterThan(spec.length / 2);
    expect(roundState(lane, burn.ignition - 0.01).load).toBe(0);
    expect(roundState(lane, cutoff - 0.01).load).toBeCloseTo(spec.g);
    const coast = roundState(lane, cutoff);
    const end = roundState(lane, impact);
    expect(coast.load).toBe(0);
    expect(impact).toBeGreaterThan(cutoff);
    expect(end.velocity).toEqual(coast.velocity);
    expect(end.deltaV).toBeCloseTo(spec.g * gravity * burn.duration);
    const travel = new Vector3(...end.position).distanceTo(new Vector3(...coast.position));
    expect(travel).toBeCloseTo(coast.speed * (impact - cutoff));
    const gap = new Vector3(...end.position).distanceTo(new Vector3(...lane.target));
    expect(gap).toBeCloseTo(spec.length / 2 + droneRadius);
    for (const t of [burn.ignition, 1, cutoff, impact - 0.05]) {
      const dt = 1e-5;
      const before = burnState(burn, t - dt);
      const after = burnState(burn, t + dt);
      const state = burnState(burn, t);
      const drift: [number, number, number] = [8100, -4200, 670];
      const moving = burnState(burn, t, drift);
      for (let j = 0; j < 3; j++) {
        expect((after.position[j] - before.position[j]) / (2 * dt)).toBeCloseTo(state.velocity[j], 2);
        expect(moving.velocity[j] - state.velocity[j]).toBeCloseTo(drift[j]);
        expect(moving.position[j] - state.position[j]).toBeCloseTo(drift[j] * t);
      }
    }
  }
});

it.each(['Missiles', 'Torpedoes'] as const)(
  'synchronizes %s meshes, tracks, flame and tally through rewind',
  (weapon) => {
    const material = new ShaderMaterial();
    const dot = new Texture();
    const drill = makeDrill(dot, material);
    const lane = lanes[weapon][0];
    const start = launchAt(0, weapon === 'Missiles');
    const play = training(weapon, false);
    const group = drill.battery.getObjectByName('Ordnance 1')!;
    const body = group.children[0];
    const track = group.children.find((part) => part instanceof Line)!;
    const show = (age: number) => {
      const frame = { ...play, time: start + age, camera: 'Range' as const };
      drill.update(frame, true);
      return drillReport(frame, true);
    };
    show(1.1);
    const trail = track.geometry.attributes.position;
    const history = trail.array.slice();
    expect(new Vector3().fromBufferAttribute(trail, 0).distanceTo(body.position)).toBeLessThan(1e-5);
    expect(body.scale.toArray()).toEqual([1, 1, 1]);
    expect(body.children[2].visible).toBe(true);
    show(lane.cutoff + 0.01);
    expect(body.children[2].visible).toBe(false);
    expect(track.visible).toBe(true);
    const solid = body.children.find((o) => o instanceof Mesh && o.visible) as Mesh;
    expect(solid.geometry.boundingBox!.getSize(new Vector3()).z * metresPerUnit).toBeCloseTo(lane.spec.length, 4);
    expect(show(lane.impact - 0.001).hits).toBe(0);
    expect(body.visible).toBe(true);
    expect(show(lane.impact).hits).toBe(1);
    expect(body.visible || track.visible).toBe(false);
    show(1.1);
    expect(trail.array).toEqual(history);
    drill.update({ ...play, time: start + 1.1 }, true);
    expect(track.visible).toBe(false);
    drill.dispose();
    material.dispose();
    dot.dispose();
  },
);
