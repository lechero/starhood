// Eight moons whose ground can be leased, and what is true of each: how heavy
// one is there, how long the night lasts, how much of Jupiter's belts comes
// through, whether there is air. The rules of a claim on a moon follow from
// this table and from nothing else, so a captain who knows the moon knows what
// a base on it will be like.
//
// Gravity, escape speed, size, distance and day are as JPL and NASA's fact
// sheets have them. The dose is what a body without a wall gets in a day, as
// Galileo's measurements are usually quoted. What is ours and not theirs is in
// the second half of a row: how much a sun field or a habitat gives there.

export const moonIds = ['moon', 'phobos', 'deimos', 'callisto', 'ganymede', 'io', 'titan', 'enceladus'] as const;
export type MoonId = (typeof moonIds)[number];
/** The worlds whose port serves the moons round them. A ship lies there to work on any of them. */
export type MoonPort = 'moon' | 'mars' | 'callisto' | 'titan';
export type Giant = 'earth' | 'mars' | 'jupiter' | 'saturn';

export interface Moon {
  id: MoonId;
  name: string;
  /** With the word a sentence needs: “the Moon”, “Io”. */
  said: string;
  near: MoonPort;
  /** What hangs in its sky, how large that is and how far off, in km. */
  over: Giant;
  overKm: number;
  orbitKm: number;
  /** Its own middle radius, in km. */
  km: number;
  /** m/s² on the ground, and km/s to get away from it. */
  gravity: number;
  escape: number;
  /** Hours from one noon to the next. */
  day: number;
  /** Air on the ground, in bar. Left out: none worth the name. */
  air?: number;
  /** Millisieverts a day out in the open. */
  dose: number;
  /** Sunlight next to what falls on the Earth. */
  light: number;

  // ── What we make of it ─────────────────────────────────────────────
  /** What a sun field gives here next to one on a loose rock, which can hang out as much mirror as it likes. */
  sun: number;
  /** People one habitat holds, where a rock holds six. */
  people: number;
  /** A moon in the belts eats people and boards alike: work drones do what people may not. */
  belts?: true;
  /** Nothing weighs anything, so a drill pushes itself off the ground until a shaft holds it. */
  loose?: true;
  /** A mass driver is worth its rails here. Without one: why not. */
  driver: { power: number; rail: string } | { why: string };
  /** What a tug keeps of a load, and how many times her usual load she takes. */
  tug: { keeps: number; load: number };
  /** Times as long as on Ceres for a craft of ours to go down, dig and come back. */
  trip: number;
  /** Why one would dig here, and what it costs. */
  good: string;
  bad: string;
  /** Two colours for its ground, in the light. */
  ink: [string, string];
}

export const moons: Record<MoonId, Moon> = {
  moon: {
    id: 'moon', name: 'The Moon', said: 'the Moon', near: 'moon', over: 'earth', overKm: 6_371, orbitKm: 384_400,
    km: 1_737.4, gravity: 1.625, escape: 2.376, day: 708.73, dose: 1.4, light: 1,
    sun: 1, people: 6, driver: { power: 6, rail: 'three kilometres of rail' }, tug: { keeps: 0.4, load: 1 }, trip: 1.5,
    good: 'Two buyers within a day’s flight.', bad: 'The night lasts two weeks, and everything that runs on sunlight stops for it.', ink: ['#a9a69e', '#5d5b57'],
  },
  phobos: {
    id: 'phobos', name: 'Phobos', said: 'Phobos', near: 'mars', over: 'mars', overKm: 3_389.5, orbitKm: 9_376,
    km: 11.1, gravity: 0.0057, escape: 0.0114, day: 7.65, dose: 0.7, light: 0.43,
    sun: 2 / 3, people: 6, loose: true, driver: { why: 'A good push is enough to leave Phobos. Nobody needs a rail for it.' }, tug: { keeps: 1 / 6, load: 1 }, trip: 1,
    good: 'Nothing weighs anything, so lifting ore is free.', bad: 'A drill without a shaft pushes itself off the ground, and digs at half its pace.', ink: ['#7b6a5d', '#3a322c'],
  },
  deimos: {
    id: 'deimos', name: 'Deimos', said: 'Deimos', near: 'mars', over: 'mars', overKm: 3_389.5, orbitKm: 23_463,
    km: 6.2, gravity: 0.003, escape: 0.0056, day: 30.3, dose: 0.7, light: 0.43,
    sun: 2 / 3, people: 6, loose: true, driver: { why: 'Anybody can throw a stone off Deimos. Nobody needs a rail for it.' }, tug: { keeps: 1 / 6, load: 1 }, trip: 1,
    good: 'Nothing weighs anything, so lifting ore is free.', bad: 'A drill without a shaft pushes itself off the ground, and digs at half its pace.', ink: ['#9a8570', '#4d4238'],
  },
  callisto: {
    id: 'callisto', name: 'Callisto', said: 'Callisto', near: 'callisto', over: 'jupiter', overKm: 69_911, orbitKm: 1_882_700,
    km: 2_410.3, gravity: 1.236, escape: 2.441, day: 400.5, dose: 0.1, light: 0.037,
    sun: 1 / 3, people: 8, driver: { power: 6, rail: 'three kilometres of rail' }, tug: { keeps: 0.4, load: 1 }, trip: 1.5,
    good: 'It lies outside the belts. Eight people live where six do elsewhere, and a town earns twice as much at its dock.', bad: 'There is little here but ice, and a third of the light.', ink: ['#8d8375', '#3f3a35'],
  },
  ganymede: {
    id: 'ganymede', name: 'Ganymede', said: 'Ganymede', near: 'callisto', over: 'jupiter', overKm: 69_911, orbitKm: 1_070_400,
    km: 2_634.1, gravity: 1.428, escape: 2.741, day: 171.7, dose: 80, light: 0.037,
    sun: 1 / 3, people: 4, belts: true, driver: { power: 8, rail: 'four kilometres of rail' }, tug: { keeps: 0.4, load: 1 }, trip: 1.6,
    good: 'The best ground round Jupiter that people can still stand on.', bad: 'The belts reach it. Four people live where six do elsewhere, and work drones have to do the rest.', ink: ['#a79c8c', '#564b40'],
  },
  io: {
    id: 'io', name: 'Io', said: 'Io', near: 'callisto', over: 'jupiter', overKm: 69_911, orbitKm: 421_700,
    km: 1_821.6, gravity: 1.796, escape: 2.558, day: 42.46, dose: 36_000, light: 0.037,
    sun: 1 / 3, people: 2, belts: true, driver: { power: 7, rail: 'four kilometres of rail' }, tug: { keeps: 0.4, load: 1 }, trip: 1.7,
    good: 'The ground gives power for nothing, and sulfur lies on it like snow.', bad: 'A day in the open kills. Two people at most, in turns, and machines for the rest.', ink: ['#d6bd55', '#7a5a22'],
  },
  titan: {
    id: 'titan', name: 'Titan', said: 'Titan', near: 'titan', over: 'saturn', overKm: 58_232, orbitKm: 1_221_870,
    km: 2_574.7, gravity: 1.352, escape: 2.639, day: 382.7, air: 1.45, dose: 0.01, light: 0.011,
    sun: 0, people: 6, driver: { why: 'The air of Titan would burn a pod up before it was off the rail.' }, tug: { keeps: 1 / 6, load: 2 }, trip: 1,
    good: 'Air thick enough to fly in: a tug takes twice the load, and keeps a sixth.', bad: 'No sun field works under the haze, and no mass driver works in the air. Everything hangs on a reactor.', ink: ['#a8702c', '#4a3116'],
  },
  enceladus: {
    id: 'enceladus', name: 'Enceladus', said: 'Enceladus', near: 'titan', over: 'saturn', overKm: 58_232, orbitKm: 237_948,
    km: 252.1, gravity: 0.113, escape: 0.239, day: 32.89, dose: 0.02, light: 0.011,
    sun: 0, people: 6, driver: { why: 'Enceladus lets go of a pod by itself. The geysers throw more ice away in a day than we could.' }, tug: { keeps: 1 / 5, load: 1 }, trip: 1.1,
    good: 'Twice as much heavy ice in its water as in any sea of the Earth, and the cracks are warm.', bad: 'No light at all, and little room in what the cracks leave standing.', ink: ['#eef4f8', '#9db6c8'],
  },
};
export const isMoonId = (id: string): id is MoonId => (moonIds as readonly string[]).includes(id);

// ── What follows from the figures ──────────────────────────────────────

/** Kilometres a second from the ground to an orbit, with what is lost on the way. */
export const climb = (moon: Pick<Moon, 'escape'>) => moon.escape / Math.SQRT2 + 0.12 * moon.escape;
/** What hydrogen and oxygen leave a bell with, in km/s. */
const EXHAUST = 4.4;
/** What a lighter weighs itself, next to what she carries. */
const LIGHTER = 0.6;
/**
 * Tonnes of fuel to bring a tonne of ore up: a lighter that goes down empty,
 * lands on her engine, loads, and climbs. Titan carries her down on the air
 * and up under a gas bag, so only the last of the way is hers.
 */
export function lifting(moon: Pick<Moon, 'escape' | 'air'>) {
  const ratio = Math.exp(((moon.air ? 0.3 : 1) * climb(moon)) / EXHAUST), up = (1 + LIGHTER) * (ratio - 1);
  return up + (moon.air ? 0 : LIGHTER * ratio * (ratio - 1));
}
/** How wide the planet stands in the sky, in degrees. */
export const overhead = (moon: Pick<Moon, 'overKm' | 'orbitKm'>) => (2 * Math.asin(moon.overKm / moon.orbitKm) * 180) / Math.PI;
/** How far off the ground drops out of sight, in metres, for eyes so high above it. */
export const horizon = (moon: Pick<Moon, 'km'>, metres: number) => Math.sqrt(2 * moon.km * 1_000 * metres + metres * metres);

const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
const rad = Math.PI / 180;
/** The longitude on the Moon where it is noon on a Julian date, from the Moon's mean distance to the Sun in our sky (Meeus). */
export const noonAt = (jd: number) => turn(180 - (297.8502 + 12.19074912 * (jd - 2_451_545)));
/** How high the Sun stands over a place on the Moon, in degrees. Its axis leans so little that its seasons are left out. */
export const sunHeight = (lat: number, lon: number, jd: number) => Math.asin(Math.max(-1, Math.min(1, Math.cos(lat * rad) * Math.cos((lon - noonAt(jd)) * rad)))) / rad;
/** Days until the Sun rises or sets over a place on the Moon, whichever is next. */
export function sunTurns(lat: number, lon: number, jd: number) {
  const up = sunHeight(lat, lon, jd) > 0;
  let day = 0;
  while (day < 30 && sunHeight(lat, lon, jd + day) > 0 === up) day += 0.25;
  return { up, days: day };
}
