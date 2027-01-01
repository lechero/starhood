import { DataUtils } from 'three';

import { shuttleShape } from '../highport/shuttle-model';
import { buffersOf, plain, type Shape } from '../plain-shape';
import { plan, sheetOf } from './etch';
import { CLAIM, PHOBOS, RING } from './flight-plan';
import { portShape, ringShape, yardShape } from './port-shapes';
import { field, rockShape, strewn } from './rock-shapes';

// Everything in the film that has to be built: a few ports and some
// hundred rocks. A phone needs half a second for it, so it is done in a worker,
// and comes back as plain numbers.

/** All of it. A small machine gets fewer rocks. */
export async function build(light: boolean, rest: () => unknown = () => {}) {
  const ring = plain(ringShape(RING, 240)),
    port = plain(portShape());
  await rest();
  const moonlet = plain(rockShape(305, 22, PHOBOS.r));
  await rest();
  const yard = plain(yardShape()),
    shuttle = plain(shuttleShape());
  await rest();
  const rocks = strewn(light ? 150 : 300),
    kinds = 5,
    belt: Shape[] = [];
  for (let k = 0; k < kinds; k++) {
    const mine = rocks.filter((_, i) => i % kinds === k);
    belt.push(plain(field(rockShape(60 + k * 13, light ? 4 : 7), mine, k + 3)));
    await rest();
  }
  const claim = plain(rockShape(77, light ? 18 : 30, CLAIM.r, CLAIM.face));
  await rest();
  // The logo on the rock: a sheet that says where its edges are, and when a beam gets there.
  const { wide, high, off, when, tone } = await sheetOf(plan(), light ? 34 : 50, rest);
  const sheet = new Uint16Array(wide * high * 4);
  for (let i = 0; i < off.length; i++) {
    sheet[i * 4] = DataUtils.toHalfFloat(off[i]);
    sheet[i * 4 + 1] = DataUtils.toHalfFloat(when[i]);
    sheet[i * 4 + 2] = DataUtils.toHalfFloat(tone[i]);
  }
  return { ring, port, moonlet, yard, shuttle, belt, claim, logo: { wide, high, sheet } };
}
export type Built = Awaited<ReturnType<typeof build>>;

/** What a worker can hand over without a copy. */
export const buffers = ({ ring, port, moonlet, yard, shuttle, belt, claim, logo }: Built) => [
  logo.sheet.buffer,
  ...buffersOf([ring, port, moonlet, yard, shuttle, claim, ...belt]),
];
