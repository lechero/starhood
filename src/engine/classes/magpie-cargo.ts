import type { Vec3 } from '../../lib/astro/kepler';
import { BAYS, racks, type PodSize, type Seat, type Stowed } from '../../lib/uncharted/pods';
import type { GoodsId } from '../../lib/uncharted/types';
import { amber, at, drum, green, ice, lamp, pearl, point, shade, sides, silver, slab, slate, steel, tube, white, type Ctx } from './kit';

// A Magpie's cargo deck: the racks along her spine and the pods in them, in
// her hull units. The racks are cells, open above, so her arm can lift a pod
// out of any of them: posts at every frame, bearers under the lower pods and
// a pair of latches on each post for the pods above. Which pod stands where
// is worked out in src/lib/uncharted/pods.ts.

/** Metres to one unit of her frame: 140 m over the 240 stations of a class hull. */
export const magpieMetresPerUnit = 140 / 240;
/** A single pod in metres: long, wide and high. Her shuttle carries the same pod. A longer one has the same width and height. */
export const magpiePodMetres: Vec3 = [4.6, 3.6, 3.4];
const [single, podWide, podHigh] = magpiePodMetres.map((m) => m / magpieMetresPerUnit);
/** Her racks, in hull units: the bays and their pitch from the first station, how far out the rows stand and how high, and the posts. */
export const magpieRacks = {
  bays: BAYS,
  firstBay: 72,
  pitch: 9.2,
  inner: 8.6,
  outer: 16.6,
  lower: -1,
  upper: 5.67,
  /** The posts outside each row, the ones between the first row and the spine, and the top of them all. */
  post: 12.6,
  outerPost: 20.4,
  innerPost: 4.9,
  top: 8.9,
} as const;
const { bays, firstBay, pitch, lower, upper, post, outerPost, innerPost, top } = magpieRacks;

/** How long a pod is, in hull units: a double also fills the gap between its two places. */
export const podLength = (size: PodSize) => (size - 1) * pitch + single;
/** The middle of a pod in its place. Hull units. */
export const podMiddle = ({ bay, side, level, outer, size }: Seat & { size: PodSize }): Vec3 => [
  at(firstBay + bay * pitch + (pitch - single) / 2 + podLength(size) / 2),
  side * (outer ? magpieRacks.outer : magpieRacks.inner),
  level ? upper : lower,
];
/** The box a pod fills about its middle: half its length, width and height. */
export const podHalf = (size: PodSize): Vec3 => [podLength(size) / 2, podWide / 2, podHigh / 2];

/** What each kind of goods is shipped in, so her load can be read from outside. */
export const podPaint: Record<GoodsId, number> = {
  machinery: 0x5d7f9e,
  food: 0x7fb069,
  propellant: white,
  ice: 0xb9e3f2,
  metals: silver,
  hydrate: 0x4a8fc0,
  'iron-nickel': 0x8d7565,
  basalt: 0x59606b,
  pgm: 0xd8bd6a,
  optics: pearl,
  electronics: 0x2f8f63,
  ceramics: 0xc96b4b,
  filters: 0x2fb5a8,
  cells: 0xe39a3c,
  ammonia: 0xd8dfa0,
  tar: 0x3a3340,
  cobalt: 0x3f63c8,
  pallasite: 0x9fc35a,
  deuterium: 0x8f78e0,
  glass: 0x8fd8cf,
  plastics: 0xe7608f,
  alloy: 0x6a5f8f,
  sheet: 0x27397a,
  bits: 0xf0c419,
  medicine: 0xd93a3a,
  sections: 0xe8702a,
  drones: 0xa8d626,
  helium3: 0xf08cc8,
  nitrogen: 0xbfd2f5,
  tholin: 0x8e3a26,
  'comet-ice': 0x8fe9f5,
  ilmenite: 0x4a4650,
  sulfur: 0xe8cf3a,
  methane: 0xd98a3c,
  oxygen: 0x6fb4f0,
  'reactor-fuel': 0xff5c39,
  titanium: 0x9db4d6,
  silicon: 0x4c5f8a,
};

/** One pod about a middle. Propellant travels in a tank in a frame, and everything else in a box. */
export function drawPod(c: Ctx, [x, y, z]: Vec3, size: PodSize, goods: GoodsId) {
  const tone = podPaint[goods],
    dark = shade(tone, -0.45),
    long = podLength(size),
    s = x + 120,
    [s0, s1] = [s - long / 2, s + long / 2];
  // On the chart a pod is a plain box.
  if (!c.mid) return c.b.box(x, y, z, long, podWide, podHigh, tone);
  if (goods === 'propellant' || goods === 'helium3' || goods === 'oxygen' || goods === 'methane') {
    drum(c, s0 + 0.5, s1 - 0.5, y, z, podHigh / 2 - 0.25, tone, { seg: c.fine ? 14 : 8, head: 1.6 });
    for (const side of sides)
      for (const rise of sides)
        c.b.box(x, y + side * (podWide / 2 - 0.3), z + rise * (podHigh / 2 - 0.3), long, 0.6, 0.6, slate);
  } else slab(c, s0, s1, y, podWide, z - podHigh / 2, z + podHigh / 2, tone, { round: 0.9, bevel: c.fine ? 0.6 : 0, ends: shade(tone, -0.2) });
  // A frame at both ends, and one over every joint of a longer pod.
  for (const end of [s0 + 1.1, s1 - 1.1]) c.b.box(at(end), y, z, 1.1, podWide + 0.5, podHigh + 0.5, dark);
  if (!c.fine) return;
  for (let i = 1; i < size; i++) c.b.box(at(s0 + i * pitch - 0.66), y, z, 0.6, podWide + 0.3, podHigh + 0.3, dark);
  // The plate the arm takes hold of in the middle of the lid, with its two pins.
  c.b.box(x, y, z + podHigh / 2 + 0.16, 2.6, 2.9, 0.32, slate);
  for (const side of sides) c.b.box(x, y + side * 0.95, z + podHigh / 2 + 0.36, 1.2, 0.5, 0.2, amber);
  // A lettered panel on each long wall, and a seal lamp on the one that looks outboard.
  if (goods !== 'propellant')
    for (const side of sides) c.b.box(at(s0 + 3.5), y + side * (podWide / 2 + 0.06), z + 0.5, 2.4, 0.16, 1.7, tone === white || tone === pearl ? slate : white);
  // A tank has no wall there: its lamp is on the frame at the end.
  const tank = goods === 'propellant';
  c.b.box(at(s1 - (tank ? 1.1 : 2.6)), y + Math.sign(y) * (podWide / 2 + (tank ? 0.3 : 0.06)), z + 1.5, 1, 0.24, 0.6, green, 1.3);
}
export const drawCargo = (c: Ctx, pods: readonly Stowed[]) => {
  for (const pod of pods) drawPod(c, podMiddle(pod), pod.size, pod.goods);
};

/** Where the long rails of the inboard rows end, inside her plating: under the stern quarter, on its deck, and in the cabin. Stations. */
const moored = { aft: 62, deck: 59, fore: 179 };
/** The racks a tier of her hold brings. Tier 0 is what the class is built with. */
export function drawRacks(c: Ctx, tier: number) {
  const frame = (i: number) => firstBay + i * pitch;
  for (const { side, level, outer, from, bays: n } of racks.filter((rack) => rack.tier === tier)) {
    const wall = outer ? outerPost : post,
      near = outer ? post : innerPost,
      row = outer ? magpieRacks.outer : magpieRacks.inner,
      to = from + n;
    if (!level) {
      // Two bearers under each place, a rail along their ends and a stub at every frame.
      for (let bay = from; bay < to; bay++) {
        const s0 = frame(bay) + (pitch - single) / 2;
        for (const s of c.fine ? [s0 + 1.5, s0 + single - 1.5] : [s0 + single / 2]) c.b.box(at(s), side * row, -4.45, c.fine ? 1 : 3, 8.4, 0.9, steel);
        // An empty place shows the two bars that lock a pod down.
        if (c.fine) for (const s of [s0 + 0.6, s0 + single - 0.6]) c.b.box(at(s), side * row, -3.9, 0.7, podWide - 0.6, 0.4, amber);
      }
      // The inboard rows run on into her: the stern quarter aft, and the corner of the cabin forward.
      const aft = outer ? frame(from) : moored.aft,
        fore = outer ? frame(to) : moored.fore;
      tube(c, point(aft, side * wall, -4.45), point(fore, side * wall, -4.45), 0.5, slate, { seg: 5 });
      // Where no tall post stands from the first there is a stub, with a cap on it.
      for (let i = from; i <= to; i++) {
        if (!outer && (side > 0 ? i <= 6 : true)) continue;
        c.b.box(at(frame(i)), side * wall, -3.2, 0.8, 0.8, 2.6, slate);
        if (c.fine) c.b.box(at(frame(i)), side * wall, -1.7, 0.9, 0.9, 0.5, i % 5 ? silver : amber);
      }
      continue;
    }
    // Two posts at every frame, a latch on each for the pods above, and a rail along the top.
    for (let i = from; i <= to; i++) {
      // A rack that carries on from another shares the post between them. The
      // outside posts to starboard are there from the first: they carry the arm's rail.
      if (i > from || !racks.some((rack) => rack.tier < tier && rack.level && rack.outer === outer && rack.from + rack.bays === from)) {
        if (side > 0 || outer) c.b.box(at(frame(i)), side * wall, (top - 4.4) / 2, 0.8, 0.8, top + 4.4, slate);
        if (!outer) c.b.box(at(frame(i)), side * near, (top - 3.5) / 2, 0.6, 0.6, top + 3.5, steel);
      }
      const wide = i === from || i === to ? 1.5 : 2.4,
        s = frame(i) + (i === from ? 0.5 : i === to ? -0.5 : 0);
      if (c.fine)
        for (const [y, inward] of [[wall, -1], [near, 1]] as const)
          c.b.box(at(s), side * (y + inward * 0.75), upper - podHigh / 2 - 0.3, wide, 1, 0.5, amber);
    }
    if (side > 0 || outer) {
      const aft = !outer && !from ? moored.deck : frame(from),
        fore = !outer && to === bays ? moored.fore : frame(to);
      tube(c, point(aft, side * wall, top), point(fore, side * wall, top), 0.42, slate, { seg: 5 });
    }
    if (!outer && side > 0) tube(c, point(frame(from), side * near, top), point(frame(to), side * near, top), 0.34, steel, { seg: 5 });
  }
  if (tier) return;
  // The posts that carry the arm's rail, and the floodlights that work the deck.
  for (let i = 0; i <= bays; i++) c.b.box(at(frame(i)), -post, (top - 4.4) / 2, 0.8, 0.8, top + 4.4, slate);
  if (!c.fine) return;
  for (const i of [0, 3, 6]) {
    c.b.box(at(frame(i)), post, top + 0.9, 1.6, 1, 1, steel);
    c.b.box(at(frame(i)), post - 0.55, top + 0.75, 1.2, 0.24, 0.6, lamp, 1.7);
  }
  // A strip of working light under the spine's top chord, seen between the pods.
  for (let i = 0; i < bays; i += 2) for (const side of sides) c.b.box(at(frame(i) + pitch / 2), side * 0.5, 6.8, 3.4, 0.4, 0.3, ice, 1.1);
}
