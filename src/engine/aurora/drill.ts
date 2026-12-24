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
import {
  cells,
  defenses,
  miniScale,
  miniRise,
  quadRise,
  shutterHeight,
  mountGeometry,
  tubeLeaf,
  tubes,
  muzzles,
  quadScale,
  turrets,
  railSlope,
  plasmaPorts,
} from './fittings';
import { cellRadius, plasmaReach } from './launchers';
import { sides } from './shell';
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
  const tube = mountGeometry('barrel'),
    leaf = mountGeometry('leaf');
  // The bores of one quad gun share a reach. Their mean height is the axis
  // the practice target rides.
  const reach = muzzles[0][1],
    axis = muzzles.reduce((sum, m) => sum + m[2], 0) / muzzles.length,
    stowed = -1.35;
  const bore = { reach: 4.06 * miniScale, height: 1.36 * miniScale };
  const effects = rangeEffects(dot, material);
  const createSpray = flakTemplate();
  let flak = false;
  let pattern: Pattern = 'Ripple';
  const quads = turrets.map(({ x, y, z, side }, index) => {
    const bank = new Group();
    bank.name = 'Quad ' + (index + 1);
    bank.position.set(x, y, z + stowed);
    bank.scale.y = side;
    const turret = new Mesh(quad, material);
    bank.add(turret);
    battery.add(bank);
    // Two leaves close the tunnel over the stowed gun.
    const doors = sides.map((s) => {
      const door = new Mesh(leaf, material);
      door.name = 'Hatch ' + (index + 1);
      door.scale.y = s;
      battery.add(door);
      return door;
    });
    const shots = muzzles.map(([dx, , h], i) => {
      const muzzle = new Group(),
        slider = new Mesh(tube, material);
      slider.name = 'Rail ' + (index + 1) + ' · ' + (i + 1);
      muzzle.name = 'Muzzle ' + (index + 1) + ' · ' + (i + 1);
      muzzle.position.set(dx, reach, h);
      muzzle.rotation.x = Math.atan(railSlope);
      bank.add(muzzle, slider);
      const fire = effects.shot(muzzle, 0xffa43d, 'rail');
      let fan: ReturnType<typeof canister> | undefined;
      return (age: number, extension: number) => {
        const kick = 1.28 * quadScale * ramp(age, 0, 0.026) * (1 - ramp(age, 0.026, 0.257));
        slider.visible = extension > 0;
        // The muzzle rides the inclined guides during extension and recoil.
        slider.scale.y = extension || 1;
        const travel = (slider.scale.y - 1) * reach - kick;
        slider.position.set(dx, reach + travel, h + travel * railSlope);
        muzzle.position.copy(slider.position);
        muzzle.visible = slider.visible;
        if (flak && !fan) fan = canister(muzzle, effects, dx, h - axis, createSpray);
        fan?.(flak ? age : -2);
        fire(flak ? -1 : age, rail.travel, rail.reach, 0.27);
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
      // Telescope the shutters into the rim before lifting. The cradle
      // stays on its guides until the turntable is clear of the sill.
      const raise = enabled ? ramp(time, 0, 0.36) * (1 - ramp(time, 5.5, 5.95)) : 0;
      const open = ramp(raise, 0, 0.24);
      const lift = ramp(raise, 0.24, 0.75);
      bank.visible = open > 0;
      bank.position.z = z + stowed + (quadRise - stowed) * lift;
      const extension = ramp(raise, 0.75, 1);
      bank.rotation.z = angle * extension;
      for (const [i, door] of doors.entries()) {
        door.position.set(x, y + sides[i] * 1.1 * open, z + shutterHeight);
        door.scale.set(1 - 0.4 * open, sides[i] * (1 - 0.93 * open), 1);
      }
      let kick = 0;
      shots.forEach((fire, i) => {
        kick = Math.max(kick, fire(enabled ? local - barrelDelay(i, pattern) : -1, extension));
      });
      turret.position.y = -kick * 0.145;
      const hit = local - rail.travel - barrelDelay(muzzles.length - 1, pattern);
      target.update(enabled && !flak ? hit : -10, 1.22);
      if (!target.root.visible) return;
      // The target stays on the firing solution while the turret slews back.
      const bearing = cycle === 1 ? -0.29 : 0.29;
      const d = (reach + rail.reach / Math.hypot(1, railSlope)) * side;
      const drift = Math.max(0, -hit - 0.4);
      target.root.position.set(
        x - d * Math.sin(bearing) + drift * 18,
        y + d * Math.cos(bearing),
        bank.position.z + axis + rail.reach * railSlope + drift * 8,
      );
      target.root.rotation.z = bearing;
    };
  });
  const aimPoint = new Vector3();
  const minis = defenses.map(({ x, y, z, side, rest }, index) => {
    const base = new Group();
    base.name = 'Mini ' + (index + 1);
    base.position.set(x, y, z + miniRise + bore.height);
    base.rotation.z = rest;
    battery.add(base);
    const gun = new Mesh(mini, material);
    const nozzle = new Group();
    gun.position.z = -bore.height;
    nozzle.position.set(bore.reach, 0, 0);
    nozzle.rotation.z = -Math.PI / 2;
    base.add(gun, nozzle);
    const fire = effects.shot(nozzle, 0x68eaff, 'pulse');
    const target = effects.target(battery, 2.52);
    return (time: number, docked: boolean, defense?: ShieldRun) => {
      // The aft starboard shoulder mount also fires the defensive intercept in the shield range.
      const threat = index === 5 && defense?.contacts.find((c) => c.intercepted && c.counter === 'pd');
      if (defense && threat) {
        const age = defense.time - threat.time + point.travel;
        interceptPoint(threat.x, threat.bearing, aimPoint).sub(base.position);
        const turn = ramp(age, -0.64, -0.21) * (1 - ramp(age, 0.42, 1.04));
        const yaw = Math.atan2(aimPoint.y, aimPoint.x);
        const pitch = Math.atan2(aimPoint.z, Math.hypot(aimPoint.x, aimPoint.y));
        base.rotation.set(0, -pitch * turn, yaw * turn, 'ZYX');
        gun.position.x = age >= 0 ? -0.35 * miniScale * (1 - ramp(age, 0, 0.13)) : 0;
        nozzle.position.x = bore.reach + gun.position.x;
        fire(age, point.travel, aimPoint.length() - nozzle.position.x, 0.63);
        target.update(-10, 0);
        return;
      }
      base.rotation.y = 0;
      const enabled = time >= 0 && (!docked || side < 0);
      const clock = time - miniStart(index, pattern);
      const sweep = Math.min(point.count - 1, Math.floor(Math.max(0, clock) / point.period));
      const age = clock - point.period * sweep;
      // The stern pair sweeps aft of the beam. A forward sweep would
      // drive the shot into the raised deckhouse just ahead of the guns.
      const bearing = (i: number) => (rest ? 2.08 : 1.4) + 0.42 * Math.sin(i + 0.4 * index);
      const aim = bearing(sweep) + (bearing(sweep + 1) - bearing(sweep)) * ramp(age, 0.42, 0.62);
      const swing = enabled ? ramp(time, 0, 0.37) * (1 - ramp(time, 5.61, 5.98)) : 0;
      base.rotation.z = rest + (side * aim - rest) * swing;
      gun.position.x = enabled && age >= 0 ? -0.35 * miniScale * (1 - ramp(age, 0, 0.13)) : 0;
      nozzle.position.x = bore.reach + gun.position.x;
      fire(enabled ? age : -1, point.travel, point.reach, 0.47);
      const impact = age - point.travel;
      const next = impact > 0.18 && sweep < point.count - 1;
      const t = next ? impact - point.period : impact;
      target.update(enabled ? t : -10, 0.44, 0.18);
      if (!target.root.visible) return;
      const a = side * bearing(sweep + (next ? 1 : 0));
      const d = bore.reach + point.reach + Math.max(0, -t) * 76;
      target.root.position.set(x + d * Math.cos(a), y + d * Math.sin(a), base.position.z + Math.max(0, -t) * 12);
      target.root.rotation.z = a - Math.PI / 2;
    };
  });
  // Keep the vertex positions in hull coordinates for the power shader.
  // Both collars use the same symmetric lighting zone and share geometry.
  const datum = plasmaPorts[0];
  const cannon = mountGeometry('plasma').translate(datum.pivot, datum.y, datum.z);
  const cap = mountGeometry('cap').translate(datum.x, datum.y, datum.z);
  const collars = plasmaPorts.map(({ pivot, y, z, side }, index) => {
    const turret = new Group();
    turret.name = 'Plasma turret ' + (index + 1);
    turret.position.set(pivot, y, z);
    battery.add(turret);
    const barrel = new Mesh(cannon, material);
    barrel.position.set(-datum.pivot, -datum.y, -datum.z);
    turret.add(barrel);
    const gun = new Group();
    gun.name = 'Plasma ' + (index + 1);
    gun.position.x = plasmaReach;
    gun.rotation.z = -Math.PI / 2;
    turret.add(gun);
    // The cap covers the bore until the collar charges.
    const lid = new Group();
    const face = new Mesh(cap, material);
    face.position.set(-datum.x, -datum.y, -datum.z);
    lid.add(face);
    lid.name = 'Plasma cap ' + (index + 1);
    lid.position.x = plasmaReach;
    turret.add(lid);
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
      // Train outboard before the first shot and hold until the last
      // impact. Targets, charge rings and bolts ride the actual bore.
      const aim = gun.visible ? ramp(time, 0, 0.61) * (1 - ramp(time, 5.42, 6)) : 0;
      turret.rotation.set(0, -0.065 * aim, side * 0.12 * aim, 'ZYX');
      lid.visible = aim < 0.5;
      lid.scale.setScalar(1 - ramp(aim, 0, 0.5));
      if (!gun.visible) return;
      const t = time - plasmaStart(index, pattern);
      const cycle = Math.max(0, Math.min(plasma.count - 1, Math.floor((t + 0.69) / plasma.period)));
      const age = t - cycle * plasma.period;
      fire(age, plasma.travel, plasma.reach, 0.84);
      const elapsed = age - plasma.travel;
      target.root.position.set(Math.max(0, -elapsed) * 7, plasma.reach, Math.max(0, -elapsed) * 13);
      target.update(elapsed, 1.34, 0.3);
      light.opacity = ramp(age, -0.72, -0.39) * (1 - ramp(age, 0.06, 0.36));
      for (const [j, band] of waves.entries()) {
        const u = ramp(age, -0.68 + j * 0.14, 0);
        band.visible = light.opacity > 0;
        band.position.y = -2.95 + 3.1 * u + Math.max(0, age) * (22 + j * 11);
        band.scale.setScalar(1.36 - u * 0.16 + Math.max(0, age) * (9 + j * 3));
      }
    };
  });
  const covers = cells.map(({ x, y, z, hinge }, index) => {
    const cover = new Mesh(lid, material);
    cover.name = 'Cell ' + (index + 1);
    cover.position.set(x, y + hinge * cellRadius, z);
    cover.scale.y = hinge;
    battery.add(cover);
    return (time: number) => {
      const age = time - launchAt(index, true, pattern);
      // Just past vertical, with room for both inboard caps between the bow banks.
      cover.rotation.x = -hinge * 1.65 * ramp(age, -0.44, -0.06) * (1 - ramp(age, 0.68, 1.1));
    };
  });
  // Both leaves of a torpedo door drop and part just before its round goes,
  // and close behind it.
  const hatches = tubes.flatMap((tube, index) =>
    [0, 1].map((half) => {
      const { geometry, slide, sink } = tubeLeaf(tube, half);
      const door = new Mesh(geometry, material);
      door.name = 'Tube door ' + (index + 1);
      battery.add(door);
      return (time: number, docked: boolean) => {
        const age = time - launchAt(index, false, pattern);
        const open = time >= 0 && (!docked || tube.side < 0) ? ramp(age, -0.42, -0.08) * (1 - ramp(age, 1.15, 1.6)) : 0;
        const drop = ramp(open, 0, 0.3), part = ramp(open, 0.3, 1);
        door.position.set(sink[0] * drop + slide[0] * part, sink[1] * drop + slide[1] * part, sink[2] * drop + slide[2] * part);
      };
    }),
  );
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
      for (const door of hatches) door(weapon === 'Torpedoes' ? t : -1, docked);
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
