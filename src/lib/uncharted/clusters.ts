import type { ReachId } from '../flight/belt-reaches';
import type { Grade, Site } from './claims';
import { farTable, type FarClusterId } from './far-clusters';
import type { RockClass } from './rocks';
import type { GoodsId } from './types';

// The clusters of the long belt. In the real one most of the mass sits in a few
// big bodies, and all of it together weighs three parts in a hundred of the Moon.
// Uncharted supposes there is more: shoals of dark rock that keep to the plane of
// the planets, where the dust glows, the Milky Way shines through and ten thousand
// other rocks drift in front. From a port they cannot be told from the noise.
// Somebody has to go and look.
//
// This is the list of places where a cluster may lie. A save has most of them and
// not all (`belt-scout.ts`), and the rocks in each are its own (`rocks.ts`).

/** How a cluster answers one look. Wet and dark rock is warm in the infrared, metal is loud on the radar. */
export interface Signature {
  heat: number;
  radar: number;
  /** In how many saves of ten it is there. */
  odds: number;
  /** On everybody's chart, or a smudge on an old one. */
  known?: 'charted' | 'rumoured';
}
export interface ClusterRow {
  name: string;
  near: ReachId;
  word: string;
  risk: Site['risk'];
  far: number;
  bearing: number;
  span: number;
  rocks: number;
  hours: number;
  mix: Partial<Record<RockClass, number>>;
  keeper: [RockClass, GoodsId, Grade];
  sign: Signature;
}
const row = (
  near: ReachId, name: string, [heat, radar, odds, known]: [number, number, number, Signature['known']?],
  [bearing, far, span, rocks, hours]: [number, number, number, number, number], risk: Site['risk'],
  mix: ClusterRow['mix'], keeper: ClusterRow['keeper'], word: string,
): ClusterRow => ({ near, name, word, risk, far, bearing, span, rocks, hours, mix, keeper, sign: { heat, radar, odds, known } });

const table = {
  // ── Ahead of Ceres ──
  'ahead-30-a': row('ahead-30', 'The Breadcrumbs', [0.9, 0.4, 10, 'charted'], [48, 6, 52, 7, 6], 'quiet',
    { C: 0.6, S: 0.4 }, ['C', 'hydrate', 'B'], 'The part that both surveys found. Picked over, and still not empty.'),
  'ahead-30-b': row('ahead-30', 'Second Helping', [0.75, 0.35, 10, 'rumoured'], [171, 11, 40, 7, 7], 'quiet',
    { C: 0.5, D: 0.2, S: 0.3 }, ['C', 'ammonia', 'B'], 'The first survey has it and the second does not. One of them was asleep.'),
  'ahead-30-c': row('ahead-30', 'The Loose Change', [0.2, 0.7, 7], [290, 14, 34, 6, 8], 'watched',
    { M: 0.5, S: 0.5 }, ['M', 'cobalt', 'C'], 'Little bright things in a drift of grey. Good for the radar and bad for the paintwork.'),
  'ahead-60-a': row('ahead-60', 'Larkspur Field', [0.8, 0.5, 10, 'charted'], [32, 7, 60, 8, 6], 'quiet',
    { S: 0.5, C: 0.5 }, ['S', 'iron-nickel', 'B'], 'The camp lives on it. Ask before you file next to somebody’s tent.'),
  'ahead-60-b': row('ahead-60', 'Old Marta’s Mistake', [0.45, 0.65, 10, 'rumoured'], [143, 15, 36, 7, 9], 'quiet',
    { S: 0.5, A: 0.3, M: 0.2 }, ['A', 'pallasite', 'C'], 'She sold it for a pump, and has told everybody about it since.'),
  'ahead-60-c': row('ahead-60', 'Trojan Dust', [0.6, 0.15, 7], [251, 21, 44, 6, 10], 'watched',
    { D: 0.6, C: 0.4 }, ['D', 'tar', 'B'], 'Caught at the balance point since before there were oceans. Black as a hat.'),
  'ahead-90-a': row('ahead-90', 'The Long Pew', [0.6, 0.3, 10], [77, 12, 58, 8, 9], 'watched',
    { C: 0.6, D: 0.4 }, ['C', 'ammonia', 'A'], 'Rocks in a row, all facing the Sun, as quiet as a Sunday.'),
  'ahead-90-b': row('ahead-90', 'Coldwater', [0.55, 0.1, 8], [196, 19, 38, 7, 10], 'quiet',
    { D: 0.5, C: 0.5 }, ['D', 'ice', 'A'], 'Ice that never once got warm. Put your hand on it and you lose the glove.'),
  'ahead-90-c': row('ahead-90', 'The Tin Ear', [0.12, 0.6, 7], [318, 24, 30, 6, 11], 'raided',
    { M: 0.8, S: 0.2 }, ['M', 'pgm', 'C'], 'The radar rings like a dropped tray. So it does for everybody else’s.'),
  'ahead-120-a': row('ahead-120', 'Lamplight', [0.7, 0.4, 10, 'rumoured'], [25, 9, 50, 7, 7], 'quiet',
    { C: 0.5, S: 0.3, D: 0.2 }, ['C', 'hydrate', 'A'], 'Occator’s lamp shines on the near side of it. Nobody has gone round the back.'),
  'ahead-120-b': row('ahead-120', 'The Undertow', [0.5, 0.15, 8], [134, 20, 42, 7, 10], 'watched',
    { D: 0.7, C: 0.3 }, ['D', 'tar', 'A'], 'It drifts out of the plane by a hair, and back in two years. That is how it was missed.'),
  'ahead-120-c': row('ahead-120', 'Broken Mirror', [0.15, 0.55, 7], [263, 26, 32, 6, 11], 'watched',
    { A: 0.6, M: 0.4 }, ['A', 'pallasite', 'B'], 'Something big broke here, all the way down to its heart.'),
  'ahead-150-a': row('ahead-150', 'The Blackberries', [0.45, 0.1, 10], [58, 16, 46, 8, 10], 'watched',
    { D: 0.8, C: 0.2 }, ['D', 'deuterium', 'C'], 'Small, dark and a great many of them. Mind the thorns.'),
  'ahead-150-b': row('ahead-150', 'Hammer and Tongs', [0.1, 0.5, 8], [187, 22, 30, 6, 12], 'raided',
    { M: 0.9, A: 0.1 }, ['M', 'pgm', 'B'], 'The core of a little world, in pieces. Somebody else’s beacon is here, and it has been dead for years.'),
  'ahead-150-c': row('ahead-150', 'No Fixed Abode', [0.3, 0.3, 6], [301, 31, 54, 7, 13], 'quiet',
    { S: 0.3, C: 0.3, A: 0.2, M: 0.2 }, ['S', 'cobalt', 'A'], 'A bit of everything, on its way to somewhere else.'),
  // ── Behind Ceres ──
  'astern-30-a': row('astern-30', 'Company Ground', [0.4, 0.8, 10, 'charted'], [40, 6, 48, 7, 6], 'watched',
    { S: 0.6, M: 0.4 }, ['S', 'iron-nickel', 'B'], 'On Halden’s chart, with a note that it is not worth the trip. The note is worth a second look.'),
  'astern-30-b': row('astern-30', 'The Other Half', [0.5, 0.65, 10, 'rumoured'], [156, 10, 42, 7, 7], 'quiet',
    { S: 0.5, M: 0.3, C: 0.2 }, ['M', 'cobalt', 'B'], 'The half of the survey that Halden forgot to publish.'),
  'astern-30-c': row('astern-30', 'Sock Drawer', [0.7, 0.15, 7], [284, 15, 36, 6, 8], 'quiet',
    { C: 0.7, D: 0.3 }, ['C', 'hydrate', 'B'], 'Soft, dark and full of odd ones.'),
  'astern-60-a': row('astern-60', 'The Paddock', [0.4, 0.85, 10, 'charted'], [28, 7, 56, 8, 6], 'watched',
    { M: 0.5, S: 0.5 }, ['M', 'iron-nickel', 'B'], 'Halden put a fence round the good ones. There are more than they have fence.'),
  'astern-60-b': row('astern-60', 'Behind the Shed', [0.3, 0.6, 10, 'rumoured'], [139, 14, 34, 7, 9], 'watched',
    { M: 0.6, A: 0.2, S: 0.2 }, ['M', 'cobalt', 'B'], 'The night shift talks about it, and stops when the foreman comes in.'),
  'astern-60-c': row('astern-60', 'The Anchorites', [0.55, 0.12, 7], [247, 22, 40, 6, 10], 'quiet',
    { D: 0.5, C: 0.5 }, ['C', 'ammonia', 'B'], 'They sit at the balance point, they keep to themselves, and they hold their water.'),
  'astern-90-a': row('astern-90', 'The Slow Dance', [0.3, 0.55, 10], [84, 13, 50, 8, 9], 'watched',
    { S: 0.5, A: 0.3, M: 0.2 }, ['A', 'pallasite', 'B'], 'Pairs of rocks that go round each other, once in an evening.'),
  'astern-90-b': row('astern-90', 'Gravel Pit Nine', [0.15, 0.6, 8], [203, 18, 44, 8, 10], 'raided',
    { M: 0.7, S: 0.3 }, ['M', 'iron-nickel', 'A'], 'There is no Gravel Pit Eight. Whoever wrote this down was not giving the rest away.'),
  'astern-90-c': row('astern-90', 'Grandmother’s Cellar', [0.5, 0.1, 7], [325, 25, 32, 6, 11], 'quiet',
    { C: 0.5, D: 0.5 }, ['D', 'tar', 'A'], 'Dark, cold, and it has kept everything since the beginning.'),
  'astern-120-a': row('astern-120', 'Kettle’s On', [0.65, 0.45, 10, 'rumoured'], [21, 9, 52, 7, 7], 'watched',
    { S: 0.4, C: 0.4, M: 0.2 }, ['S', 'cobalt', 'B'], 'What the camp burns, drinks and sells. They will show you the edge of it.'),
  'astern-120-b': row('astern-120', 'The Lost Property', [0.12, 0.55, 8], [128, 19, 36, 7, 10], 'raided',
    { M: 0.6, A: 0.4 }, ['M', 'pgm', 'B'], 'Three ships were lost looking for it. Two of them turned up as breakers’ stock.'),
  'astern-120-c': row('astern-120', 'Widow’s Peak', [0.4, 0.2, 7], [259, 27, 30, 6, 12], 'quiet',
    { D: 0.6, A: 0.4 }, ['A', 'pallasite', 'A'], 'It climbs ten degrees out of the plane. You have to look down to see it.'),
  'astern-150-a': row('astern-150', 'The Held Breath', [0.42, 0.1, 10], [66, 17, 44, 7, 10], 'quiet',
    { D: 0.7, C: 0.3 }, ['D', 'deuterium', 'C'], 'Nothing here moves, glows or answers. That is what gave it away.'),
  'astern-150-b': row('astern-150', 'Bell Founders', [0.08, 0.5, 8], [192, 23, 32, 6, 12], 'watched',
    { M: 0.8, A: 0.2 }, ['M', 'cobalt', 'A'], 'Solid metal. Knock on one and your own hull hums.'),
  'astern-150-c': row('astern-150', 'The Lodgers', [0.3, 0.25, 6], [308, 32, 48, 7, 13], 'watched',
    { C: 0.4, S: 0.3, D: 0.3 }, ['C', 'hydrate', 'A'], 'They came from outside Jupiter and never left.'),
  // ── Opposite Ceres ──
  'far-side-a': row('far-side', 'The Back Door', [0.45, 0.15, 10], [44, 14, 50, 8, 10], 'watched',
    { D: 0.7, C: 0.3 }, ['D', 'deuterium', 'B'], 'The first thing anyone will ever find on the far side, and nobody has.'),
  'far-side-b': row('far-side', 'Crown Cork', [0.08, 0.48, 10], [131, 21, 34, 7, 12], 'raided',
    { M: 0.8, A: 0.2 }, ['M', 'pgm', 'A'], 'The heart of a world that was never finished. It is heavier than it has any right to be.'),
  'far-side-c': row('far-side', 'Stained Glass', [0.25, 0.35, 10], [212, 25, 36, 7, 12], 'watched',
    { A: 0.8, M: 0.2 }, ['A', 'pallasite', 'A'], 'Green crystal in white metal. Cut a slice, hold it against the Sun, and try to be sensible.'),
  'far-side-d': row('far-side', 'The Deep Freeze', [0.36, 0.06, 7], [276, 33, 40, 7, 14], 'quiet',
    { D: 1 }, ['D', 'deuterium', 'A'], 'Snow from before the Sun was lit. Reactor crews would weep.'),
  'far-side-e': row('far-side', 'Nobody’s Business', [0.15, 0.3, 6], [339, 38, 28, 6, 15], 'raided',
    { M: 0.4, D: 0.3, A: 0.3 }, ['D', 'deuterium', 'A'], 'It is on no chart at all, and somebody has been here before.'),
} satisfies Record<string, ClusterRow>;

export type BeltClusterId = keyof typeof table;
export type ClusterId = BeltClusterId | FarClusterId;
/** Those of the long belt, and then those past Neptune (`far-clusters.ts`). The order fixes the names of the rocks, so new ones go to the end. */
export const beltClusterIds = Object.keys(table) as BeltClusterId[];
export const clusterIds: readonly ClusterId[] = [...beltClusterIds, ...(Object.keys(farTable) as FarClusterId[])];
export const clusters: Record<ClusterId, ClusterRow> = { ...table, ...farTable };
