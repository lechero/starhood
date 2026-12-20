import {
  AdditiveBlending,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  type Material,
  type Texture,
} from 'three';
import { cells, defenses, mountGeometry, muzzles, turrets } from './fittings';
import { launchAt, makeOrdnance } from './ordnance';
import { ramp } from './sortie';
import type { Exercise } from './exercise';

// Moving hardware stays on the full-resolution hull between exercises.
// Each gun has its own local firing axis, muzzle bloom and finite tracer.
export function makeDrill(dot: Texture, material: Material) {
  const battery = new Group();
  const quad = mountGeometry('quad'),
    mini = mountGeometry('defense'),
    lid = mountGeometry('cover');
  const slug = new BoxGeometry(1, 1, 1);
  function paint(color: number) {
    const glow = new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false });
    const streak = new MeshBasicMaterial({ color, transparent: true, blending: AdditiveBlending, depthWrite: false });
    return { glow, streak };
  }
  const main = paint(0xffb94a),
    point = paint(0x71ecff);
  function tracer(parent: Group, small: boolean) {
    const ink = small ? point : main;
    const flash = new Sprite(ink.glow);
    const round = new Mesh(slug, ink.streak);
    const speed = small ? 290 : 372;
    const lifetime = small ? 0.42 : 0.62;
    parent.add(flash, round);
    return (age: number) => {
      flash.visible = age >= 0 && age < 0.22;
      if (flash.visible) flash.scale.setScalar((small ? 10 : 17) * (1 - ramp(age, 0.035, 0.22)));
      round.visible = age > 0 && age < lifetime;
      if (!round.visible) return;
      const distance = age * speed,
        length = Math.min(distance, small ? 14 : 31);
      const width = (small ? 0.29 : 0.56) * (1 - ramp(age, lifetime - 0.13, lifetime));
      round.position.y = distance - length / 2;
      round.scale.set(width, length, width);
    };
  }
  const quads = turrets.map(({ x, y, side }, index) => {
    const bank = new Group();
    bank.name = 'Quad ' + (index + 1);
    bank.position.set(x, y, 0);
    bank.scale.y = side;
    const turret = new Mesh(quad, material);
    bank.add(turret);
    battery.add(bank);
    const shots = muzzles.map(([dx, reach, h]) => {
      const barrel = new Group();
      barrel.position.set(dx, reach, h);
      barrel.rotation.x = Math.atan(0.09);
      bank.add(barrel);
      return tracer(barrel, false);
    });
    return (time: number, docked: boolean) => {
      const enabled = time >= 0 && (!docked || side < 0);
      // Lock the bearing while a volley is in flight.
      const clock = time - 0.44 - (index % 2) * 0.34;
      const cycle = Math.floor(Math.max(0, clock) / 1.58);
      const local = clock - cycle * 1.58;
      const angle =
        0.29 *
        (ramp(time, 0, 0.4) - 2 * ramp(clock, 1.08, 1.54) + 2 * ramp(clock, 2.66, 3.12) - ramp(clock, 4.24, 4.72));
      bank.rotation.z = enabled ? angle : 0;
      let kick = 0;
      shots.forEach((fire, i) => {
        const age = enabled && cycle < 3 ? local - i * 0.125 : -1;
        fire(age);
        if (age >= 0) kick = Math.max(kick, 0.81 * ramp(age, 0, 0.03) * (1 - ramp(age, 0.03, 0.21)));
      });
      turret.position.y = -kick;
    };
  });
  const minis = defenses.map(({ x, y, z, side }, index) => {
    const base = new Group();
    base.name = 'Mini ' + (index + 1);
    base.position.set(x, y, z);
    battery.add(base);
    const gun = new Mesh(mini, material);
    const nozzle = new Group();
    nozzle.position.set(4.06, 0, 1.36);
    nozzle.rotation.z = -Math.PI / 2;
    base.add(gun, nozzle);
    const fire = tracer(nozzle, true);
    return (time: number, docked: boolean) => {
      const enabled = time >= 0 && (!docked || side < 0);
      const clock = time - 0.4 - (index % 8) * 0.063;
      const age = enabled && clock >= 0 && clock < 4.96 ? clock % 0.62 : -1;
      const sweep = Math.floor(Math.max(0, clock) / 0.62);
      const bearing = (i: number) => 1.4 + 0.42 * Math.sin(i + 0.4 * index);
      const aim = bearing(sweep) + (bearing(sweep + 1) - bearing(sweep)) * ramp(age, 0.42, 0.62);
      base.rotation.z = enabled ? side * aim * ramp(time, 0, 0.37) * (1 - ramp(time, 5.61, 5.98)) : 0;
      gun.position.x = age >= 0 ? -0.35 * (1 - ramp(age, 0, 0.13)) : 0;
      fire(age);
    };
  });
  const covers = cells.map(({ x, y, z, side }, index) => {
    const cover = new Mesh(lid, material);
    cover.name = 'Cell ' + (index + 1);
    cover.position.set(x, y + side * 1.7, z);
    cover.scale.y = side;
    battery.add(cover);
    return (time: number) => {
      const age = time - launchAt(index, true);
      cover.rotation.x = -side * 1.83 * ramp(age, -0.44, -0.06) * (1 - ramp(age, 0.68, 1.1));
    };
  });
  const rounds = makeOrdnance(battery, dot, material);
  let active = true;
  return {
    battery,
    update(play: Exercise | undefined, docked: boolean) {
      if (!active && !play) return;
      active = !!play;
      const t = play?.time ?? -1,
        weapon = play?.weapon;
      for (const bank of quads) bank(weapon === 'Railguns' ? t : -1, docked);
      for (const gun of minis) gun(weapon === 'Defense' ? t : -1, docked);
      for (const lid of covers) lid(weapon === 'Missiles' ? t : -1);
      const vertical = weapon === 'Missiles';
      for (const round of rounds) round(vertical, vertical || weapon === 'Torpedoes' ? t : -1, docked);
    },
    dispose() {
      battery.removeFromParent();
      const materials = new Set<Material>(),
        geometries = new Set<import('three').BufferGeometry>();
      battery.traverse((part) => {
        if (part instanceof Mesh) geometries.add(part.geometry);
        if ((part instanceof Mesh || part instanceof Sprite) && part.material !== material)
          materials.add(part.material);
      });
      materials.forEach((m) => m.dispose());
      geometries.forEach((g) => g.dispose());
    },
  };
}
