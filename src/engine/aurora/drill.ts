import { interceptPoint } from './shield-field';
import type { ShieldRun } from './shield-run';
import {
  Vector3,
  AdditiveBlending,
  DoubleSide,
  Group,
  Line,
  MeshBasicMaterial,
  RingGeometry,
  Mesh,
  Sprite,
  type Material,
  type Texture,
} from 'three';
import { cells, defenses, mountGeometry, muzzles, turrets, railSlope, plasmaPorts } from './fittings';
import { canister, flakTemplate } from './flak';
import { rangeEffects } from './range-effects';
import {
  rail,
  plasma,
  plasmaStart,
  mini as point,
  railStart,
  launchAt,
  miniStart,
  barrelDelay,
  type Pattern,
  type Exercise,
} from './exercise';
import { makeOrdnance } from './ordnance';
import { ramp } from './sortie';

// Moving hardware stays on the full-resolution hull between exercises.
// Each gun has its own local firing axis, muzzle bloom and finite tracer.
export function makeDrill(dot: Texture, material: Material) {
  const battery = new Group();
  const quad = mountGeometry('quad'),
    mini = mountGeometry('defense'),
    lid = mountGeometry('cover');
  const tube = mountGeometry('barrel');
  const effects = rangeEffects(dot, material);
  const createSpray = flakTemplate();
  let flak = false;
  let pattern: Pattern = 'Ripple';
  const quads = turrets.map(({ x, y, side }, index) => {
    const bank = new Group();
    bank.name = 'Quad ' + (index + 1);
    bank.position.set(x, y, 0);
    bank.scale.y = side;
    const turret = new Mesh(quad, material);
    bank.add(turret);
    battery.add(bank);
    const shots = muzzles.map(([dx, reach, h], i) => {
      const muzzle = new Group(),
        slider = new Mesh(tube, material);
      slider.name = 'Rail ' + (index + 1) + ' · ' + (i + 1);
      muzzle.position.set(dx, reach, h);
      muzzle.rotation.x = Math.atan(railSlope);
      bank.add(muzzle, slider);
      const fire = effects.shot(muzzle, 0xffa43d, 'rail');
      let fan: ReturnType<typeof canister> | undefined;
      return (age: number) => {
        const kick = 1.28 * ramp(age, 0, 0.026) * (1 - ramp(age, 0.026, 0.257));
        slider.position.set(dx, reach - kick, h - kick * railSlope);
        if (flak && !fan) fan = canister(muzzle, effects, dx, h - 9.25, createSpray);
        fan?.(flak ? age : -2);
        fire(flak ? -1 : age, rail.travel, rail.reach, 0.46);
        return kick;
      };
    });
    const target = effects.target(battery, 5.25);
    return (time: number, docked: boolean) => {
      const enabled = time >= 0 && (!docked || side < 0);
      // Lock the bearing while a volley is in flight.
      const clock = time - railStart(index, pattern);
      const cycle = Math.min(rail.count - 1, Math.floor(Math.max(0, clock) / rail.period));
      const local = clock - cycle * rail.period;
      const angle =
        0.29 *
        (ramp(time, 0, 0.4) - 2 * ramp(clock, 1.08, 1.54) + 2 * ramp(clock, 2.66, 3.12) - ramp(clock, 4.24, 4.72));
      bank.rotation.z = enabled ? angle : 0;
      let kick = 0;
      shots.forEach((fire, i) => {
        kick = Math.max(kick, fire(enabled ? local - barrelDelay(i, pattern) : -1));
      });
      turret.position.y = -kick * 0.145;
      const hit = local - rail.travel - barrelDelay(muzzles.length - 1, pattern);
      target.update(enabled && !flak ? hit : -10, 1.22);
      if (!target.root.visible) return;
      // The target stays on the firing solution while the turret slews back.
      const bearing = cycle === 1 ? -0.29 : 0.29;
      const d = (14 + rail.reach / Math.hypot(1, railSlope)) * side;
      const drift = Math.max(0, -hit - 0.4);
      target.root.position.set(
        x - d * Math.sin(bearing) + drift * 18,
        y + d * Math.cos(bearing),
        9.25 + rail.reach * railSlope + drift * 8,
      );
      target.root.rotation.z = bearing;
    };
  });
  const aimPoint = new Vector3();
  const minis = defenses.map(({ x, y, z, side }, index) => {
    const base = new Group();
    base.name = 'Mini ' + (index + 1);
    base.position.set(x, y, z + 1.36);
    battery.add(base);
    const gun = new Mesh(mini, material);
    const nozzle = new Group();
    gun.position.z = -1.36;
    nozzle.position.set(4.06, 0, 0);
    nozzle.rotation.z = -Math.PI / 2;
    base.add(gun, nozzle);
    const fire = effects.shot(nozzle, 0x68eaff, 'pulse');
    const target = effects.target(battery, 2.52);
    return (time: number, docked: boolean, defense?: ShieldRun) => {
      // The aft starboard mount also fires the defensive intercept in the shield range.
      const threat = index === 2 && defense?.contacts.find((c) => c.intercepted && c.counter === 'pd');
      if (defense && threat) {
        const age = defense.time - threat.time + point.travel;
        interceptPoint(threat.x, threat.bearing, aimPoint).sub(base.position);
        const turn = ramp(age, -0.64, -0.21) * (1 - ramp(age, 0.42, 1.04));
        const yaw = Math.atan2(aimPoint.y, aimPoint.x);
        const pitch = Math.atan2(aimPoint.z, Math.hypot(aimPoint.x, aimPoint.y));
        base.rotation.set(0, -pitch * turn, yaw * turn, 'ZYX');
        gun.position.x = age >= 0 ? -0.35 * (1 - ramp(age, 0, 0.13)) : 0;
        fire(age, point.travel, aimPoint.length() - nozzle.position.x, 0.63);
        target.update(-10, 0);
        return;
      }
      base.rotation.y = 0;
      const enabled = time >= 0 && (!docked || side < 0);
      const clock = time - miniStart(index, pattern);
      const sweep = Math.min(point.count - 1, Math.floor(Math.max(0, clock) / point.period));
      const age = clock - point.period * sweep;
      const bearing = (i: number) => 1.4 + 0.42 * Math.sin(i + 0.4 * index);
      const aim = bearing(sweep) + (bearing(sweep + 1) - bearing(sweep)) * ramp(age, 0.42, 0.62);
      base.rotation.z = enabled ? side * aim * ramp(time, 0, 0.37) * (1 - ramp(time, 5.61, 5.98)) : 0;
      gun.position.x = enabled && age >= 0 ? -0.35 * (1 - ramp(age, 0, 0.13)) : 0;
      fire(enabled ? age : -1, point.travel, point.reach, 0.47);
      const impact = age - point.travel;
      const next = impact > 0.18 && sweep < point.count - 1;
      const t = next ? impact - point.period : impact;
      target.update(enabled ? t : -10, 0.44, 0.18);
      if (!target.root.visible) return;
      const a = side * bearing(sweep + (next ? 1 : 0));
      const d = 4.06 + point.reach + Math.max(0, -t) * 76;
      target.root.position.set(x + d * Math.cos(a), y + d * Math.sin(a), z + 1.36 + Math.max(0, -t) * 12);
      target.root.rotation.z = a - Math.PI / 2;
    };
  });
  const collars = plasmaPorts.map(({ x, y, z, side }, index) => {
    const gun = new Group();
    gun.name = 'Plasma ' + (index + 1);
    gun.position.set(x, y, z);
    gun.rotation.z = -Math.PI / 2;
    battery.add(gun);
    const fire = effects.shot(gun, 0x33dfff, 'plasma');
    const target = effects.target(gun, 5.6);
    const light = new MeshBasicMaterial({
      color: 0x42caff,
      blending: AdditiveBlending,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const shape = new RingGeometry(0.87, 1, 44);
    const waves = Array.from({ length: 3 }, () => {
      const band = new Mesh(shape, light);
      band.rotation.x = Math.PI / 2;
      gun.add(band);
      return band;
    });
    return (time: number, docked: boolean) => {
      gun.visible = time >= 0 && (!docked || side < 0);
      if (!gun.visible) return;
      const t = time - plasmaStart(index, pattern);
      const cycle = Math.max(0, Math.min(plasma.count - 1, Math.floor((t + 0.69) / plasma.period)));
      const age = t - cycle * plasma.period;
      fire(age, plasma.travel, plasma.reach, 1.17);
      const elapsed = age - plasma.travel;
      target.root.position.set(Math.max(0, -elapsed) * 7, plasma.reach, Math.max(0, -elapsed) * 13);
      target.update(elapsed, 1.34, 0.3);
      light.opacity = ramp(age, -0.72, -0.39) * (1 - ramp(age, 0.06, 0.36));
      for (const [j, band] of waves.entries()) {
        const u = ramp(age, -0.68 + j * 0.14, 0);
        band.visible = light.opacity > 0;
        band.position.y = -8.5 + 8.65 * u + Math.max(0, age) * (22 + j * 11);
        band.scale.setScalar(3.35 - u * 0.89 + Math.max(0, age) * (9 + j * 3));
      }
    };
  });
  const covers = cells.map(({ x, y, z, side }, index) => {
    const cover = new Mesh(lid, material);
    cover.name = 'Cell ' + (index + 1);
    cover.position.set(x, y + side * 1.7, z);
    cover.scale.y = side;
    battery.add(cover);
    return (time: number) => {
      const age = time - launchAt(index, true, pattern);
      cover.rotation.x = -side * 1.83 * ramp(age, -0.44, -0.06) * (1 - ramp(age, 0.68, 1.1));
    };
  });
  const rounds = makeOrdnance(battery, dot, material, effects);
  let active = true;
  return {
    battery,
    update(play: Exercise | undefined, docked: boolean, defense?: ShieldRun) {
      if (!active && !play && !defense) return;
      active = !!play || !!defense;
      pattern = play?.pattern ?? 'Ripple';
      const t = play?.time ?? -1,
        weapon = play?.weapon;
      flak = weapon === 'Flak';
      for (const bank of quads) bank(weapon === 'Railguns' || flak ? t : -1, docked);
      for (const gun of minis) gun(weapon === 'Defense' ? t : -1, docked, defense);
      for (const gun of collars) gun(weapon === 'Plasma' ? t : -1, docked);
      for (const lid of covers) lid(weapon === 'Missiles' ? t : -1);
      const vertical = weapon === 'Missiles';
      for (const round of rounds)
        round(vertical, vertical || weapon === 'Torpedoes' ? t : -1, docked, pattern, play?.camera !== 'Track');
    },
    dispose() {
      battery.removeFromParent();
      const materials = new Set<Material>(),
        geometries = new Set<import('three').BufferGeometry>();
      battery.traverse((part) => {
        if (part instanceof Mesh || part instanceof Line) geometries.add(part.geometry);
        if ((part instanceof Mesh || part instanceof Line || part instanceof Sprite) && part.material !== material)
          materials.add(part.material);
      });
      materials.forEach((m) => m.dispose());
      geometries.forEach((g) => g.dispose());
    },
  };
}
