import type { BayKind } from './bays';
import type { Bay, BayId } from './company-types';
import { moonOf, moonSite, PEAK_LIT, type MoonSite } from './moon-sites';
import { lifting, moons, sunHeight, sunTurns, type Moon } from './moons';
import { hasRoom } from './rooms';
import { dateOf, towns, townOn, USUAL_JD } from './towns';
import type { Deed, Game } from './types';

// What a moon does to a base on it. The rules of a claim, a rig, a room and a
// bay are those of the belt (`claims.ts`, `outposts.ts`, `bases.ts`,
// `bays.ts`). Each of them asks here whether the ground is a moon, and what
// is different about that one. On any other ground the answer is “nothing”.

const numbers = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const near0 = (n: number) => Math.round(n * 1_000) / 1_000;

// ── The Sun ────────────────────────────────────────────────────────────

/** The date the sky of a moon is drawn and reckoned for. */
export const skyDate = (game: Pick<Game, 'epoch' | 'at'>, at = game.at) => dateOf(game as Game, at) ?? USUAL_JD + at / 86_400;
/** Our Moon is the one whose night is long enough to plan for. Elsewhere a day is over before a battery is, and the table has it. */
const turnsSlowly = (s: MoonSite) => s.moon === 'moon' && !s.sun;
/** The share of its light a sun field has on a date, or over a month when no date is given. */
export const sunOn = (s: MoonSite, jd?: number) =>
  s.sun === 'peak' ? PEAK_LIT : s.sun === 'dark' ? 0 : !turnsSlowly(s) ? 1 : jd === undefined ? 0.5 : sunHeight(s.at[0], s.at[1], jd) > 0 ? 1 : 0;
/** Whether it is night at a claim that has long ones, and for how many days still. */
export function nightAt(id: string, jd: number) {
  const s = moonSite(id);
  if (!s || !turnsSlowly(s)) return;
  const { up, days } = sunTurns(s.at[0], s.at[1], jd);
  return { night: !up, days };
}

/** What to say when the light fails for no other reason than the night: once, the first time, and then no more. Nothing when it is not that. */
export function duskWords(deed: Deed, name: string, jd: number, at: number): string | undefined {
  const sky = nightAt(deed.site, jd), fields = deed.gallery?.bays.filter((b) => b.id === 'sun' && b.ready !== undefined && b.ready <= at) ?? [];
  if (!sky?.night || !fields.length || deed.gallery?.short?.some((want) => want !== 'power')) return;
  return at - Math.min(...fields.map((b) => b.ready!)) > 29.6 * 86_400 ? '' : 'The Sun went down over ' + name + '. Its mirrors are of no use for the next ' + Math.round(sky.days) + ' days.';
}

// ── Bays ───────────────────────────────────────────────────────────────

/** Why a bay makes no sense on this ground, or nothing. Off the moons nobody throws ore: there is nothing to throw it at. */
export function bayFits(id: string, bay: BayId): string | undefined {
  const s = moonSite(id), moon = s && moons[s.moon];
  if (bay === 'massdriver') return !moon ? 'A mass driver throws from the ground of a moon to the port over it.' : 'why' in moon.driver ? moon.driver.why : undefined;
  if (bay !== 'sun' || !moon) return;
  if (s.sun === 'dark') return 'The Sun never gets down here. It takes a reactor.';
  if (!moon.sun) return moon.air ? 'Under this haze it never gets brighter than dusk. It takes a reactor.' : 'The Sun is a star among the others out here. It takes a reactor.';
}
function sunWords(s: MoonSite, moon: Moon) {
  if (s.sun === 'peak') return 'Mirrors on the rim. The Sun goes round the horizon and hardly ever sets: two and a half units, all month long.';
  if (s.moon === 'moon') return 'Mirrors on the surface. Three units of power for two weeks, and nothing for the two weeks after that.';
  return moon.near === 'mars' ? 'Mirrors on the surface. Further out there is less Sun to catch: two units of power.' : 'Jupiter gets a twenty-seventh of the light the Earth has. One unit of power out of all those mirrors.';
}
function peopleWords(people: number) {
  const eat = people === 8 ? 'a pod of food in five days' : people === 4 ? 'a pod of food in ten days' : 'a pod of food in three weeks';
  return numbers[people] + ' people move in. ' + (people > 6 ? 'There is nothing here to hide from, so the walls are thin and the rooms are large.' : people > 2 ? 'The rest of the room is wall, against the belts.' : 'The rest of the room is wall, and they work in turns.') + ' They eat ' + eat + '.';
}
/** How many people a habitat holds on this ground. */
export const berths = (id: string) => { const s = moonSite(id); return !s || s.calm ? 6 : moons[s.moon].people; };
export const berthWord = (id: string) => numbers[berths(id)];
/**
 * What a bay is on this ground: less from a sun field, more or fewer people in
 * a habitat, a longer rail where it takes more speed. Without a date a sun
 * field is counted at what it gives over a month.
 */
export function onMoon(id: string, k: BayKind, jd?: number): BayKind {
  const s = moonSite(id);
  if (!s) return k;
  const moon = moons[s.moon];
  if (k.id === 'sun') return { ...k, power: near0(k.power * moon.sun * sunOn(s, jd)), does: sunWords(s, moon) };
  if (k.id === 'habitat' && berths(id) !== 6) {
    const by = berths(id) / 6;
    return { ...k, people: k.people * by, uses: { food: (k.uses?.food ?? 0) * by, filters: (k.uses?.filters ?? 0) * by }, does: peopleWords(berths(id)) };
  }
  if (k.id === 'massdriver' && 'power' in moon.driver) return { ...k, power: Math.round((k.power * moon.driver.power) / 6) };
  return k;
}
/** Units of power that come out of warm ground, once a shaft is down to it. */
export const warmth = (deed: Deed) => (hasRoom(deed, 'shaft') ? (moonSite(deed.site)?.heat ?? 0) : 0);

/** A moon has room without end, and one shaft has not. */
export const fullHere = (id: string) => (moonSite(id) ? 'One shaft serves no more than this.' : undefined);

// ── Machines for hands ─────────────────────────────────────────────────

/** Hands one pod of work drones stands for, and the days it lasts in the belts. */
export const MACHINE_HANDS = 2, MACHINE_DAYS = 60;
const inBelts = (id: string) => { const s = moonSite(id); return !!s && !s.calm && !!moons[s.moon].belts; };
/** Pods of work drones a base in the belts can put to work, for the hands it lacks. Elsewhere people do it. */
export const machinesFor = (id: string, lack: number) => (inBelts(id) ? Math.ceil(Math.max(0, lack) / MACHINE_HANDS) : 0);
export function machinesAt(deed: Deed, lack: number) {
  const pods = Math.min(Math.floor((deed.gallery?.store.drones ?? 0) + 1e-6), machinesFor(deed.site, lack));
  return { pods, hands: pods * MACHINE_HANDS };
}

// ── Digging and lifting ────────────────────────────────────────────────

/** A drill that weighs nothing pushes itself off the ground. Half its pace, until a shaft holds it. */
export const footing = (deed: Deed) => (moonOf(deed.site)?.loose && !hasRoom(deed, 'shaft') ? 0.5 : 1);
/** What her tug keeps of a load from this ground, and how many loads she takes at once, or nothing off the moons. */
export const tugOn = (id: string) => moonOf(id)?.tug;
/** What a dock earns here next to anywhere else: round Jupiter every ship that can wants to lie at Callisto. */
export const berthWorth = (id: string) => (moonSite(id)?.moon === 'callisto' ? 2 : 1);

/** Tonnes in a pod. */
const POD = 0.05;
/** What the fuel costs that brings one pod up to the port, at the price of fuel there. Nothing where nothing weighs anything. */
export function liftPrice(id: string) {
  const moon = moonOf(id), town = moon && townOn(moon.near);
  return moon && town && !moon.loose ? lifting(moon) * POD * (towns[town.id].fuelPerTonne ?? 90) : 0;
}
export const liftCost = (id: string, pods: number) => Math.round(liftPrice(id) * pods);

/** A bay that is there and not turned off. Kept apart from `bays.ts`, so that the two do not go round in a circle. */
export const openBay = (deed: Deed | undefined, id: BayId, at: number): Bay | undefined => deed?.gallery?.bays.find((b) => b.id === id && b.ready !== undefined && b.ready <= at && !b.rest);
/** A mass driver that throws for our own ships, and sells nothing. They take their load in orbit, and the fuel to lift it is saved. */
export const throwsFor = (deed: Deed | undefined, at: number) => { const bay = openBay(deed, 'massdriver', at); return !!bay && bay.aim === 'ships' && (bay.ran ?? 0) > 0; };

// ── In words ───────────────────────────────────────────────────────────

const figure = (n: number) => (n < 0.01 ? 'next to nothing' : (Math.round(n * 100) / 100).toFixed(2) + ' g');
/** What is to be known of a piece of ground before one buys it: four facts, and what each of them costs or saves. */
export function groundFacts(id: string): { key: 'weight' | 'night' | 'dose' | 'way'; name: string; value: string; note: string }[] {
  const s = moonSite(id), moon = s && moons[s.moon];
  if (!s || !moon) return [];
  const lift = liftPrice(id), days = moon.day / 48;
  const dose = s.calm ? { value: 'Kept off', note: 'Six people to a habitat, as anywhere' } : moon.dose > 1_000 ? { value: 'Deadly in an hour', note: 'Two people to a habitat, and drones for the rest' }
    : moon.belts ? { value: 'Sick in two weeks', note: 'Four people to a habitat, and drones for the rest' } : moon.people > 6 ? { value: 'Outside the belts', note: 'Eight people to a habitat, and ships pay double for a berth' } : { value: 'As everywhere in space', note: 'Six people to a habitat' };
  const night = s.sun === 'peak' ? { value: 'Hardly any', note: 'A sun field gives 2.5 units all month' } : s.sun === 'dark' ? { value: 'For ever', note: 'No sun field works. It takes a reactor' }
    : s.moon === 'moon' ? { value: 'Two weeks long', note: 'A sun field gives 3 units, and then none' } : !moon.sun ? { value: moon.air ? 'Dusk at noon' : 'As good as always', note: s.heat ? 'The ground gives ' + s.heat + ' units. The rest is a reactor' : 'No sun field works. It takes a reactor' }
      : { value: days < 1 ? Math.round(moon.day / 2) + ' hours long' : Math.round(days) + (Math.round(days) === 1 ? ' day long' : ' days long'), note: (s.heat ? 'The ground gives ' + s.heat + ' units. ' : '') + 'A sun field gives ' + 3 * moon.sun + (3 * moon.sun === 1 ? ' unit' : ' units') };
  return [
    { key: 'weight', name: 'Weight', value: figure(moon.gravity / 9.81), note: moon.loose ? 'The drill digs at half its pace until there is a shaft' : 'power' in moon.driver ? 'A mass driver can throw from here' : 'No mass driver' },
    { key: 'night', name: 'Night', ...night },
    { key: 'dose', name: 'Radiation', ...dose },
    { key: 'way', name: 'The way up', value: lift < 0.05 ? 'Free' : 'About ' + (Math.round(lift * 10) / 10) + ' cr a pod', note: 'A tug keeps ' + (moon.tug.keeps < 0.19 ? 'a sixth' : moon.tug.keeps < 0.3 ? 'a fifth' : 'two fifths') + (moon.tug.load > 1 ? ' and takes twice the load' : '') },
  ];
}
