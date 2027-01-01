import { Group, Mesh, type Material } from 'three';
import type { ShuttleFlight } from '../../lib/uncharted/shuttle-flight';
import { HullBuilder } from '../aurora/mesh';
import { block, spin } from '../aurora/surfaces';
import { amber, green, ice, navy, pearl, pit, sides, silver, slate, steel, white } from '../classes/kit';
import type { ShuttleModel } from './lark';

export function ease(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// The skids touch at z = -2.1. Leave both bays open underneath for the lifts.
// The near side has a lock for passengers and two freight tracks below it.
function platform(fare: boolean, paint: number) {
  const b = new HullBuilder();
  for (const x of [-10.3, 5.9]) {
    block(b, x, 0, -2.94, 5.8, 15, 1.6, slate, { bevel: .32 });
    for (let i = -3; i <= 3; i++) {
      b.box(x, i * 1.95, -2.13, 5.1, 1.83, .06, i % 2 ? steel : silver);
      b.box(x + 1.65, i * 1.95, -2.08, .38, 1.81, .06, paint);
    }
    for (const side of sides) {
      b.box(x, side * 6.7, -2, 4.8, .26, .12, ice, 1.8);
      b.box(x, side * 7.3, -2.4, 3.8, .56, .48, navy);
      for (const at of [-1, 0, 1]) b.box(x + at, side * 7.6, -2.4, .55, .1, .2, amber, 1.5);
    }
  }
  for (const side of sides) {
    b.box(-2.2, side * 6.7, -3.4, 11, 1, .92, navy);
    b.box(-2.2, side * 6.7, -2.92, 11, .38, .08, paint);
    b.box(-2, side * 1.5, -2.4, 14, .44, .6, steel);
    for (const x of [-5, 5]) {
      b.box(x, side * 2.25, -2.35, 1.3, .48, .55, amber);
      b.box(x, side * 2.25, -2.05, .86, .24, .08, green, 1.6);
    }
  }
  block(b, -2.3, 8, -2.6, 21, 3, 4.8, navy, { bevel: .5 });
  for (let i = 0; i < 10; i++) {
    b.box(-11 + i * 1.9, 6.45, -1.35, 1.78, .15, 1.6, i % 3 === 0 ? paint : slate);
    b.box(-11 + i * 1.9, 6.32, -1.05, 1.3, .12, .15, ice, 1.8);
  }
  if (fare) {
    // Corresponds to the Wren cabin's aft starboard door.
    block(b, -6.15, -12, -.22, 3.6, 3.6, 4.4, paint, { bevel: .46 });
    b.box(-6.15, -10.14, -.1, 1.72, .18, 2.42, pit);
    b.box(-6.15, -10, 1.29, 1.95, .18, .16, green, 1.8);
    b.box(-6.15, -6, -1.34, 1.88, 8.4, .36, navy);
    for (const side of sides) {
      const x = -6.15 + side * .96;
      for (let j = 0; j < 9; j++) b.box(x, -2.12 - j, -.8, .08, .09, .85, steel);
      b.box(x, -6.2, -.36, .09, 8.32, .1, amber, .35);
      b.box(x, -6.2, -1.14, .11, 8.32, .1, ice, 1.5);
    }
    for (let j = 0; j < 18; j++) b.box(-6.15, -2 - j * .46, -1.16, 1.7, .39, .07, silver);
  } else {
    for (const x of [.15, -4.85]) {
      b.box(x, -5, -6.4, 4.8, 16, .6, slate);
      for (const side of sides) {
        b.box(x + side * 1.98, -5, -6.02, .22, 15.92, .18, amber);
        for (let j = 0; j < 8; j++) b.box(x + side * 2.2, 1 - 2 * j, -6, .18, .73, .24, ice, 1.6);
      }
    }
  }
  return b.geometry();
}

function traveller(skin: Material, colour: number) {
  const root = new Group();
  const b = new HullBuilder();
  block(b, 0, 0, 1.12, .48, .33, .67, colour, { bevel: .09 });
  b.box(0, .19, 1.14, .37, .19, .56, slate);
  b.box(0, -.18, 1.23, .38, .05, .1, white);
  spin(b, [0, 0, 1.64], [[0, -.23], [.2, -.17], [.25, -.04], [.24, .12], [.16, .21], [0, .24]],
    (k) => k === 2 ? navy : pearl, { n: 12, axis: 'z' });
  b.box(0, -.233, 1.66, .22, .04, .056, ice, 1.25);
  root.add(new Mesh(b.geometry(), skin));
  const limbs = sides.map((side) => {
    const l = new HullBuilder();
    block(l, 0, 0, -.36, .19, .23, .75, pearl, { bevel: .04 });
    l.box(0, -.04, -.75, .21, .33, .19, navy);
    const leg = new Mesh(l.geometry(), skin);
    leg.position.set(side * .128, 0, .84);
    const a = new HullBuilder();
    block(a, 0, 0, -.22, .17, .24, .53, colour, { bevel: .04 });
    a.box(0, -.065, -.54, .16, .21, .18, pearl);
    const arm = new Mesh(a.geometry(), skin);
    arm.position.set(side * .31, 0, 1.35);
    root.add(leg, arm);
    return { leg, arm, side };
  });
  return { root, limbs };
}

export function makeLanding(skin: Material, fare: boolean, paint: number) {
  const root = new Group();
  root.add(new Mesh(platform(fare, paint), skin));
  const hatch = new HullBuilder();
  hatch.box(-6.15, -1.93, -.08, 1.08, .08, 2.1, pit);
  hatch.box(-6.15, -2, 1.03, 1.12, .08, .09, green, 1.6);
  const opening = new Mesh(hatch.geometry(), skin);
  root.add(opening);
  const passengers = fare ? [amber, ice, 0xff694c, green].map((c) => traveller(skin, c)) : [];
  for (const p of passengers) root.add(p.root);
  const lifts = fare ? [] : [.15, -4.85].map((x) => {
    const b = new HullBuilder();
    b.box(x, 0, -1.79, 4.62, 3.69, .36, amber);
    b.box(x, 0, -1.99, 3.54, 2.9, .18, slate);
    b.box(x, -1.86, -1.78, 2.4, .04, .11, green, 1.45);
    const lift = new Mesh(b.geometry(), skin);
    const p = new HullBuilder();
    p.box(x, 0, .5, 1.5, 1.45, 1, silver);
    p.box(x, 0, .27, 1.75, 1.7, .54, navy);
    const ram = new Mesh(p.geometry(), skin);
    root.add(lift, ram);
    return { lift, ram };
  });
  function service(flight: ShuttleFlight, wren: Pick<ShuttleModel, 'root' | 'pods'>, pickup: boolean) {
    const active = flight.phase === (pickup ? 'pickup' : 'delivery');
    const t = !active ? 0 : pickup ? flight.t : 1 - flight.t;
    opening.visible = fare && active && t > .04 && t < .97;
    passengers.forEach(({ root: person, limbs }, i) => {
      const walk = (t - .08 - .115 * i) / .485;
      person.visible = i < flight.heads && walk > 0 && walk < 1;
      if (!person.visible) return;
      const step = walk * Math.PI * 12;
      person.position.set(-6.15, -10.2 + walk * 8.35, -1.12 + Math.abs(Math.sin(step)) * .055);
      person.rotation.z = pickup ? Math.PI : 0;
      for (const { arm, leg, side } of limbs) {
        leg.rotation.x = side * Math.sin(step) * .49;
        arm.rotation.x = -leg.rotation.x * .84;
      }
    });
    lifts.forEach(({ lift, ram }, i) => {
      const u = (t - .05 - i * .24) / .64;
      lift.position.set(0, -9 * (1 - ease(u / .6)), -4.03 * (1 - ease((u - .55) / .45)));
      ram.position.set(0, lift.position.y, -6.1);
      ram.scale.z = 4.1 + lift.position.z;
      const waiting = pickup ? flight.phase === 'approach' : flight.phase === 'return';
      if ((!active && !waiting) || i >= flight.pods) return;
      // The pod stays on the apron as the shuttle lands or pulls away.
      const pod = wren.pods[i];
      pod.visible = true;
      pod.position.copy(root.position).sub(wren.root.position).applyQuaternion(wren.root.quaternion.clone().invert());
      pod.quaternion.copy(wren.root.quaternion).invert().multiply(root.quaternion);
      pod.position.add(lift.position.clone().applyQuaternion(pod.quaternion));
    });
  }
  return {
    root, service,
    dispose() {
      root.traverse((part) => { if (part instanceof Mesh) part.geometry.dispose(); });
    },
  };
}
