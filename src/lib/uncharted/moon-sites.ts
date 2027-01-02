import type { Grade, Site } from './claims';
import { moons, type Moon, type MoonId, type MoonPort } from './moons';
import type { GoodsId } from './types';

// The papers of the moons: real places, with what is really there or near
// enough to it. A paper of these is a site like those of the belt, and a deed
// of it is a deed like any other. What is different about the ground is said
// by `moons.ts` and by the two fields at the end of a row.

export interface MoonSite extends Site {
  ring: 'moon';
  near: MoonPort;
  moon: MoonId;
  /** How the Sun treats it, where that is not how it treats the rest of the moon: a peak that is nearly always lit, or a floor that never is. */
  sun?: 'peak' | 'dark';
  /** Power that comes out of warm ground, once a shaft reaches it. */
  heat?: number;
  /** Something keeps the belts off this one piece of ground, so people live here as they do anywhere. */
  calm?: true;
  /** What a deep drill gets out of it, next to ground that is the ore and nothing else. */
  thin?: number;
}
const site = (
  id: string, name: string, moon: MoonId, ore: GoodsId, grade: Grade, reserve: [number, number], price: number, risk: Site['risk'],
  at: [number, number], paper: string, more: Pick<MoonSite, 'sun' | 'heat' | 'calm' | 'thin'> = {},
): MoonSite => ({ id: 'moon/' + id, name, ring: 'moon', near: moons[moon].near, moon, ore, grade, reserve, price, risk, at, paper, ...more });

/** How much of a day a peak of light is lit. Measured from orbit for the rim of de Gerlache by the south pole: 86 parts in a hundred. */
export const PEAK_LIT = 0.85;

// Latitude north and longitude east, both in degrees, as the IAU's gazetteer has the names.
export const moonSites: readonly MoonSite[] = [
  // Our Moon. Ice only where the Sun never comes, and black sand only in the seas.
  site('gerlache', 'Gerlache Light', 'moon', 'basalt', 'D', [60, 110], 9_500, 'quiet', [-88.7, 291.9], 'The rim of a crater by the south pole. The ore is nothing much. The Sun goes round the horizon and hardly ever sets.', { sun: 'peak' }),
  site('cabeus', 'Cabeus Floor', 'moon', 'ice', 'C', [160, 260], 17_000, 'quiet', [-84.9, 324.5], 'They once crashed a rocket stage here to see what came up. It was water, one part in twenty. Nobody has seen the Sun from here, ever.', { sun: 'dark', thin: 0.4 }),
  site('haworth', 'Haworth Cold', 'moon', 'ice', 'B', [320, 560], 26_000, 'quiet', [-87.5, 354.8], 'Colder than Pluto, and an hour from the port. Bring your own light.', { sun: 'dark', thin: 0.4 }),
  site('tranquillity', 'Tranquillity Sands', 'moon', 'ilmenite', 'B', [320, 560], 21_000, 'quiet', [8.5, 31.4], 'Black sand to the horizon, one part in eight of it ilmenite. The first boots on the Moon stood in it.', { thin: 0.7 }),
  site('littrow', 'Littrow Edge', 'moon', 'ilmenite', 'C', [150, 260], 12_500, 'quiet', [21.5, 29.2], 'The valley with the orange glass is next door, and fenced. This is the sand on the other side of the hill.', { thin: 0.7 }),
  site('procellarum', 'Procellarum Flats', 'moon', 'basalt', 'B', [420, 700], 12_000, 'quiet', [18.4, 302.6], 'The largest sea on the Moon, and the flattest. Basalt, as deep as anybody has cared to drill.'),
  // Phobos and Deimos. Dark, loose and poor, and next to no weight.
  site('stickney', 'Stickney Rim', 'phobos', 'tar', 'C', [140, 240], 12_000, 'quiet', [1, 311], 'The edge of a hole nearly half as wide as the moon it is in. Dark stuff, with tar in it.', { thin: 0.45 }),
  site('limtoc', 'Limtoc Hollow', 'phobos', 'tar', 'D', [60, 110], 7_000, 'quiet', [-11, 306], 'A small crater inside the big one. Mars stands over the edge and fills a good part of the sky.', { thin: 0.45 }),
  site('kepler-ridge', 'Kepler Ridge', 'phobos', 'iron-nickel', 'C', [120, 200], 19_000, 'quiet', [-45, 4], 'Something of iron lies under it, and it is not from here.', { thin: 0.35 }),
  site('swift', 'Swift Hollow', 'deimos', 'hydrate', 'C', [130, 230], 7_500, 'quiet', [12.5, 1.8], 'Dust to the knee, and wet rock under it. One of the two craters on Deimos that have a name.'),
  // Jupiter. The further in, the more there is to dig and the less one may stay.
  site('lofn', 'Lofn Bright', 'callisto', 'ice', 'D', [70, 120], 4_500, 'quiet', [-57.4, 337.7], 'White as a plate. Something hit it not long ago and turned up what was underneath.'),
  site('asgard', 'Asgard Rings', 'callisto', 'ice', 'B', [400, 700], 15_000, 'quiet', [32.2, 220.1], 'Ridge after ridge round an old wound, sixteen hundred kilometres across. Clean ice, and room for a town.'),
  site('galileo-regio', 'Galileo Regio', 'ganymede', 'iron-nickel', 'A', [800, 1_300], 52_000, 'watched', [35.6, 222.4], 'The old dark ground of Ganymede, as large as a continent. What fell here in four thousand million years is still here.', { thin: 0.5 }),
  site('uruk', 'Uruk Furrows', 'ganymede', 'hydrate', 'B', [320, 560], 16_000, 'watched', [0.8, 199.7], 'Ploughed ice, right on the equator. The moon is a magnet, and here it keeps the belts off.', { calm: true }),
  site('pele', 'Pele’s Fall', 'io', 'sulfur', 'A', [900, 1_500], 24_000, 'quiet', [-18.7, 104.7], 'A volcano snows on it, in red. The paper is two years old, and the ground is younger.', { heat: 8 }),
  site('loki', 'Loki’s Shore', 'io', 'basalt', 'A', [900, 1_500], 30_000, 'quiet', [13, 51.2], 'The edge of a lake of lava two hundred kilometres wide. Nobody has robbed it. Nobody has stayed long enough.', { heat: 10 }),
  // Saturn. Methane by the lake, and the one clean sea that comes out to meet you.
  site('narrows', 'Kraken Narrows', 'titan', 'methane', 'B', [600, 950], 9_000, 'quiet', [67, 43], 'Where the two halves of the Kraken Sea meet. The current does half the pumping.'),
  site('ligeia', 'Ligeia Shore', 'titan', 'methane', 'A', [1_200, 2_000], 17_000, 'quiet', [79, 112], 'One does not dig here. One puts a hose in the sea.'),
  site('cairo', 'Cairo Crack', 'enceladus', 'deuterium', 'C', [14, 24], 20_000, 'quiet', [-82, 210], 'A crack a hundred and thirty kilometres long, and warm. The sea comes up through it and snows.', { heat: 4, thin: 0.6 }),
  site('damascus', 'Damascus Crack', 'enceladus', 'deuterium', 'B', [32, 52], 41_000, 'watched', [-79, 75], 'The warmest of the four. The ground hums, and now and then a piece of it leaves.', { heat: 7, thin: 0.6 }),
];
const byId = new Map(moonSites.map((s) => [s.id, s]));
export const isMoonSite = (id: string) => byId.has(id);
/** The ground of a moon under a claim, or nothing for a claim of the belt. */
export const moonSite = (id: string): MoonSite | undefined => byId.get(id);
/** The moon a claim is on. */
export const moonOf = (id: string): Moon | undefined => { const s = byId.get(id); return s && moons[s.moon]; };
/** The ground a port sees to. */
export const groundsOf = (world: string | undefined) => moonSites.filter((s) => s.near === world);

/** What a gallery has room for. A moon has no end of rock, but ships, air and lamps go only so far in from a shaft. What is left of Phobos after Stickney is not to be leaned on. */
const DEEP = 3_000, LOOSE = 900;
/** The ground rooms and bays are cut in, as the rules of a rock read it. */
export const moonBed = (id: string) => { const moon = moonOf(id); return moon && { name: byId.get(id)!.name, metres: moon.loose ? LOOSE : DEEP, solid: true }; };
