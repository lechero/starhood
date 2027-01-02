import near from '../../data/near-stars.json';
import { LY_AU } from '../astro/constants';
import { raDecToEcliptic } from '../astro/frames';
import type { Vec3 } from '../astro/kepler';

// The nearest stars: what the catalogues measured (`data/near-stars.json`),
// and a line of our own for the ones with a story. Facts only. What the
// game makes up is made up in `star-work.ts`, and says so.

export interface NearPlanet {
  name: string;
  /** Earth masses. From a wobble it is the least it can be. */
  earths: number;
  /** Earth radii. Worked out from the mass, unless it crosses the face of its star. */
  radius: number;
  au: number;
  days: number;
  /** As a bare rock would have it. Air changes that. */
  tempK: number;
  year?: number;
  method?: string;
}
export interface NearStar {
  id: string;
  name: string;
  ly: number;
  /** From the Sun, in AU. */
  at: Vec3;
  color: string;
  tempK?: number;
  /** In suns. */
  radius?: number;
  /** How bright it would be at 32.6 light-years. The Sun is 4.8. */
  mag?: number;
  type?: string;
  planets: readonly NearPlanet[];
  /** The other suns beside it: how far off in AU, how hot, and how large. Nothing: it is alone as far as anybody knows. */
  mates: readonly Mate[];
  note?: string;
  /** Never lit: a brown dwarf. */
  dark?: boolean;
  /** Burnt out: a white dwarf. */
  ember?: boolean;
}
export interface Mate { name: string; au: number; tempK: number; radius: number }

interface Own { name?: string; note?: string; mates?: Mate[]; dark?: true; ember?: true; tempK?: number; radius?: number }
const mate = (name: string, au: number, tempK: number, radius: number): Mate => ({ name, au, tempK, radius });
const own: Record<string, Own> = {
  'proxima-cen': { name: 'Proxima Centauri', note: 'The nearest star of all, and too dim to see without a glass. It goes round Alpha Centauri once in half a million years.' },
  'alpha-centauri': { mates: [mate('B', 23, 5260, 0.86)], note: 'Two suns much like ours, eighty years to a turn. In 2024 the Webb telescope saw something beside the larger one that may be a planet. Nobody has seen it since.' },
  'barnard-s-star': { name: 'Barnard’s Star', note: 'The fastest star in our sky. Four small worlds, all of them too hot, one behind the other like beads.' },
  'luhman-16': { mates: [mate('B', 3.5, 1210, 0.1)], dark: true, tempK: 1310, radius: 0.1, note: 'Two brown dwarfs that never lit. One of them has clouds, and weather, and it rains something like iron.' },
  'wise-0855-0714': { dark: true, tempK: 260, radius: 0.1, note: 'Colder than ice, and there is water cloud on it. It is a star by courtesy only.' },
  'wolf-359': { note: 'One of the smallest stars there are. It flares without warning.' },
  'lalande-21185': { note: 'The brightest red dwarf in the north, and still too dim to see.' },
  sirius: { mates: [mate('B', 20, 25_000, 0.0084)], note: 'The brightest star in the sky. Its companion is a star burnt out: as heavy as the Sun, and the size of Earth.' },
  'luyten-726-8': { mates: [mate('UV Ceti', 5.5, 2800, 0.16)], note: 'The second of the pair can grow seventy times brighter in a minute.' },
  'ross-248': { note: 'In 36,000 years it will be the nearest star for a while.' },
  'eps-eri': { note: 'A young sun with a belt of dust, and a planet like Jupiter.' },
  'ross-128': { note: 'A quiet red dwarf. Quiet is what one looks for in a red dwarf.' },
  'ez-aquarii': { mates: [mate('B', 1.2, 3000, 0.15), mate('C', 0.03, 2900, 0.13)], note: 'Three red dwarfs in the room of one.' },
  '61-cygni': { mates: [mate('B', 84, 4040, 0.6)], note: 'The first star whose distance anybody measured, in 1838.' },
  procyon: { mates: [mate('B', 15, 7740, 0.012)], note: 'Hotter than the Sun, with a burnt-out star beside it.' },
  'gl-725-a': { mates: [mate('B', 56, 3280, 0.27)] },
  'gj-15-a': { mates: [mate('B', 147, 3200, 0.19)] },
  'eps-ind-a': { mates: [mate('the brown pair', 1460, 1200, 0.09)], note: 'A cold giant goes round it, seen by the Webb telescope. Far out follow two brown dwarfs.' },
  'tau-ceti': { note: 'The nearest quiet star like ours. Planets have been announced, and doubted, and announced.' },
  'teegarden-s-star': { name: 'Teegarden’s Star', note: 'Found in 2003, in pictures taken to look for something else. Two of its worlds could be mild.' },
  'kapteyn-s-star': { name: 'Kapteyn’s Star', note: 'Older than the disc of our Galaxy, and it goes round the wrong way.' },
  'luyten-s-star': { name: 'Luyten’s Star', note: 'In 2017 somebody sent it music by radio. An answer could come in 2042.' },
  'kruger-60': { mates: [mate('B', 9.5, 2900, 0.24)] },
  'ross-614': { mates: [mate('B', 4, 2800, 0.1)] },
  'van-maanen-s-star': { name: 'Van Maanen’s Star', ember: true, radius: 0.011, note: 'The nearest burnt-out star that is alone.' },
  'wolf-424': { mates: [mate('B', 3, 2900, 0.17)] },
  'gj-440': { ember: true, radius: 0.0089, note: 'A white dwarf. It was a sun once, larger than ours.' },
  'gj-1245': { mates: [mate('B', 33, 2900, 0.14), mate('C', 8, 2600, 0.1)] },
  'gj-412': { mates: [mate('B', 190, 2800, 0.13)] },
  'gj-876': { note: 'Four planets, and three of them keep time with one another.' },
  'gj-1002': { note: 'Two worlds near the mass of Earth, both where water could stand.' },
  '40-eridani': { mates: [mate('B', 400, 16_500, 0.014), mate('C', 400, 3100, 0.31)], note: 'An orange sun, a white ember and a red dwarf, in one sky.' },
};

export const nearStars: readonly NearStar[] = (near as unknown as (Omit<NearStar, 'at' | 'mates'> & { ra: number; dec: number })[]).map(({ ra, dec, ...star }) => {
  const words = own[star.id] ?? {};
  const name = words.name ?? star.name;
  // A planet is called after its star, by the name we use for it.
  const planets = star.planets.map((p) => { const letter = / ([b-h])$/.exec(p.name)?.[1]; return letter ? { ...p, name: name + ' ' + letter } : p; });
  return { mates: [], ...star, ...words, name, planets, at: raDecToEcliptic(ra, dec, star.ly * LY_AU) };
});
const byId = new Map(nearStars.map((star) => [star.id, star]));
export const nearStar = (id: string | undefined) => (id === undefined ? undefined : byId.get(id));

/** The colour of a star, in a word. */
export function hue(star: Pick<NearStar, 'tempK' | 'dark' | 'ember'>): string {
  const t = star.tempK;
  if (star.dark) return 'Brown dwarf';
  if (star.ember) return 'White dwarf';
  if (!t) return 'Red or brown';
  return t < 3900 ? 'Red dwarf' : t < 5300 ? 'Orange' : t < 6000 ? 'Yellow' : t < 7500 ? 'Yellow-white' : 'Blue-white';
}
/** Mild enough, as a bare rock, for water to stand with some air over it. Nobody has seen any. */
export const mild = (p: Pick<NearPlanet, 'tempK'>) => p.tempK >= 175 && p.tempK <= 280;
/** Small enough to have ground to stand on, as far as its weight says. */
export const ground = (p: Pick<NearPlanet, 'earths'>) => p.earths < 6;
