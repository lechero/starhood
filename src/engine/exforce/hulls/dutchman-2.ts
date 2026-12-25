import type { ShipModel } from '../model';
import { HullBuilder, U, ball, both, finish, spot, tube, type P3 } from '../parts';
import {
  block,
  bottle,
  dockAt,
  dockingBay,
  hangarBays,
  cylinder,
  drums,
  enginePod,
  garland,
  hide,
  head,
  mark,
  oval,
  paints,
  panel,
  spine,
  spun,
  strut,
  thuraninClamp,
  turnTo,
} from '../kit-thuranin';

// The Flying Dutchman 2.0. Her old bow is untouched, and behind it stands what
// Skippy could make from the rest: a short spine with one ring of docking bays, a
// stern block under borrowed armour, and two great drives in place of six.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, hot, lamp } = paints;
// Armour of the Kristang frigate Flower, new plate fresh from the workshop, and
// old plate burnt by the ambush.
const scale = 0x3a4a37,
  hide_ = 0x2b372b,
  worn = 0x6f7d5f,
  fresh = 0xeef3ef,
  scorched = 0x5f605a,
  ember = 0xff7a3a;
const tau = 2 * Math.PI,
  up = Math.PI / 2,
  // One unit of the old ship is this many of hers.
  metres = 1300,
  k = 2400 / metres;
const ring = 505,
  root = 352,
  back = 648;

// Repairs, by plate. They differ from side to side, as repairs do.
const patches: Record<string, number> = {
  '0-2': fresh, '1-1': scorched, '1-6': fresh, '2-0': fresh, '2-3': scorched, '2-7': scale, '2-9': fresh,
  '3-1': fresh, '3-2': scorched, '3-5': bone, '4-2': scale, '4-3': scale, '4-8': fresh, '4-10': scorched,
};

const rims: Record<string, number> = { '0-4': scorched, '0-17': fresh, '1-3': fresh, '1-21': scale, '1-26': fresh, '2-9': fresh, '2-14': scorched };

function stern(b: HullBuilder) {
  // A cone of heavy struts takes the load of the spine.
  spun(b, [[628, 12], [654, 34], [672, 50], [676, 53, frame], [682, 50]], under, { n: 36 });
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    strut(b, [616, 28 * Math.cos(a), 28 * Math.sin(a)], [674, 52 * Math.cos(a), 52 * Math.sin(a)], 4, i % 3 ? slate : worn, 8);
  }
  // The block, with plates of three origins and two of them missing.
  spun(b, [[680, 50], [686, 52], [884, 52], [892, 46, frame], [900, 40], [926, 36], [930, 28, slate], [948, 24], [952, 15, pit], [940, 13]], under, { n: 36 });
  spun(b, [[941, 13], [940, 8]], red, { n: 20, glow: 1.2 });
  spun(b, [[940.5, 8], [947, 6], [948, 0]], frame, { n: 14 });
  const skin = cylinder(52);
  [[684, 742], [746, 812], [816, 882]].forEach(([s0, s1], row) => {
    for (let i = 0; i < 10; i++) {
      const a = ((i + row / 2) * tau) / 10,
        n = row * 10 + i;
      if (n === 6 || n === 18) {
        // Pipework where a plate is gone.
        for (let j = -1; j < 2; j++) {
          const c = a + tau / 20 + j * 0.16;
          strut(b, [s0 + 4, 53 * Math.cos(c), 53 * Math.sin(c)], [s1 - 4, 53 * Math.cos(c), 53 * Math.sin(c)], 2.2, [sage, bone, rust][j + 1], 6);
        }
        continue;
      }
      panel(b, skin, s0, s1, a + 0.03, a + tau / 10 - 0.03, [bone, pale, slate, fresh, bone, scorched, pale][(n * 3) % 7], { lift: 2.2, ns: 1, na: 4 });
    }
  });
  garland(b, skin, 744, 40, 2, 2, lamp, { skip: 5, h: 0.6 });

  // The back wears armour from the Flower: four rows of overlapping scales.
  const hump = [
    [672, 30, 26, 6, 44],
    [700, 44, 40, 10, 44],
    [780, 52, 52, 10, 44],
    [850, 48, 48, 10, 44],
    [905, 30, 26, 6, 44],
  ];
  hide(b, hump, under, { n: 24, step: 40, sink: 1 });
  const shell = oval(hump);
  for (let row = 0; row < 5; row++) {
    const s0 = 676 + row * 44;
    for (let i = 0; i < 4; i++) {
      const a = 0.12 + (i * (Math.PI - 0.24)) / 4;
      panel(b, shell, s0, s0 + 47, a + 0.02, a + (Math.PI - 0.24) / 4 - 0.02, (row + i) % 3 === 1 ? hide_ : scale, { lift: 7, tilt: -5.4, bevel: 1.6, rim: worn, ns: 2, na: 4 });
    }
  }
  for (let row = 0; row < 4; row++) both((side) => mark(b, shell, 714 + row * 44, up + side * 0.62, 5, 3, ember, 1.6, 7.4));
  // A ridge along the crest, broken where the tower stands.
  for (const s of [690, 712, 734, 756, 778, 858, 880]) block(b, s, s + 17, 0, 7, 76, 44 + 58 - Math.abs(s - 790) * 0.18, hide_, { bevel: 2.4, top: worn });
  // The stub of a frigate's gun tower, left where it was welded on.
  block(b, 796, 842, 0, 22, 88, 112, scale, { bevel: 5 });
  block(b, 804, 834, 0, 12, 110, 118, worn, { bevel: 3 });
  for (const y of [-3, 0, 3]) strut(b, [838, y, 114], [852, y * 2, 142 - Math.abs(y) * 3], 0.9, steel, 5, 0.3);

  // Three reactors hang under the block. The third is not a match.
  for (const [y, tint, band] of [[0, bone, steel], [-40, sage, frame], [40, bone, steel]] as const) {
    const z = y ? -56 : -74;
    bottle(b, 690, 862, y, z, 19, tint, { n: 20, bands: 4, band });
    for (const s of [712, 776, 840]) both((side) => strut(b, [s, y * 0.6 + side * 16, -36], [s, y + side * 17, z + 4], 3, slate, 6));
    spun(b, [[858, 12], [872, 12], [872, 8.6], [866, 8]], frame, { n: 16, y, z });
    spun(b, [[867, 8], [867.5, 0]], y < 0 ? ember : red, { n: 14, y, z, glow: 1.3 });
    const pipe: P3[] = [[694, y * 0.9, z + 14], [674, y * 0.8, z + 22], [656, y * 0.6, -24], [630, y * 0.4, -18]];
    tube(b, pipe, 2.4, y < 0 ? rust : sage, { n: 6 });
  }

  // Two great drives on box pylons.
  both((side) => {
    const y = side * 104;
    enginePod(b, 640, 1000, y, 0, 45, {
      n: 34,
      panels: 8,
      ribs: 5,
      repaint: (i, paint) => (side > 0 ? { 2: fresh, 9: scale, 12: fresh }[i] : { 5: scorched, 7: fresh, 14: scale }[i]) ?? paint,
    });
    for (const z of [-22, 22]) {
      turnTo(b, side > 0 ? 0 : Math.PI, (b) => {
        block(b, 716, 852, z * side, 15, 44, 74, slate, { bevel: 0 });
        for (let i = 0; i < 5; i++) block(b, 724 + i * 26, 738 + i * 26, z * side, 18, 48, 66, i % 2 ? steel : bone, { bevel: 1.5 });
      });
    }
    strut(b, [730, side * 50, 24], [838, side * 66, -24], 3, worn, 6);
    strut(b, [730, side * 50, -24], [838, side * 66, 24], 3, bone, 6);
    // The rear masers stand on the shoulders of the block.
    ball(b, 900, side * 34, 34, 9, bone, { n: 14 });
    spun(b, [[900, 4.6], [926, 4.6], [927, 6.4], [933, 6.4], [934, 4], [954, 3.6], [954.4, 2.4, pit], [950, 0]], steel, { n: 12, y: side * 34, z: 34 });
    spun(b, [[953.6, 2.2], [953.2, 0]], hot, { n: 10, y: side * 34, z: 34, glow: 2 });
  });
  // The jump drive in packs that can burn out one at a time.
  for (let i = 0; i < 10; i++)
    turnTo(b, ((i + 0.5) * tau) / 10, (b) => {
      block(b, 902, 924, 0, 14, 34, 46, i % 4 === 1 ? scorched : slate, { bevel: 2 });
      b.quad(spot([907, -4, 46.2]), spot([919, -4, 46.2]), spot([919, 4, 46.2]), spot([907, 4, 46.2]), i % 4 === 1 ? pit : 0x9fd8ff, i % 4 === 1 ? 0 : 1.4);
    });
}

function build() {
  const b = new HullBuilder();
  const muzzles = head(b, { k, repaint: (row, i, paint) => patches[`${row}-${i}`] ?? paint });
  drums(b, { k, repaint: (drum, i, paint) => rims[`${drum}-${i}`] ?? paint });
  spine(b, root, back, { k, r: 16.5, nodes: [ring], bay: 9, repaint: (i) => (i % 7 === 2 ? worn : i > 11 && i < 15 ? fresh : undefined) });
  // Splints: rough collars clamped over the places where the spine was cut.
  for (const s of [416, 590]) {
    spun(b, [[s, 27], [s, 36], [s + 3, 38], [s + 21, 38], [s + 24, 36], [s + 24, 27]], s > 500 ? scale : slate, { n: 12 });
    for (let i = 0; i < 6; i++)
      turnTo(b, (i * tau) / 6, (b) => {
        block(b, s - 12, s + 36, 0, 9, 32, 43, i % 2 ? worn : bone, { bevel: 2 });
        for (const q of [s - 6, s + 30]) block(b, q - 2, q + 2, 0, 4, 42, 45, frame, { bevel: 0 });
      });
  }
  for (let j = 0; j < 3; j++) dockingBay(b, ring, up + (j * tau) / 3, { k, long: 44, figure: String(j + 1), repaint: j === 1 ? worn : pale });
  stern(b);
  return finish(b, muzzles);
}

// Three bays, a third of a turn apart. The old head ends the room ahead of them
// and the drives the room behind, so they take frigates and destroyers.
const bays = ['Top bay', 'Lower starboard bay', 'Lower port bay'].map((name, j) =>
  dockAt(`bay-${j + 1}`, name, metres, ring, up + (j * tau) / 3, { fore: 200, aft: 172, lean: tau / 6, reach: 60 }),
);

export const model: ShipModel = {
  geometry: build,
  skin: { seams: 1, plates: [4.6, 2.2], gloss: 0.8, sheen: 0x5f8f98 },
  glow: red,
  drives: [[104 * U, 0, 45 * 1.5 * U, -200]],
  close: [
    { label: 'Borrowed armour', pose: [-112, 0, 22, 2.45, 0.95, 170] },
    { label: 'Docking bays', pose: [0, 0, 4, 0.75, 1.1, 170] },
  ],
  guns: { name: 'Forward masers', bolt: 'pulse', color: 0xff5a3c },
  bays: [...bays, ...hangarBays(metres)],
  docked: { 'hangar-port': 'dragon', 'hangar-starboard': 'thuranin-falcon' },
  clamp: thuraninClamp(metres, 60),
  states: [
    {
      id: 'docked',
      label: 'Ships docked',
      docked: { 'bay-1': 'uns-boston', 'bay-2': 'kristang-frigate', 'bay-3': 'ruhar-frigate' },
      shot: { label: 'Ships docked', pose: [0, 0, 4, 0.75, 1.1, 230] },
    },
  ],
};
