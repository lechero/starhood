import { BufferGeometry, Color, DataUtils, Float32BufferAttribute, SRGBColorSpace, type Mesh } from 'three';

import { magpieMetresPerUnit } from '~/engine/classes/magpie';
import { stationGeometry } from '~/engine/orbital-station';
import { echoUniforms, hammer, lander } from '~/engine/uncharted/landers';
import { drone } from '~/engine/uncharted/scouts';
import { makeVein } from '~/engine/uncharted/vein-model';
import { designFor, facilitiesFor, stationWorlds } from '~/lib/flight/ship-stations';
import { oreInk } from '~/lib/uncharted/rock-look';
import { towns } from '~/lib/uncharted/towns';
import { shuttleShape } from '../highport/shuttle-model';
import { inked, inkedParts } from '../inked';
import { buffersOf, plain, type Shape } from '../plain-shape';
import { HALF_BEAM, SCALE } from '../windfall/points';
import { plan, sheetOf } from './etch';
import { CLAIM, PHOBOS, RING } from './flight-plan';
import { portShape, ringShape, yardShape } from './port-shapes';
import { CANDIDATES, ground, VEINS } from './prospect';
import { field, rockShape, strewn } from './rock-shapes';

// Everything in the film that has to be built: a few ports and some
// hundred rocks. A phone needs half a second for it, so it is done in a worker,
// and comes back as plain numbers.

/** A metre of the game in the units of the film. */
const METRE = SCALE / magpieMetresPerUnit;

/** Occator Exchange as the game has it, with her berth at the origin and the station to port of it. */
function exchange(light: boolean) {
  const { name, ink } = towns.occator;
  const kin = stationWorlds.flatMap(facilitiesFor).find((port) => designFor(port) === 'terminal')!;
  const port = { ...kin, name, color: parseInt(ink.slice(1), 16) };
  const station = inked(stationGeometry(port, false, true, light ? 0.3 : 0.6), METRE, 0.5);
  // The end of its arm is 21 metres out, and lies against her side.
  return station.translate(21 * METRE - HALF_BEAM * SCALE, 0, 0);
}

/** One drone, larger than life: nobody would see it from where the camera is. */
const TOY = METRE * 3.4;

/** The veins in the rock, in the shape the desk of the game draws them. `mark` says how far along each of them a place is. */
function veins(): Shape[] {
  const form = {
    half: [1, 1, 1] as [number, number, number],
    at: (x: number, y: number, z: number): [number, number, number] => [...ground([x, y, z])],
  };
  return VEINS.map(({ ore, sign, thick, path }) => {
    const vein = {
      ore,
      sign,
      thick,
      depth: 1,
      share: 1,
      path: path.map(({ way, k }) => ({ way: [...way] as [number, number, number], k })),
    };
    const model = makeVein(form, vein, echoUniforms()),
      { geometry } = model.root.children[0] as Mesh<BufferGeometry>;
    const from = geometry.toNonIndexed(),
      along = from.getAttribute('along'),
      n = along.count;
    const tint = new Float32Array(n * 3),
      mark = new Float32Array(n * 3),
      rgb = new Color(oreInk(ore)).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
    for (let i = 0; i < n; i++) {
      tint.set([rgb.r, rgb.g, rgb.b], i * 3);
      mark.set([sign, along.getX(i), 0.3], i * 3);
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', from.getAttribute('position'));
    shape.setAttribute('normal', from.getAttribute('normal'));
    shape.setAttribute('tint', new Float32BufferAttribute(tint, 3));
    shape.setAttribute('mark', new Float32BufferAttribute(mark, 3));
    model.dispose();
    return plain(shape);
  });
}

/** The rock of the claim: with its face cut, and next to that what it was like before. */
function claimShape(fine: number) {
  const cut = rockShape(77, fine, CLAIM.r, CLAIM.face),
    rough = rockShape(77, fine, CLAIM.r);
  cut.setAttribute('rough', rough.getAttribute('position'));
  cut.setAttribute('roughNormal', rough.getAttribute('normal'));
  return cut;
}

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
  const rocks = strewn(light ? 150 : 300, CANDIDATES.slice(1)),
    kinds = 5,
    belt: Shape[] = [];
  for (let k = 0; k < kinds; k++) {
    const mine = rocks.filter((_, i) => i % kinds === k);
    belt.push(plain(field(rockShape(60 + k * 13, light ? 4 : 7), mine, k + 3)));
    await rest();
  }
  const claim = plain(claimShape(light ? 18 : 30));
  await rest();
  const station = plain(exchange(light));
  await rest();
  const drones = {
    scout: inkedParts(drone(), TOY),
    lander: inkedParts(lander(), TOY),
    hammer: inkedParts(hammer(), TOY),
  };
  const ore = veins();
  await rest();
  // The logo on the rock: a sheet that says where its edges are, and when a beam gets there.
  const { wide, high, off, when, tone } = await sheetOf(plan(), light ? 34 : 50, rest);
  const sheet = new Uint16Array(wide * high * 4);
  for (let i = 0; i < off.length; i++) {
    sheet[i * 4] = DataUtils.toHalfFloat(off[i]);
    sheet[i * 4 + 1] = DataUtils.toHalfFloat(when[i]);
    sheet[i * 4 + 2] = DataUtils.toHalfFloat(tone[i]);
  }
  return {
    ring,
    port,
    moonlet,
    yard,
    shuttle,
    belt,
    claim,
    station,
    drones,
    ore,
    metre: METRE,
    logo: { wide, high, sheet },
  };
}
export type Built = Awaited<ReturnType<typeof build>>;

/** What a worker can hand over without a copy. */
export const buffers = ({ logo, belt, drones, ore, metre: _metre, ...rest }: Built) => [
  logo.sheet.buffer,
  ...buffersOf([...Object.values(rest), ...Object.values(drones), ...belt, ...ore]),
];
