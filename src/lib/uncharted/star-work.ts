import type { Vec3 } from '../astro/kepler';
import { enter, tell } from './company-books';
import type { MirrorSite, ProbeKind, StarBook, StarFile, StarJob, Stock } from './company-types';
import { ownPods, unstow } from './goods';
import { note } from './money';
import { goodsIn, type Kit } from './rooms';
import { ground, mild, nearStar, type NearPlanet, type NearStar } from './star-data';
import { farProbes, probeAu } from './star-places';
import { dateOf, USUAL_JD } from './towns';
import { cr, daysOf, did, no, DAY, type Did, type Game, type GoodsId } from './types';

// What a company does about the stars. It builds the Far Glass: mirrors far
// apart that look as one. How far apart they hang says how far they see, and
// how many there are says how long a look takes. They find planets, then air,
// then water. After that comes a probe, and last the keel of a ship that
// nobody can fly yet.
//
// The planets that are known are the real ones. Whatever our glass finds
// beside them is made up, and every card says so.

/** The rank a company has before anybody takes it seriously, and the one for the keel. Places in `ranks`. */
export const GLASS_RANK = 3, KEEL_RANK = 4;
export const GLASS = 'Far Glass';
export const STAR_TOWN = 'highport';

export interface Site { name: string; au: number; days: number; price: number; word: string }
export const sites: Record<MirrorSite, Site> = {
  home: { name: 'Beside Highport', au: 1, days: 10, price: 15_000, word: 'Close enough to send somebody with a cloth.' },
  belt: { name: 'Over Ceres', au: 2.8, days: 45, price: 21_000, word: 'Dark, quiet, and our own people next door.' },
  deep: { name: 'Out with the Trojans', au: 5.2, days: 110, price: 33_000, word: 'Four months to get there. Then it sees for ever.' },
};
export const MIRRORS_MOST = 4;
/** One mirror sees a dot. */
export const MIRRORS_LEAST = 2;
const mirrorKit: Kit = { sheet: 10, optics: 12, sections: 6 };

export interface Probe { name: string; c: number; price: number; kit: Kit; word: string; stops: string }
export const probes: Record<ProbeKind, Probe> = {
  needle: { name: 'Needle', c: 0.2, price: 80_000, kit: { sheet: 30, electronics: 12 }, word: 'As heavy as a teaspoon. A fifth of the speed of light.', stops: 'It cannot stop. It has one hour there, after all those years.' },
  kite: { name: 'Kite', c: 0.05, price: 120_000, kit: { sheet: 60, electronics: 20, sections: 12 }, word: 'A sail as wide as a town. A twentieth of the speed of light.', stops: 'It turns its sail to the other star, slows down and stays.' },
};
export const keel = { price: 250_000, kit: { sections: 120, alloy: 60 } as Kit };

const none: StarBook = { mirrors: [], known: {} };
export const starBook = (game: Pick<Game, 'stars'>): StarBook => game.stars ?? none;
const put = (game: Game, change: Partial<StarBook>): Game => ({ ...game, stars: { ...starBook(game), ...change } });
/** Whether the stars are a matter for this company at all. Once begun it stays one. */
export const starsOpen = (game: Pick<Game, 'stars' | 'company'>, rank: number) => !!game.company && (rank >= GLASS_RANK || !!game.stars);

// ── What the glass can do ──────────────────────────────────────────────

export const mirrorsUp = (game: Pick<Game, 'stars' | 'at'>, at = game.at) => starBook(game).mirrors.filter((m) => m.ready <= at);
/** How far the glass sees, in light-years. The two that hang farthest out stand on two sides of the Sun. */
export function seesTo(mirrors: readonly { at: MirrorSite }[]): number {
  if (mirrors.length < MIRRORS_LEAST) return 0;
  const [a, b] = mirrors.map((m) => sites[m.at].au).sort((x, y) => y - x);
  return Math.min(17, Math.round((3 + 1.6 * (a + b)) * 10) / 10);
}
/** Days for a look: farther is dimmer, and more mirrors gather more light. */
export const lookDays = (star: Pick<NearStar, 'ly'>, step: 0 | 1 | 2, mirrors: number) => Math.ceil(((14 + 3 * star.ly) * [1, 1.5, 2][step] * 2) / Math.max(MIRRORS_LEAST, mirrors));

// ── What is out there ──────────────────────────────────────────────────

/** A number from 0 to 1 that is always the same for the same question in the same game. */
function chance(seed: number, ...about: (string | number)[]): number {
  let h = (2_166_136_261 ^ Math.trunc(seed)) >>> 0;
  for (const c of about.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16_777_619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2_246_822_507) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4_294_967_296;
}
/** The planets of a star as the glass sees them: the real ones, or some of ours where none is known. */
export function planetsAt(seed: number, star: NearStar): readonly (NearPlanet & { ours?: true })[] {
  if (star.planets.length) return star.planets;
  const roll = (about: string, i = 0) => chance(seed, star.id, about, i), many = Math.floor(roll('many') * 3.6);
  const light = (star.radius ?? 0.2) ** 2 * ((star.tempK ?? 3000) / 5772) ** 4, mass = Math.max(0.08, Math.min(2, star.radius ?? 0.2));
  return Array.from({ length: many }, (_, i) => {
    // The first one lies about where a world would be mild, and the others farther in and farther out.
    const au = Math.sqrt(light) * [1.15, 0.45, 2.9][i] * (0.85 + 0.35 * roll('au', i)), earths = i === 0 ? 0.6 + 3 * roll('mass', i) : 0.5 + 11 * roll('mass', i) ** 2;
    return { name: star.name + ' ' + 'bcd'[i], earths: Math.round(earths * 10) / 10, radius: Math.round(earths ** 0.28 * 100) / 100, au, days: 365.25 * Math.sqrt(au ** 3 / mass), tempK: Math.round((255 * light ** 0.25) / Math.sqrt(au)), ours: true as const };
  });
}
export const fileOf = (game: Pick<Game, 'stars'>, star: string): StarFile | undefined => starBook(game).known[star];
/** The planet a file is about. */
export const planetOf = (game: Pick<Game, 'seed' | 'stars'>, id: string) => { const file = fileOf(game, id), star = nearStar(id); return file?.planet === undefined || !star ? undefined : planetsAt(game.seed, star)[file.planet]; };
/** What a world is called: as we or the committee named it, or as the list has it. */
export const worldNamed = (game: Pick<Game, 'seed' | 'stars'>, id: string) => fileOf(game, id)?.name ?? planetOf(game, id)?.name ?? nearStar(id)?.name ?? id;

export const airWords = {
  none: 'Bare rock. Its star blew the air away long ago.',
  thick: 'Air, ninety times ours, and hot enough under it to melt lead.',
  air: 'Air. There is nitrogen in it, and clouds that come and go.',
} as const;
export const waterWords = {
  dry: 'No water. Dust storms as wide as the planet.',
  ice: 'Water, and all of it ice. It steams where it cracks.',
  sea: 'Light glints off something flat, once a day. That is a sea.',
} as const;

// ── Building ───────────────────────────────────────────────────────────

export const jobKit = (job: StarJob): Kit => (job.kind === 'mirror' ? mirrorKit : job.kind === 'probe' ? probes[job.probe].kit : keel.kit);
export const jobPrice = (job: Pick<StarJob, 'kind'> & { at?: MirrorSite; probe?: ProbeKind }) => (job.kind === 'mirror' ? sites[job.at!].price : job.kind === 'probe' ? probes[job.probe!].price : keel.price);
export const jobRows = (game: Pick<Game, 'stars'>) => { const job = starBook(game).job; return job ? goodsIn(jobKit(job)).map((goods) => ({ goods, want: jobKit(job)[goods]!, given: job.given[goods] ?? 0 })) : []; };
export const jobLeft = (game: Pick<Game, 'stars'>, goods: GoodsId) => { const row = jobRows(game).find((r) => r.goods === goods); return row ? row.want - row.given : 0; };
/** What is aboard of what the job wants. */
export const jobAboard = (game: Game) => jobRows(game).reduce((n, { goods }) => n + Math.min(jobLeft(game, goods), ownPods(game, goods)), 0);

/** Why a job cannot be given to the yard, or nothing. */
function jobHold(game: Game, price: number): string | undefined {
  if (!game.company) return 'The company comes first.';
  if (starBook(game).job) return 'The yard at Highport has one thing of ours in hand already.';
  if (game.company.account < price) return 'The account is ' + cr(price - Math.max(0, game.company.account)) + ' short.';
}
export function mirrorHold(game: Game, at: MirrorSite): string | undefined {
  return starBook(game).mirrors.length >= MIRRORS_MOST ? 'Four mirrors are as many as one eye needs.' : jobHold(game, sites[at].price);
}
const begin = (game: Game, job: StarJob, price: number): Game => put(enter(game, 'yard', -price), { job });
export function beginMirror(game: Game, at: MirrorSite): Did {
  const hold = mirrorHold(game, at), first = !starBook(game).mirrors.length;
  if (hold) return no(hold);
  const next = begin(game, { kind: 'mirror', at, given: {} }, sites[at].price);
  return did(tell(next, (first ? 'We build the ' + GLASS + '. Its first mirror' : 'The next mirror of the ' + GLASS) + ' will hang ' + lower(sites[at].name) + '.', game.at, 'stars'), 'The yard at Highport has the order. It waits for what the mirror is made of.');
}
/** The stars we can send something to: those with a world that has air, where everything is said that we wanted to say. */
export const probeStars = (game: Pick<Game, 'stars'>) => Object.entries(starBook(game).known).filter(([, file]) => file.air === 'air' && file.told).map(([id]) => id);
export function probeHold(game: Game, probe: ProbeKind, star: string): string | undefined {
  if (starBook(game).probe) return 'One is on its way already.';
  if (!probeStars(game).includes(star)) return 'Nobody sends a probe where there is nothing to see. The ' + GLASS + ' has to find a world with air first.';
  return jobHold(game, probes[probe].price);
}
export function beginProbe(game: Game, probe: ProbeKind, star: string): Did {
  const hold = probeHold(game, probe, star);
  if (hold) return no(hold);
  return did(tell(begin(game, { kind: 'probe', probe, star, given: {} }, probes[probe].price), 'We build a probe for ' + worldNamed(game, star) + ': the ' + probes[probe].name + '.', game.at, 'stars'), 'The ' + probes[probe].name + ' it is. The yard waits for her parts.');
}
export function keelHold(game: Game, rank: number): string | undefined {
  const book = starBook(game);
  if (book.keel) return 'She lies on her blocks already.';
  if (!book.probe) return 'First something small goes, and then somebody.';
  if (rank < KEEL_RANK) return 'Only a Mogul would try, and only a Mogul could pay.';
  return jobHold(game, keel.price);
}
export function beginKeel(game: Game, rank: number, name: string): Did {
  const hold = keelHold(game, rank), title = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (hold) return no(hold);
  if (title.length < 2) return no('She needs a name.');
  return did(tell(begin(game, { kind: 'keel', name: title, given: {} }, keel.price), 'A slip at Highport is ours for as long as it takes. The ship on it will be the ' + title + '.', game.at, 'stars'), 'The slip is ours. Nobody at the yard asked how long for.');
}

/** Take pods for what is being built. The last one finishes it. */
export function starTakes(game: Game, goods: GoodsId, pods: number, t = game.at): { game: Game; taken: number; done: boolean } {
  const job = starBook(game).job, taken = Math.min(pods, jobLeft(game, goods));
  if (!job || taken < 1) return { game, taken: 0, done: false };
  const given: Stock = { ...job.given, [goods]: (job.given[goods] ?? 0) + taken };
  if (goodsIn(jobKit(job)).some((g) => (given[g] ?? 0) < jobKit(job)[g]!)) return { game: put(game, { job: { ...job, given } }), taken, done: false };
  return { game: finish(put(game, { job: undefined }), job, t), taken, done: true };
}
function finish(game: Game, job: StarJob, t: number): Game {
  const book = starBook(game);
  if (job.kind === 'mirror') {
    const site = sites[job.at], ready = t + site.days * DAY;
    return say(put(game, { mirrors: [...book.mirrors, { at: job.at, ready }] }), 'A mirror of the ' + GLASS + ' has left Highport. It is in its place in ' + daysOf(site.days) + '.', t);
  }
  if (job.kind === 'probe') return say(put(game, { probe: { kind: job.probe, star: job.star, since: t } }), 'The ' + probes[job.probe].name + ' is away. Every lamp on the Ring went dark for ten minutes to push it.', t);
  return say(put(game, { keel: { name: job.name, since: t } }), 'The keel of the ' + job.name + ' is laid. It is two kilometres long, and it is the short part.', t);
}
/** Hand over what is in the captain's hold, bought or made. It is our own glass. */
export function giveStars(game: Game): Did {
  if (!starBook(game).job) return no('The yard has nothing of ours in hand.');
  if (game.call?.town !== STAR_TOWN) return no('The yard is at Highport.');
  let next = game, pods = 0, done = false;
  for (const { goods } of jobRows(game)) {
    const row = starTakes(next, goods, ownPods(next, goods));
    if (!row.taken) continue;
    next = { ...row.game, hold: unstow(row.game.hold, goods, row.taken) };
    pods += row.taken;
    done ||= row.done;
  }
  return pods ? did(next, pods + (pods === 1 ? ' pod' : ' pods') + ' handed over.' + (done ? ' That was the last of it.' : '')) : no('We have nothing aboard that it is made of.');
}

// ── Looking ────────────────────────────────────────────────────────────

/** Why the glass cannot be turned to a star, or nothing. */
export function lookHold(game: Game, star: NearStar): string | undefined {
  const book = starBook(game), up = mirrorsUp(game), to = seesTo(up);
  if (up.length < MIRRORS_LEAST) return book.mirrors.length ? 'One mirror sees a dot. The second has to be in its place.' : 'We have nothing to look with.';
  if (book.look) return 'It looks at ' + nearStar(book.look.star)?.name + ' until ' + daysOf(Math.max(1, Math.ceil((book.look.until - game.at) / DAY))) + ' from now.';
  if (star.ly > to) return 'It sees ' + to + ' light-years far. Mirrors farther apart would see more.';
}
const look = (game: Game, star: NearStar, step: 0 | 1 | 2, planet?: number): { game: Game; days: number } => {
  const days = lookDays(star, step, mirrorsUp(game).length);
  return { game: put(game, { look: { star: star.id, ...(planet === undefined ? {} : { planet }), since: game.at, until: game.at + days * DAY } }), days };
};
/** Count the planets of a star. */
export function lookAt(game: Game, id: string): Did {
  const star = nearStar(id), hold = star ? lookHold(game, star) : 'There is no such star.';
  if (hold) return no(hold);
  if (fileOf(game, id)) return no('We know what goes round it.');
  const to = look(game, star!, 0);
  return did(to.game, 'The ' + GLASS + ' turns to ' + star!.name + '. We hear in ' + daysOf(to.days) + '.');
}
/** Look at one planet alone: for air, and where there is air for water. */
export function lookCloser(game: Game, id: string, planet?: number): Did {
  const star = nearStar(id), file = fileOf(game, id), hold = star ? lookHold(game, star) : 'There is no such star.';
  if (hold) return no(hold);
  const at = file?.planet ?? planet, world = at === undefined ? undefined : planetsAt(game.seed, star!)[at];
  if (!file || !world) return no('First we have to know what goes round it.');
  if (!ground(world)) return no('That one is all air, and has no ground.');
  if (file.water || (file.air && file.air !== 'air') || file.told) return no('There is no more to see from here.');
  const to = look(game, star!, file.air ? 2 : 1, at);
  return did(to.game, 'The ' + GLASS + ' looks for ' + (file.air ? 'water on ' : 'air on ') + world.name + '. We hear in ' + daysOf(to.days) + '.');
}
/** What a world is worth to everybody, when they hear of it from us. The next one is worth half as much: there is a committee for it by then. */
export const tellPays = (game: Pick<Game, 'stars'>, file: StarFile) =>
  Math.round((file.water === 'sea' ? 60_000 : file.water === 'ice' ? 25_000 : 15_000) / 2 ** Object.values(starBook(game).known).filter((f) => f.told === 'all').length / 100) * 100;
/** A world with air that waits for a word from the captain: to tell, or to keep. */
export const undecided = (game: Pick<Game, 'stars'>) => Object.entries(starBook(game).known).filter(([, f]) => f.air === 'air' && !f.told).map(([id]) => id);
const committee = ['Provisional Four', 'Any Other Business', 'Second Reading', 'Item Nine', 'Minutes of the Last Meeting'];
/** Tell everybody: the Accord pays, and its committee finds the name. */
export function tellAll(game: Game, id: string): Did {
  const file = fileOf(game, id);
  if (!file || file.air !== 'air' || file.told) return no('There is nothing to tell.');
  const name = committee[Math.floor(chance(game.seed, id, 'name') * committee.length)], pays = tellPays(game, file), paid = enter(game, 'sold', pays);
  return did(say(put(paid, { known: { ...starBook(game).known, [id]: { ...file, told: 'all', name } } }), 'Everybody knows of our world at ' + nearStar(id)?.name + '. A committee has named it ' + name + '.', game.at), cr(pays) + ' in the account. A committee has named it ' + name + '.');
}
/** Keep it to ourselves, and name it. */
export function keepWorld(game: Game, id: string, name: string): Did {
  const file = fileOf(game, id), title = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!file || file.air !== 'air' || file.told) return no('There is nothing to name.');
  if (title.length < 2) return no('It needs a name.');
  return did(say(put(game, { known: { ...starBook(game).known, [id]: { ...file, told: 'own', name: title } } }), 'There is a world at ' + nearStar(id)?.name + ' that only we know of. Its name is ' + title + '.', game.at), title + '. Nobody else knows, Captain.');
}

// ── Days ───────────────────────────────────────────────────────────────

const AU_DAY = 173.1446;
/** How far out the probe is, in AU. The push lasts minutes, which is nothing beside the way. */
export const probeFar = (probe: NonNullable<StarBook['probe']>, t: number) => 1 + Math.max(0, (t - probe.since) / DAY) * probes[probe.kind].c * AU_DAY;
/** Where it is, from the Sun and in AU. */
export function ownProbeAt(probe: NonNullable<StarBook['probe']>, t: number): Vec3 {
  const { at } = nearStar(probe.star)!, far = probeFar(probe, t) / Math.hypot(...at);
  return [at[0] * far, at[1] * far, at[2] * far];
}
/** Years until it is there. */
export const probeYears = (kind: ProbeKind, star: string) => Math.round((nearStar(star)?.ly ?? 0) / probes[kind].c);
/** Years it still has before it, for somebody who asks today. */
export const probeLeft = (probe: NonNullable<StarBook['probe']>, t: number) => Math.max(0, probeYears(probe.kind, probe.star) - (t - probe.since) / (365.25 * DAY));
const milestones: readonly [au: number, text: string][] = [
  [30.1, 'is past Neptune. Voyager 2 took twelve years for that.'],
  [122, 'has left the wind of the Sun behind.'],
  [1212, 'is a light-week out. A question and its answer take two.'],
  [5270, 'is a light-month out. It says that it is dark, and that it is well.'],
  [31_600, 'is half a light-year out, among the comets. It has not seen one.'],
  [63_241, 'is a light-year out.'],
];
const lower = (text: string) => text[0].toLowerCase() + text.slice(1);
const say = (game: Game, text: string, t: number) => note(tell(game, text, t, 'stars'), text);

/** One day of it, for the clock of the company. */
export function starDay(game: Game, t: number): Game {
  const book = game.stars;
  if (!book) return game;
  let next = game;
  const came = book.mirrors.filter((m) => m.ready > t - DAY && m.ready <= t).length;
  if (came) {
    const up = mirrorsUp(game, t), to = seesTo(up);
    next = say(next, up.length < MIRRORS_LEAST ? 'The first mirror of the ' + GLASS + ' is in its place. It sees a dot. With a second one it will see what is beside the dot.' : 'The ' + GLASS + ' has ' + up.length + ' mirrors in their places. It sees ' + to + ' light-years far.', t);
  }
  if (book.look && book.look.until <= t) next = seen(next, book.look, t);
  if (book.probe) {
    const now = probeFar(book.probe, t), was = probeFar(book.probe, t - DAY), { probe } = book;
    const voyager = probeAu(farProbes[0], dateOf(next, t) ?? USUAL_JD);
    for (const [au, text] of [...milestones, [voyager, 'is farther out than Voyager 1. Nothing that anybody made was ever farther.'] as const]) if (was < au && now >= au) next = say(next, 'The ' + probes[probe.kind].name + ' ' + text, t);
  }
  return next;
}
/** What a look found. */
function seen(game: Game, { star: id, planet }: NonNullable<StarBook['look']>, t: number): Game {
  const star = nearStar(id)!, book = starBook(game), old = book.known[id], list = planetsAt(game.seed, star), file = (change: StarFile, text: string) => say(put(game, { look: undefined, known: { ...book.known, [id]: { ...old, ...change } } }), text, t);
  if (planet === undefined) {
    const firm = list.filter(ground).length;
    return file({}, star.name + (list.length ? ' has ' + (list.length === 1 ? 'a planet' : list.length + ' planets') + (firm ? ', and ' + (firm === list.length ? (firm === 1 ? 'it has' : 'all have') : firm === 1 ? 'one has' : firm + ' have') + ' ground to stand on.' : ', with no ground to stand on.') : ' is alone. We looked twice.'));
  }
  const world = list[planet], roll = chance(game.seed, id, planet, old?.air ? 'water' : 'air');
  // Whoever has looked in vain is owed something. The sky does not know that, and we do.
  const luck = Object.values(book.known).filter((f) => f.air && f.water !== 'sea').length * 0.16;
  if (!old?.air) {
    const air = mild(world) ? (roll < 0.66 + luck ? 'air' : 'none') : world.tempK > 280 ? (roll < 0.3 ? 'thick' : 'none') : roll < 0.3 + luck ? 'air' : 'none';
    return file({ planet, air }, world.name + ': ' + lower(airWords[air]));
  }
  const water = world.tempK < 200 ? (roll < 0.7 ? 'ice' : 'dry') : roll < 0.5 + luck ? 'sea' : roll < 0.8 ? 'ice' : 'dry';
  return file({ planet, water }, world.name + ': ' + lower(waterWords[water]));
}
/** When the stars have something to show next. */
export function starStop(game: Pick<Game, 'stars'>, after: number): { until: number; label: string } | undefined {
  const book = game.stars;
  if (!book) return;
  const stops = [...book.mirrors.map((m) => ({ until: Math.ceil(m.ready / DAY) * DAY, label: 'A mirror is in its place' })), ...(book.look ? [{ until: Math.ceil(book.look.until / DAY) * DAY, label: 'The ' + GLASS + ' has seen enough' }] : [])];
  return stops.filter((s) => s.until > after).sort((a, b) => a.until - b.until)[0];
}
/** What waits for an answer. */
export function starCalls(game: Game, rank: number): { id: string; about: string; kind: 'star'; text: string }[] {
  if (!starsOpen(game, rank)) return [];
  const book = starBook(game), [wait] = undecided(game), call = (id: string, text: string) => [{ id, about: 'stars', kind: 'star' as const, text }];
  if (!game.stars) return call('free/stars', 'We are large enough to build something that sees the worlds of other stars.');
  if (wait && !book.look) return call('stars/' + wait, worldNamed(game, wait) + ' has air. Somebody has to say what we do about it.');
  if (!book.look && !book.job && mirrorsUp(game).length >= MIRRORS_LEAST && !book.probe) return call('free/stars', 'The ' + GLASS + ' looks at nothing. Pick a star for it.');
  return [];
}
