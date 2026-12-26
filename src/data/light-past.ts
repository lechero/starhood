/**
 * What was going on when light now arriving set out. Each entry holds from `from` years ago back to
 * the next one's, so whatever a view's edge or a galaxy's distance works out to, the line shown for
 * it is true.
 *
 * Dates: geological periods from the International Chronostratigraphic Chart (ICS, 2024); the last
 * ice age at its coldest, Clark et al. 2009; the oldest Homo sapiens, Hublin et al. 2017; the oldest
 * stone tools, Harmand et al. 2015; Sahelanthropus, Brunet et al. 2002; the first oxygen, Lyons et
 * al. 2014; the oldest rocks, Bowring & Williams 1999; the age of the solar system, Connelly et al.
 * 2012; the peak of star making, Madau & Dickinson 2014; reionization, Planck Collaboration 2020.
 * The turn from slowing to speeding up follows from the same cosmology as every distance here.
 */
export interface Past {
  /** Years ago. */
  from: number;
  text: string;
}

/** Where the story moves off Earth, because there was none. */
export const BEFORE_EARTH = 4.567e9;

export const LIGHT_PAST: Past[] = [
  { from: 330, text: 'the Renaissance, and the first telescopes' },
  { from: 630, text: 'the Middle Ages' },
  { from: 1530, text: 'the ancient world of Rome, Han China and Greece' },
  { from: 3000, text: 'the Bronze Age, with the first writing and the pyramids' },
  { from: 5400, text: 'the first farmers, on land the ice had left' },
  { from: 11_700, text: 'the ice sheets melting back' },
  { from: 19_000, text: 'the last ice age at its coldest' },
  { from: 26_500, text: 'people painting in caves' },
  { from: 45_000, text: 'people spreading across Asia to Australia' },
  { from: 70_000, text: 'the first Homo sapiens, in Africa' },
  { from: 330_000, text: 'Homo erectus, with hand axes' },
  { from: 1.76e6, text: 'our ancestors chipping the first stone tools' },
  { from: 3.4e6, text: 'the first apes to walk upright' },
  { from: 7e6, text: 'grasslands spreading, and many kinds of ape' },
  { from: 23.04e6, text: 'Antarctica newly under ice' },
  { from: 33.9e6, text: 'a warm world, as the ancestors of whales took to the sea' },
  { from: 56e6, text: 'mammals spreading after the dinosaurs' },
  { from: 66e6, text: 'the dinosaurs’ last age, and the first flowers' },
  { from: 143.1e6, text: 'the Jurassic, with giant dinosaurs and the first birds' },
  { from: 201.4e6, text: 'the first dinosaurs and the first mammals' },
  { from: 251.9e6, text: 'one great continent, Pangaea' },
  { from: 298.9e6, text: 'coal forests and giant insects' },
  { from: 358.9e6, text: 'the age of fishes, and the first four-legged animals' },
  { from: 419.6e6, text: 'the first plants on land' },
  { from: 486.9e6, text: 'the first animals with shells, legs and eyes' },
  { from: 538.8e6, text: 'the first large animals, all of them soft' },
  { from: 635e6, text: 'an Earth frozen almost to the equator' },
  { from: 720e6, text: 'microbes, and the first seaweeds' },
  { from: 1.8e9, text: 'oxygen building up in the air for the first time' },
  { from: 2.45e9, text: 'nothing alive but microbes' },
  { from: 3.5e9, text: 'the oldest rocks we have, and perhaps the first life' },
  { from: 4.03e9, text: 'a new Earth and a new Moon' },
  { from: BEFORE_EARTH, text: 'The expansion of space had begun to speed up' },
  { from: 6.1e9, text: 'Gravity was still slowing the expansion of space' },
  { from: 9e9, text: 'Galaxies were making stars faster than ever before or since' },
  { from: 11.6e9, text: 'Galaxies were small, ragged and merging' },
  { from: 12.8e9, text: 'The first galaxies were clearing the fog between them' },
  { from: 13.45e9, text: 'There was little to see: the first stars were only starting to shine' },
  { from: 13.78e9, text: 'This is the first light there is, let go as the first atoms formed' },
];

/** What was going on `years` ago, as a sentence, or null for times within a few lifetimes. */
export function pastAt(years: number): string | null {
  const entry = LIGHT_PAST.findLast((past) => years >= past.from);
  if (!entry) return null;
  return entry.from >= BEFORE_EARTH ? `${entry.text}.` : `On Earth then: ${entry.text}.`;
}
