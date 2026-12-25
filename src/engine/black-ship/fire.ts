import { Group, type Texture } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { blasts, sparks, type Emitter } from '../aurora/damage-effects';
import type { Skin } from '../finish/finish';

// The burning container, in her own units: gas streams from the relief valve,
// a spark meets it, and the fire runs through the whole load. Then she smolders
// for a while, and it begins again.
const VALVE: Vec3 = [60, 0, 65];
/** Where the fire breaks out: a place, the way out of the wall, and the size of the hole. */
const holes: [at: Vec3, aim: Vec3, size: number][] = [
  [VALVE, [0.1, 0, 1], 34],
  [[-70, 20, 57], [-0.2, 0.2, 1], 46],
  [[20, 57, 5], [0.1, 1, 0.2], 40],
  [[-140, -57, 14], [-0.4, -1, 0.2], 44],
  [[150, -57, -20], [0.4, -1, -0.1], 30],
];
/** Seconds: the spark, how long the fire runs from hole to hole, and the whole story. */
const SPARK = 4,
  RUN = 1.1,
  WHOLE = 15;

export function burning(skin: Pick<Skin, 'uniforms'>, dot: Texture) {
  const root = new Group(),
    spray = sparks(dot, holes.length + 1, 90),
    burst = blasts(dot, 8),
    { wounds, woundHeat, wounded } = skin.uniforms;
  root.add(spray.points, burst.root);
  const starts = holes.map((_, i) => SPARK + (RUN * i) / (holes.length - 1));
  let clock = 0;
  return {
    root,
    /** From the beginning. */
    restart() {
      clock = 0;
    },
    /** With `still`, one picture at the height of the fire. */
    update(dt: number, viewport: number, still: boolean) {
      const before = still ? 0 : clock;
      clock = still ? SPARK + RUN + 0.25 : (clock + dt) % WHOLE;
      const hot = Math.max(0, 1 - Math.max(0, clock - SPARK - 2) / (WHOLE - SPARK - 3));
      const flames = holes.flatMap(([at, aim], i): Emitter[] =>
        clock < starts[i] ? [] : [{ at, aim, power: Math.ceil(hot * 8) / 8, reach: 190, size: 7 }],
      );
      const gas: Emitter = { at: VALVE, aim: [0.15, 0.1, 1], power: 0.4 + 0.6 * Math.min(1, Math.ceil(clock) / 3), reach: 240, size: 9, gas: true }; // prettier-ignore
      const first: Emitter = { at: VALVE, aim: [0, 0, 1], power: 0.5, reach: 30, size: 3 };
      spray.set(clock < SPARK ? (clock > SPARK - 0.7 ? [gas, first] : [gas]) : flames);
      spray.tick(clock, viewport);
      holes.forEach(([at, , size], i) => {
        if (still ? true : before < starts[i] && clock >= starts[i])
          burst.fire(at, size * (i ? 4.2 : 2.4), i ? 2.2 : 1);
      });
      burst.update(still ? 0.3 : dt);
      wounded.value = clock >= SPARK;
      holes.forEach(([at, , size], i) => {
        wounds.value[i].set(...at, clock < starts[i] ? 0 : size);
        woundHeat.value[i] = hot;
      });
    },
    dispose() {
      root.removeFromParent();
      spray.dispose();
      burst.dispose();
    },
  };
}
