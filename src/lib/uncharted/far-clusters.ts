import type { FarId } from '../flight/far-reaches';
import type { ClusterRow, Signature } from './clusters';

// The clusters of the Kuiper belt, in the same terms as those of the long belt
// (`clusters.ts`). Out there the rocks are kilometres across. It is so cold
// that they hardly glow, so the infrared sees less and the radar has to work
// harder. What nobody finds anywhere else lies here: nitrogen ice, and the red
// tar that four billion years of starlight make of it.

const row = (
  near: FarId, name: string, [heat, radar, odds, known]: [number, number, number, Signature['known']?],
  [bearing, far, span, rocks, hours]: [number, number, number, number, number],
  mix: ClusterRow['mix'], keeper: ClusterRow['keeper'], word: string, risk: ClusterRow['risk'] = 'quiet',
): ClusterRow => ({ near, name, word, risk, far, bearing, span, rocks, hours, mix, keeper, sign: { heat, radar, odds, known } });

export const farTable = {
  // ── In step with Neptune ──
  'kuiper-step-a': row('kuiper-step', 'The Waltz', [0.4, 0.6, 10, 'rumoured'], [52, 18, 48, 6, 12],
    { R: 0.6, F: 0.4 }, ['F', 'nitrogen', 'B'], 'The probe that dropped the buoys saw this one on the way in. It had no time to stop, and no brakes.'),
  'kuiper-step-b': row('kuiper-step', 'Cloakroom', [0.35, 0.5, 9], [168, 31, 36, 5, 15],
    { R: 0.7, F: 0.3 }, ['R', 'tholin', 'B'], 'Red coats, all of them, hung up in the dark and never fetched.'),
  'kuiper-step-c': row('kuiper-step', 'The Late Train', [0.3, 0.45, 7], [281, 44, 42, 5, 18],
    { F: 0.7, R: 0.3 }, ['F', 'deuterium', 'B'], 'It comes by once in 248 years, and is exactly on time.'),
  // ── Never touched ──
  'kuiper-quiet-a': row('kuiper-quiet', 'The Pairs', [0.45, 0.55, 10, 'rumoured'], [35, 21, 52, 6, 13],
    { R: 0.9, F: 0.1 }, ['R', 'tholin', 'B'], 'Two lumps to a rock, nearly all of them. They met so slowly that nothing broke.'),
  'kuiper-quiet-b': row('kuiper-quiet', 'First Morning', [0.4, 0.4, 9], [143, 36, 38, 6, 16],
    { R: 1 }, ['R', 'tholin', 'A'], 'Just as it was on the day it was made. Pip has asked us to wipe our feet.'),
  'kuiper-quiet-c': row('kuiper-quiet', 'Heavy Secret', [0.35, 0.3, 8], [262, 52, 40, 5, 19],
    { R: 0.8, F: 0.2 }, ['R', 'deuterium', 'A'], 'Heavy ice under red tar. It has been kept longer than there has been anybody to keep it from.'),
  // ── The pieces of Haumea ──
  'kuiper-snow-a': row('kuiper-snow', 'The Crockery', [0.3, 0.7, 10, 'rumoured'], [71, 16, 56, 7, 12],
    { F: 1 }, ['F', 'nitrogen', 'A'], 'White pieces of something large. Whoever dropped it has not owned up.'),
  'kuiper-snow-b': row('kuiper-snow', 'Clean Sheets', [0.25, 0.6, 9], [195, 33, 40, 6, 15],
    { F: 0.9, R: 0.1 }, ['F', 'ice', 'A'], 'Water ice, and nothing else, by the cubic kilometre.'),
  'kuiper-snow-c': row('kuiper-snow', 'The Hard Centre', [0.3, 0.8, 7], [318, 47, 34, 5, 18],
    { M: 0.5, F: 0.5 }, ['M', 'pgm', 'A'], 'The middle of the broken world, with the weight still in it.'),
  // ── Where the large ones stop ──
  'kuiper-ledge-a': row('kuiper-ledge', 'Last Row', [0.35, 0.5, 10, 'rumoured'], [44, 24, 44, 6, 14],
    { R: 0.6, F: 0.4 }, ['R', 'tholin', 'A'], 'Behind this row the seats are empty.'),
  'kuiper-ledge-b': row('kuiper-ledge', 'The Overhang', [0.3, 0.35, 8], [157, 41, 36, 6, 18],
    { R: 0.5, F: 0.5 }, ['F', 'deuterium', 'A'], 'Large, dark and leaning out over nothing at all.'),
  'kuiper-ledge-c': row('kuiper-ledge', 'What Stopped Them', [0.25, 0.25, 7], [273, 63, 30, 4, 22],
    { R: 0.5, M: 0.5 }, ['R', 'tholin', 'A'], 'A few very large ones, all by themselves. It explains nothing.', 'watched'),
} satisfies Record<string, ClusterRow>;
export type FarClusterId = keyof typeof farTable;
export const farClusterIds = Object.keys(farTable) as FarClusterId[];
