import { TAU } from '~/lib/astro/constants';
import { sides } from '../outposts/parts';
import { amber, cold, copper, dark, door, floor, hull, pale, pipe, post, red, slate, steel, warm, yellow, type Kit } from './works-kit';

// The works that stand only on a moon, for `base-works.ts` to set beside the
// others. A mass driver has its rail out on the plain (`moon-works.ts`). Here
// is the house where the power is kept and the pods are made ready for it.

export const moonPlants: Record<string, (k: Kit) => void> = {
  massdriver({ p, beacon, ember }) {
    floor(p, 0x3a434c);
    // Two rows of drums that are filled for a minute and emptied in three seconds.
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const x = -6.9 + i * 4.6, y = s * 3.2 + 4.2;
        p.disc(x, y, 3.3, 1.7, 5.8, pale);
        p.disc(x, y, 6.5, 1.9, 0.7, slate);
        p.disc(x, y, 0.9, 1.9, 1, slate);
        for (const z of [2.2, 3.8, 5.4]) ember.ring(x, y, z, 1.74, 0.13, 0x7fd8ff, true);
        p.beam([x, y, 6.9], [x, y, 8.6], 0.2, copper);
      }
    for (const s of sides) p.beam([-7.4, s * 3.2 + 4.2, 8.6], [7.4, s * 3.2 + 4.2, 8.6], 0.34, copper, false, true);
    pipe(p, [[7.4, 7.4, 8.6], [9.6, 4.2, 8.6], [7.4, 1, 8.6]], 0.34, copper);
    p.beam([9.6, 4.2, 8.6], [9.6, 4.2, 0.4], 0.4, slate);
    // The shed where a pod gets its iron shoe, open at both ends, with one on the sledge.
    p.box(0, -5.4, 5.4, 19, 6, 0.5, slate);
    for (const s of sides) {
      for (const x of [-9, -3, 3, 9]) p.box(x, -5.4 + s * 2.8, 2.9, 0.5, 0.5, 5, steel);
      p.box(0, -5.4 + s * 2.8, 4.7, 18.4, 0.16, 0.5, warm, 0, true);
      p.beam([-11.4, -5.4 + s * 0.9, 1.2], [11, -5.4 + s * 0.9, 1.2], 0.28, yellow);
    }
    for (const [x, tone] of [[-6.4, 0xb0602e], [-0.6, pale], [5.2, yellow]] as const) {
      p.box(x, -5.4, 2.7, 4.1, 2.3, 2.2, tone);
      for (const e of sides) p.box(x + e * 1.5, -5.4, 2.7, 0.3, 2.6, 2.5, dark);
    }
    // The gate the sledge goes out by.
    for (const s of sides) p.beam([-10.8, -5.4 + s * 2.2, 0.4], [-10.8, -5.4 + s * 2.2, 6.4], 0.36, hull);
    p.beam([-10.8, -7.6, 6.2], [-10.8, -3.2, 6.2], 0.36, hull);
    // What says that it is about to go.
    p.beam([10.4, -1.6, 0.4], [10.4, -1.6, 12.6], 0.26, steel);
    for (let i = 0; i < 3; i++) p.radial(10.4, -1.6, 12 - i * 1.1, 0.5, (TAU * i) / 3, 0.7, 0.7, 0.6, slate);
    beacon.sphere(10.4, -1.6, 13.2, 0.55, 0.55, 0.55, red, true);
    ember.box(10.4, -2.1, 10.9, 0.5, 0.2, 0.5, amber, 0, true);
    p.box(4.6, 0.02, 1.7, 3.4, 0.2, 2.3, slate);
    p.box(4.6, -0.12, 1.9, 2.8, 0.1, 1.1, cold, 0, true);
    door(p, -4, -9.2, 2.2, 2.3);
    post(p, -7.6, -9.4, 3.8);
    post(p, 7.6, -9.4, 3.8);
  },
};
