import { LY_AU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { availableDeltaV } from '../flight/fuel';
import { engines, shedOf } from './engines';
import { massOf } from './game';
import { bubbleAu, farAt, farBody, farProbes, moonsOf, probeAt } from './star-places';
import { ground, hue, mild, nearStar, type NearPlanet } from './star-data';
import { farSay, lightSay, starStops } from './star-scale';
import { ownProbeAt, probes, probeYears, starBook, worldNamed } from './star-work';
import { dateAt } from './readings';
import type { EngineId, Game } from './types';

// What the card says of a thing past Sol. What was measured is said plainly,
// what was worked out says so, and the years it would take to go there are
// those of the engine we own. They are not a joke of ours.

export interface FarCard {
  id: string;
  title: string;
  kind: string;
  /** Whether there is something to see of it in the window of the card. */
  face: boolean;
  /** What the window shows beside it. */
  beside?: string;
  rows: { name: string; text: string }[];
  note?: string;
  planets?: PlanetRow[];
  /** How sure all of it is. */
  sure?: string;
  trip?: Trip;
}
export interface PlanetRow { name: string; size: string; year: string; warmth: string; mild: boolean }
export interface Trip { years: number; engine: string; text: string; voyager: string }

const count = (n: number) => (n >= 1000 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n)));
/** Two figures are as much as anybody can promise over such a way. */
const about = (n: number) => { const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / step) * step; };

/** The engine of ours that gives most for a tonne. */
export function bestEngine(game: Pick<Game, 'engines'>): EngineId {
  return [...shedOf(game).owned].sort((a, b) => engines[b].gives - engines[a].gives)[0];
}
const KMS_AU_YEAR = (365.25 * 86_400) / 149_597_870.7;
/** Half the tank to go, and half to stop: what is left between is how fast she would fly, in AU a year. */
export function starPace(game: Game): number {
  const mass = massOf(game), now = engines[shedOf(game).fitted].gives, best = engines[bestEngine(game)].gives;
  const dv = availableDeltaV(mass.tankKg, { ...mass, cargoKg: 0, trim: ((mass.trim ?? 1) * best) / now }, 0.05);
  return (dv / 2) * KMS_AU_YEAR;
}
export const VOYAGER_PACE = farProbes.find((p) => p.id === 'voyager-1')!.pace;
export function tripTo(game: Game, au: number): Trip {
  const years = about(au / starPace(game)), engine = engines[bestEngine(game)].name;
  return {
    years, engine,
    text: years < 2 ? 'about a year' : count(years) + ' years',
    voyager: count(about(au / VOYAGER_PACE)) + ' years',
  };
}

const earths = (p: NearPlanet) => {
  const n = p.earths >= 40 ? p.earths / 317.8 : p.earths, unit = p.earths >= 40 ? ' Jupiter' : ' Earth';
  const text = n >= 10 ? String(Math.round(n)) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2);
  return text + unit + (text === '1' ? '' : 's');
};
const year = (days: number) => (days < 2 ? days.toFixed(1) + ' days' : days < 700 ? Math.round(days) + ' days' : Math.round(days / 365.25) + ' years');
/** What a planet is, in one line. */
export const planetRow = (p: NearPlanet): PlanetRow => ({
  name: p.name, size: earths(p), year: year(p.days), mild: mild(p) && ground(p),
  warmth: p.tempK > 700 ? 'glowing hot' : p.tempK > 280 ? 'too hot' : mild(p) ? (ground(p) ? 'mild, as a bare rock' : 'mild, with no ground') : 'frozen',
});

const regions: Record<string, Omit<FarCard, 'id' | 'face'>> = {
  kuiper: {
    title: 'Kuiper belt', kind: 'Ice beyond Neptune', rows: [{ name: 'Where', text: '30 to 50 AU' }, { name: 'Known', text: 'more than 4,000 bodies' }],
    note: 'What was left over when the planets were made, and never melted. Pluto is the one that got a name early.',
    sure: 'The places of the grains are drawn by chance, as thick as the surveys say. The named bodies stand where they are.',
  },
  bubble: {
    title: 'Heliopause', kind: 'Where the wind of the Sun ends', rows: [{ name: 'Ahead of the Sun', text: Math.round(bubbleAu([-0.25, -0.96, 0.09])) + ' AU' }, { name: 'Crossed by', text: 'Voyager 1 in 2012, Voyager 2 in 2018' }],
    note: 'The Sun blows off more than a million tonnes each second, and out here the gas between the stars stops it. Inside the orange shell the wind is still faster than sound.',
    sure: 'The blunt end was measured twice, by the Voyagers. The length of the tail is a guess.',
  },
  oort: {
    title: 'Oort cloud', kind: 'Where the long comets come from', rows: [{ name: 'Where', text: 'about 2,000 to 100,000 AU' }, { name: 'Seen so far', text: 'nothing, ever' }],
    note: 'Comets fall in from every side, so there must be a cloud of them all round. It reaches a third of the way to the next star.',
    sure: 'Nobody has seen a single body of it out there. All of this is worked out from the comets that came.',
  },
};

/** Everything there is to say, for a thing on the far picture. */
export function farCard(game: Game, id: string, jd: number, ship: Vec3): FarCard | undefined {
  const region = regions[id];
  if (region) return { id, face: false, ...region };
  const away = (at: Vec3) => Math.hypot(at[0] - ship[0], at[1] - ship[1], at[2] - ship[2]);
  if (id === 'sun') {
    const au = Math.hypot(...ship);
    return {
      id, title: 'Sun', kind: 'Yellow · the one we know', face: true, beside: 'The blue dot is Earth, to the same scale',
      rows: [{ name: 'From us', text: farSay(au) }, { name: 'Its light takes', text: lightSay(au) }, { name: 'Warmth', text: '5,772 K' }],
      note: 'From the nearest star it is one more bright light in Cassiopeia. Nobody would look twice.',
    };
  }
  const star = nearStar(id);
  if (star) {
    const au = star.ly * LY_AU, rows = [{ name: 'Distance', text: farSay(au) }, { name: 'A word takes', text: lightSay(au) }];
    if (star.radius) rows.push({ name: 'Size', text: star.ember ? 'about Earth' : star.dark ? 'about Jupiter' : star.radius >= 0.995 ? star.radius.toFixed(1) + ' Suns' : Math.round(star.radius * 100) + '% of the Sun' });
    if (star.tempK) rows.push({ name: 'Warmth', text: count(star.tempK) + ' K' });
    if (star.mates.length) rows.push({ name: 'Beside it', text: star.mates.map((m) => m.name + ', ' + (m.au < 1 ? 'very close' : count(m.au) + ' AU off')).join(' · ') });
    return {
      id, title: star.name, kind: hue(star) + (star.mates.length ? star.mates.length > 1 ? ' · a triple' : ' · a pair' : ''), face: true,
      beside: star.ember ? 'The arc is the edge of Earth, to the same scale' : star.dark || (star.radius ?? 1) < 0.02 ? 'The arc is the edge of Jupiter, to the same scale' : 'The arc is the edge of the Sun, to the same scale',
      rows, note: star.note, planets: star.planets.map(planetRow),
      sure: star.planets.length
        ? 'Measured: how far, how warm, and the year of each planet. The weight of a planet is the least it can be. Its warmth is that of a bare rock.'
        : 'Measured: how far and how warm. No planet is known here, which does not mean that there is none.',
      trip: tripTo(game, au),
    };
  }
  const body = farBody(id);
  if (body) {
    const at = farAt(body, jd), moons = moonsOf(id).length, au = Math.hypot(...at), el = body.body.orbit;
    return {
      id, title: body.name, kind: body.kind === 'comet' ? 'Comet' : body.kind === 'dwarf' ? 'Dwarf planet' : 'Planet', face: true,
      beside: body.kind === 'comet' ? 'As it looks near the Sun. Out here it is a dark lump of ice' : moons ? 'With its largest moons, closer in than they are' : undefined,
      rows: [
        { name: 'From the Sun', text: farSay(au) }, { name: 'From us', text: farSay(away(at)) }, { name: 'A word takes', text: lightSay(away(at)) },
        { name: 'Its year', text: count(about((360 / el.n) / 365.25)) + ' of ours' },
        ...(moons ? [{ name: 'Moons on our chart', text: String(moons) }] : []),
      ],
      note: body.note,
    };
  }
  const own = id === 'own-probe' ? starBook(game).probe : undefined;
  if (own) {
    const at = ownProbeAt(own, game.at), kind = probes[own.kind], years = probeYears(own.kind, own.star);
    return {
      id, title: kind.name, kind: 'Our probe, on its way to ' + worldNamed(game, own.star), face: true,
      rows: [
        { name: 'From the Sun', text: farSay(Math.hypot(...at)) }, { name: 'A word takes', text: lightSay(away(at)) }, { name: 'Goes', text: count(kind.c * 173.14) + ' AU a day' },
        { name: 'Left', text: dateAt(game, own.since) }, { name: 'On its way', text: years + ' years' },
      ],
      note: kind.word + ' ' + kind.stops,
      sure: 'No such probe exists. The speed is what people have worked out for a small sail pushed by light.',
    };
  }
  const probe = farProbes.find((p) => p.id === id);
  if (!probe) return;
  const at = probeAt(probe, jd);
  return {
    id, title: probe.name, kind: 'Probe, launched ' + probe.launched, face: true,
    rows: [
      { name: 'From the Sun', text: farSay(Math.hypot(...at)) }, { name: 'From us', text: farSay(away(at)) }, { name: 'A word takes', text: lightSay(away(at)) },
      { name: 'Goes', text: probe.pace.toFixed(1) + ' AU a year' }, { name: 'Still heard', text: probe.heard ? 'Faintly' : 'No' },
    ],
    note: probe.note,
  };
}

/** The stops past Sol on the zoom rail. They come with the captain's reach: first the far planets, and with a company of our own the rest. The wheel always goes all the way. */
export const farStops = (game: Pick<Game, 'company' | 'tally'>, belt: boolean) =>
  game.company ? [...starStops] : belt || game.tally.visited.includes('occator') ? starStops.slice(0, 1) : [];
