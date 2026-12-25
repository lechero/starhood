import { sides } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
import { bridge, belt, crest, feet, flank, foot, hatch, jets, lamp, launcher, mast, paint, room, stripe, windows, type Coat, type Room } from './navy-kit'; // prettier-ignore
import { lance, steel, type Plan } from './navy-destroyer';

// The light destroyer, 1,000 m. Three of them fly with Clara. She has the
// lance, the pods and the spike of the large one, but she is another plan:
// slim pods far aft, a low house in place of the tower, one heavy laser over
// her and one under her, and no broadside. Everything is in metres.

const doors = sides.map((side): Room => ({ s: 652, y: 57, z: 1, side, w: 66, h: 21, deep: 46 }));
const plan: Plan = {
  body: [
    [0, 0.4, -1.4, 1, -0.6, 0.6, 0.4, 1.4],
    [36, 2.6, -8, 6, -3, 3.4, 2.6, 7.4],
    [440, 17, -36, 42, -13, 16, 20, 31],
    [610, 23, -47, 56, -17, 22, 27, 40],
    [800, 22, -46, 55, -17, 21, 26, 38],
    [904, 14, -33, 38, -11, 12, 17, 25],
  ],
  spike: [
    [520, 1, -38, 2, -36, -32, 2, -26],
    [650, 5, -62, 12, -56, -46, 16, -34],
    [820, 5, -65, 11, -59, -48, 15, -34],
    [900, 3, -62, 8, -58, -50, 7, -40],
    [1000, 0.3, -56, 0.8, -55.5, -54.5, 0.5, -54],
  ],
  pod: { out: 131, r: 36, nose: 712, full: 822, lip: 972 },
  arm: [
    [36, 706, 872, 30, 0],
    [72, 742, 868, 25, 0],
    [106, 776, 862, 20, 0],
  ],
  long: 46,
  lift: [0.6, 2],
  houses: [
    { s: 566, y: 0, z: 36, long: 232, wide: 50, high: 18 },
    { s: 588, y: 0, z: 53, long: 96, wide: 36, high: 17 },
    { s: 716, y: 0, z: 53, long: 38, wide: 28, high: 30 },
  ],
  rails: [[170, 560, 2.94, 10]],
  rooms: doors,
  bare: (body) => [belt(body, 300, 548, -4, 11), [560, 704, 2, 3]],
};

export function geometry(coat: Coat = steel) {
  const y = yard(1000),
    { body, arm, pods } = lance(y, coat, plan);
  for (const door of doors) room(y, door, coat, { rim: 2.4, proud: 4, field: true });
  windows(body, coat, { s: [304, 544], z: 0, decks: 3, wide: 3, step: 60, lift: 0.7 });
  windows(body, coat, { s: [716, 786], z: 4, decks: 4, wide: 3, step: 40, lift: 0.7 });
  stripe(body, [40, 896], 3.04, 1.6, 2.2, coat.trim, { run: 52 });
  bridge(y, { s: 592, z: 69, long: 46, wide: 42, high: 25 }, coat);
  mast(y, 630, 0, 90, 112.5, coat);
  mast(y, 734, 0, 82, 103, coat);

  const deck = (s: number, z: number, up = 1) => upright(y, s, 0, z, [0, 0, up]);
  foot(y, deck(476, 48), 'L', coat, 20);
  foot(y, deck(450, -54, -1), 'L', coat, 22);
  foot(y, deck(372, 35), 'M', coat, 10);
  feet(body, [[566, 3.5], [752, 3.5]], 'M', 5, coat); // prettier-ignore
  launcher(y, upright(y, 850, 0, 44, [-0.5, 0, 0.866]), 44, 27, 16, coat);
  for (const side of sides) launcher(y, upright(y, 792, side * 72, 20, [0, 0, 1]), 44, 27, 9, coat);
  feet(body, [[150, 3.5], [250, 3.5], [330, 3.5], [690, 3.2]], 'S', 2.8, coat); // prettier-ignore
  feet(body, [[230, 0.7], [600, 1.5]], 'S', 2.8, coat); // prettier-ignore
  feet(pods, [[800, 5], [850, 2.5]], 'S', 2.8, coat); // prettier-ignore

  for (const side of sides) {
    crest(y, flank(body, 586, 2, side, 1), 25, coat);
    jets(y, body.spot(120, 2.5, 2.4, side), 18, 5, coat);
    jets(y, pods.spot(836, 5, 2.4, side), 20, 9, coat);
    for (let i = 0; i < 8; i++) hatch(y, body.spot(500 + i * 15, 1.75, 2.2, side), 3.6, coat, i);
    for (let i = 0; i < 9; i++)
      lamp(y, body.spot(70 + i * 44, 3.24, 2.3, side), 2.4, i % 5 ? paint.engine : paint.warn);
    for (let i = 0; i < 5; i++) lamp(y, arm.spot(48 + i * 10, 0.5, 1.9, side), 2.6, paint.window, coat, i);
  }
  for (const side of sides)
    panel(y, upon(y, 904, side * 12, -4, [-1, 0, 0]), 14, 16, [-2, 2], paint.engine, { round: 4, glow: 0.6 });
  return y.done();
}
