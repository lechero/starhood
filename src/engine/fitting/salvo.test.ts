import { MeshBasicMaterial, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Loadout } from '../../lib/fitting/hardpoints';
import { newSpeciesShip } from '../new-species/hulls';
import { barrels, mountParts } from './mount';
import { salvo, salvoPlan } from './salvo';
import { refitShip } from './voyage';

const vigil = refitShip('vigil')!;
const on = (fit: Loadout['fit']) => salvoPlan(vigil.frame, { fit });
const length = (v: readonly number[]) => Math.hypot(...v);

describe('a salvo from the range', () => {
  it('fires nothing from empty mounts', () => {
    const plan = on({});
    expect(plan).toEqual({ shots: [], lights: [], drones: [], starts: {}, seconds: 0 });
  });

  it('lets a chain gun run from its own muzzle and break one drone', () => {
    const loadout = { fit: { deck: 'chain-gun' } };
    const [barrel] = barrels(vigil.frame, loadout);
    const { shots, drones, seconds } = salvoPlan(vigil.frame, loadout);
    expect(shots).toHaveLength(24);
    for (const shot of shots) expect(shot.from).toEqual(barrel.at);
    expect(drones).toHaveLength(1);
    expect(drones[0].hit).toBeCloseTo(Math.max(...shots.map((s) => s.start + s.flight)));
    expect(seconds).toBeGreaterThanOrEqual(drones[0].hit);
  });

  it('turns the barrels by the clock, and leaves them as they were', () => {
    const skin = new MeshBasicMaterial();
    const parts = mountParts(vigil.frame, { fit: { deck: 'chain-gun' } }, skin);
    const barrels = parts.root.children.find((mesh) => mesh.name.endsWith(', barrels')) as InstancedMesh;
    const place = () => [...barrels.instanceMatrix.array];
    const still = place();
    parts.turn(1, { deck: 0 });
    const turned = place();
    expect(turned).not.toEqual(still);
    // The same moment gives the same picture, whatever was drawn before it.
    parts.turn(0.4, { deck: 0 });
    parts.turn(1, { deck: 0 });
    expect(place()).toEqual(turned);
    // A gun that opens fire later is as far on as an early one was.
    parts.turn(1.5, { deck: 0.5 });
    place().forEach((v, i) => expect(v).toBeCloseTo(turned[i], 5));
    parts.turn(9, { deck: 0 });
    place().forEach((v, i) => expect(v).toBeCloseTo(still[i], 5));
    parts.dispose();
  });

  it('charges a MAC coil by coil before the slug leaves', () => {
    const valor = newSpeciesShip('tns-valor')!;
    const mount = valor.frame.hardpoints.find((p) => valor.standard.fit[p.id]?.startsWith('mac') && !p.builtIn)!;
    const { shots, lights } = salvoPlan(valor.frame, { fit: { [mount.id]: valor.standard.fit[mount.id] } });
    const first = Math.min(...shots.map((s) => s.start));
    const coils = lights.filter((l) => !l.wave && l.start < first - 0.1);
    expect(coils.length).toBeGreaterThan(3);
    for (const [i, coil] of coils.slice(1).entries()) expect(coil.start).toBeGreaterThan(coils[i].start);
  });

  it('draws a beam from the mouth to the target at once, and gathers light before a pulse beam', () => {
    const bow = { ...vigil.frame.hardpoints[0], id: 'bow', facing: [1, 0, 0] as Vec3, builtIn: undefined };
    const fire = (part: string) =>
      salvoPlan({ ...vigil.frame, hardpoints: [{ ...bow, mount: 'fixed' }] }, { fit: { bow: part } });
    const beam = fire('particle-l').shots[0];
    // The tail leaves the gun long after the head has arrived.
    expect(beam.flight * beam.tail).toBeGreaterThan(3 * beam.flight);
    const pulse = fire('pulse-beam');
    expect(pulse.shots).toHaveLength(1);
    expect(Math.min(...pulse.lights.map((l) => l.start))).toBeLessThan(pulse.shots[0].start - 1);
    expect(fire('coil-s').shots.length).toBeGreaterThan(5);
  });

  it('sends a missile out of its door and only then toward the target', () => {
    const { shots } = on({ bay: 'cells-m' });
    expect(shots.length).toBeGreaterThan(0);
    const [point] = vigil.frame.hardpoints.filter((p) => p.id === 'bay');
    for (const { from, by, to } of shots) {
      const out = by.map((v, i) => v - from[i]);
      const along = out.reduce((sum, v, i) => sum + v * point.up[i], 0);
      expect(along / length(out)).toBeGreaterThan(0.9);
      expect(length(to.map((v, i) => v - from[i]))).toBeGreaterThan(150);
    }
  });

  it('shows a laser only at its eye and its target', () => {
    const { shots, lights } = on({ deck: 'pdl' });
    expect(shots).toEqual([]);
    expect(lights.length).toBeGreaterThan(0);
  });

  it('draws the biggest battery with a few calls', () => {
    const carrier = newSpeciesShip('tns-thanatos')!;
    const skin = new MeshBasicMaterial();
    const parts = mountParts(carrier.frame, carrier.standard, skin);
    const guns = salvo(carrier.frame, carrier.standard, skin);
    expect(parts.root.children.length + guns.root.children.length).toBeLessThan(40);
    expect(guns.update(0.5, 0.001)).toBe(true);
    expect(guns.update(guns.seconds + 1, 0.001)).toBe(false);
    expect(guns.root.visible).toBe(false);
    guns.dispose();
    parts.dispose();
  });
});
