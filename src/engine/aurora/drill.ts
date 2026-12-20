import {
  AdditiveBlending,
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three';
import { muzzles, turrets } from './fittings';

// A visual gunnery exercise. Each shot starts at its own barrel, alternating
// the two banks. Keep the port guns cold while the docking arm is alongside.
export function makeDrill(dot: Texture) {
  const battery = new Group();
  const light = new SpriteMaterial({ map: dot, color: 0xffac49, blending: AdditiveBlending, depthWrite: false });
  const rounds = new MeshBasicMaterial({
    color: 0xffdc97,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const slug = new BoxGeometry(0.44, 1, 0.44);
  const groups = turrets.map(({ x, y, side }, index) => {
    const bank = new Group();
    bank.position.set(x, y, 0);
    bank.scale.y = side;
    battery.add(bank);
    const flash = new Sprite(light);
    flash.position.set(0, 14.4, 9.3);
    bank.add(flash);
    const tracers = muzzles.map(([dx, reach, h]) => {
      const tracer = new Mesh(slug, rounds);
      tracer.position.set(dx, reach, h);
      tracer.rotation.x = Math.atan(0.09);
      bank.add(tracer);
      return tracer;
    });
    return { bank, flash, tracers, side, delay: (index % 2) * 0.28 };
  });
  battery.visible = false;
  let time = 0;
  return {
    battery,
    start() {
      time = 0;
      battery.visible = true;
    },
    update(dt: number, docked: boolean, reduced: boolean) {
      if (!battery.visible) return false;
      time += dt;
      // Reduced motion shows the discharge at the muzzle without moving tracers.
      battery.visible = time < (reduced ? 0.75 : 1.75);
      for (const { bank, flash, tracers, side, delay } of groups) {
        const t = reduced ? 0.08 : (time % 0.9) - delay;
        bank.visible = (!docked || side < 0) && t >= 0;
        flash.scale.setScalar(reduced ? 10 : 29 * Math.max(0, 1 - t / 0.24));
        for (const [i, tracer] of tracers.entries()) {
          const [, reach, h] = muzzles[i];
          const distance = (t - i * 0.023) * 460;
          tracer.visible = !reduced && distance > 0 && distance < 255;
          const length = Math.min(Math.max(0, distance), 26);
          tracer.scale.y = length;
          tracer.position.y = reach + distance - length / 2;
          tracer.position.z = h + (distance - length / 2) * 0.09;
        }
      }
      return battery.visible;
    },
    dispose() {
      light.dispose();
    },
  };
}
