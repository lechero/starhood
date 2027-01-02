import type { Vec3 } from '../../lib/astro/kepler';
import { FIGHTER_RANGE, SORTIE_RANGE } from '../../lib/flight/ranges';
import { craftDrive, gravity } from '../aurora/flight-physics';
import { fighterGuns, postRing, press, pursue } from '../fighter-command';
import type { AirFlight, AirPicture, AirTrack } from './types';

// What an order will come to, before it is given. A flight is flown ahead of
// its time by the very rules the battle flies it by: `press` for the stick,
// the same drive, the same pull of the world and the same fuel that sends
// her home. A ship is taken to coast on, for that is all that can be known of
// her. A hostile fighter comes at us as soon as she is near enough, with a
// full tank, because nobody can read hers.

type Space = Pick<AirPicture, 'pull' | 'home'>;
/** Somebody the sums can fly. Metres and m/s are against the carrier. */
export interface Flyer {
  at: Vec3;
  velocity: Vec3;
  deltaV: number;
  /** Δv that the launch takes, already off `deltaV`. It belongs to the price. */
  spent?: number;
  /** Seconds before the pilot has the controls. */
  wait?: number;
  /** She has a deck to go home to, and turns for it while she still can. */
  berth?: boolean;
}
export interface Prey {
  at: Vec3;
  velocity: Vec3;
  /** She is a fighter and comes to meet ours. */
  fights?: boolean;
}
export interface Intercept {
  /** Seconds until the guns bear, and where both are at that moment. */
  seconds?: number;
  meet?: Vec3;
  foe?: Vec3;
  /** Seconds she then stays under the guns, as far as the sums go. */
  window: number;
  /** The nearest they come, in metres. */
  nearest: number;
  /** Δv spent until the guns bear, and what is then left over the way home. */
  cost: number;
  spare: number;
  /** Seconds until the fuel sends her home, if that comes first. */
  turns?: number;
  /** The course she flies and the way the contact goes, a point every few seconds. */
  path: Vec3[];
  foePath: Vec3[];
}

const guns = 1000 * FIGHTER_RANGE;
/** What a flight launched now has when its pilots take over: seconds, m/s over the bow and Δv. */
const catapult = { speed: 135, cost: 90 };
const origin: Vec3 = [0, 0, 0];
const fullTank = craftDrive.eagles.deltaV;
const thrust = craftDrive.eagles.g * gravity;
// How far ahead the sums look, and for how long they follow a fight.
const longest = 7200;
const bout = 240;
const points = 48;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

interface Body {
  position: Vec3;
  velocity: Vec3;
  deltaV: number;
  friendly: boolean;
}
/** One step of flight: what the pilot asks of the drive, and what the world pulls. */
function fly(body: Body, desired: Vec3, seconds: number, pull: Vec3, most = thrust) {
  const { position: p, velocity: v } = body;
  const want = minus(desired, v);
  const asked = size(want);
  const dv = Math.min(asked, body.deltaV, most * seconds);
  const push = asked > 1e-9 ? dv / asked / seconds : 0;
  for (let i = 0; i < 3; i++) {
    const a = want[i] * push + pull[i];
    p[i] += v[i] * seconds + 0.5 * a * seconds * seconds;
    v[i] += a * seconds;
  }
  body.deltaV -= dv;
}

/** Fly a flight at a contact, to the guns and through the fight after it. */
export function intercept(flyer: Flyer, prey: Prey, space: Space): Intercept {
  const us: Body = { position: [...flyer.at], velocity: [...flyer.velocity], deltaV: flyer.deltaV, friendly: true };
  const them: Body = { position: [...prey.at], velocity: [...prey.velocity], deltaV: fullTank, friendly: false };
  const path: Vec3[] = [[...us.position]];
  const foePath: Vec3[] = [[...them.position]];
  const result: Intercept = { window: 0, nearest: Infinity, cost: 0, spare: 0, path, foePath };
  const wait = flyer.wait ?? 0;
  const home = flyer.berth
    ? { position: origin, velocity: origin, cost: (off: number) => space.home([off, 0, 0], 0) }
    : undefined;
  const left = () => us.deltaV - (flyer.berth ? space.home(us.position, size(us.velocity)) : 1800);
  let noted = 0;
  const note = (time: number, every: number) => {
    if (time - noted < every) return;
    noted = time;
    path.push([...us.position]);
    foePath.push([...them.position]);
  };
  let time = 0;
  while (time < longest) {
    const range = size(minus(us.position, them.position));
    result.nearest = Math.min(result.nearest, range);
    const bears = range < guns && time >= wait;
    if (bears && result.seconds === undefined) {
      result.seconds = time;
      result.meet = [...us.position];
      result.foe = [...them.position];
      result.cost = (flyer.spent ?? 0) + flyer.deltaV - us.deltaV;
      result.spare = left();
      note(time, 0);
    }
    if (result.seconds !== undefined) {
      if (!bears || time - result.seconds > bout) break;
      result.window = time - result.seconds;
    }
    const spare = left();
    if (time >= wait && spare <= 0) {
      result.turns ??= time;
      // Ours turn for the deck. A picket coasts on, and may still pass near.
      if (flyer.berth) break;
    }
    const closing = size(minus(us.velocity, them.velocity));
    const gap = range - guns;
    if (
      gap > 0 &&
      spare <= 0 &&
      time > 0 &&
      -dot(minus(them.position, us.position), minus(them.velocity, us.velocity)) <= 0
    )
      break;
    // Short steps near the meeting and while the drives burn, long ones on a coast.
    const step = Math.max(
      0.5,
      Math.min(
        result.seconds === undefined ? 30 : 4,
        Math.max(gap, 20_000) / Math.max(400, closing) / 8,
        1 + time / 20,
      ),
    );
    const seconds = time < wait ? Math.min(step, wait - time) : step;
    const ours = time < wait ? us.velocity : press(us, them, home)[0];
    const theirs = prey.fights && range < 1000 * SORTIE_RANGE ? pursue(them, us)[0] : them.velocity;
    fly(us, ours, seconds, space.pull(us.position));
    fly(them, theirs, seconds, space.pull(them.position));
    time += seconds;
    note(time, Math.max(2, time / points));
  }
  if (result.seconds === undefined) {
    result.cost = (flyer.spent ?? 0) + flyer.deltaV - us.deltaV;
    result.spare = left();
  }
  return result;
}

/** A craft as she leaves the bow, `wait` seconds from now. */
function offTheBow({ carrier }: Pick<AirPicture, 'carrier'>, wait: number, deltaV: number): Flyer {
  const velocity = carrier.nose.map((x) => x * catapult.speed) as Vec3;
  // The clock of the sums starts now, so she starts that much farther back.
  const at = velocity.map((v) => -v * wait) as Vec3;
  return { at, velocity, deltaV: deltaV - catapult.cost, spent: catapult.cost, wait, berth: true };
}
/** The flight as the sums fly her: her lead, with the tank of the member that has the least. */
export function flyerOf(
  { lead, members, berth }: Pick<AirFlight, 'lead' | 'members' | 'berth'>,
  air: Pick<AirPicture, 'carrier'>,
): Flyer {
  const fuel = Math.min(...members.map((t) => t.deltaV ?? fullTank));
  return lead.wait ? offTheBow(air, lead.wait, fuel) : { at: lead.at, velocity: lead.velocity, deltaV: fuel, berth };
}
/** A flight that is still on the deck, if her squadron had to send her now. */
export const readyFlight = (air: Pick<AirPicture, 'carrier' | 'next'>, squadron: number) => {
  const { wait, deltaV } = air.next[squadron];
  return offTheBow(air, wait, deltaV);
};
export const preyOf = (t: Pick<AirTrack, 'at' | 'velocity' | 'kind'>): Prey => ({
  at: t.at,
  velocity: t.velocity,
  fights: t.kind === 'Fighter',
});

/** Seconds until a contact that coasts on is near enough for an order to attack, or nothing if it never is. */
export function inReach(prey: Prey, { pull }: Space, horizon = 4 * 3600) {
  const body: Body = { position: [...prey.at], velocity: [...prey.velocity], deltaV: 0, friendly: false };
  const reach = 1000 * SORTIE_RANGE;
  let time = 0;
  while (time < horizon) {
    const range = size(body.position);
    if (range <= reach) return time;
    const step = Math.max(1, Math.min(120, (range - reach) / Math.max(200, size(body.velocity)) / 6));
    fly(body, body.velocity, step, pull(body.position));
    time += step;
  }
}

/** How a flight gets to a place and for how long it can stay there. */
export interface Watch {
  seconds: number;
  cost: number;
  /** m/s over the way home when she gets there. */
  spare: number;
  /** Seconds she can hold the place before she has to go home. */
  hold: number;
}
const cruise = 380;
/** The way to a station and the time on it, by the rules a guard is flown by. */
export function watchAt({ at, velocity, deltaV, wait = 0, berth }: Flyer, post: Vec3, space: Space): Watch {
  const start = at.map((x, i) => x + velocity[i] * wait) as Vec3;
  const way = minus(post, start);
  const range = Math.max(1, size(way));
  const top = Math.min(cruise, Math.sqrt(1.5 * thrust * range));
  const turn = size(minus(way.map((x) => (x * top) / range) as Vec3, velocity));
  // Full thrust up to speed, a coast, and a brake that eases off at the end.
  // Those who hold a post circle about it, and have no way left to go.
  const there = !wait && range < postRing + 1500 && size(velocity) < 60;
  const seconds = there ? 0 : wait + range / top + turn / thrust / 2 + 9;
  const drift = (size(space.pull(start)) + size(space.pull(post))) / 2;
  const cost = there ? 0 : Math.min(deltaV, turn + top + drift * (range / top));
  const spare = deltaV - cost - (berth ? space.home(post, 0) : 1800);
  // The pull across the line to the world is half of that along it, and the
  // station goes through both as the carrier goes round.
  const [x, y, z] = post;
  const hold = (size(space.pull(post)) + size(space.pull([-y, x, z]))) / 2;
  return { seconds, cost, spare, hold: spare <= 0 ? 0 : Math.min(99 * 3600, spare / Math.max(1e-6, hold)) };
}

/** What a fight between fighters comes to when both sides keep firing: the
 * craft each has left, and the seconds until one side has none. Every craft
 * wears down one of theirs at a steady rate, so numbers count twice over. */
export function melee(ours: number, theirs: number) {
  const { cycle, odds, craft, hull } = fighterGuns;
  const rate = (odds * craft) / cycle / hull;
  const edge = ours * ours - theirs * theirs;
  const [strong, weak] = ours > theirs ? [ours, theirs] : [theirs, ours];
  const seconds = strong === weak ? 2 / rate : Math.log((strong + weak) / (strong - weak)) / (2 * rate);
  return { ours: Math.sqrt(Math.max(0, edge)), theirs: Math.sqrt(Math.max(0, -edge)), seconds };
}
/** Seconds so many fighters need to shoot a ship down that does not shoot back at them. */
export const downIn = (fighters: number, strength: number) =>
  (strength * fighterGuns.cycle) / (fighterGuns.odds * fighterGuns.ship * Math.max(1e-6, fighters));
/** Craft a list of tracks amounts to, when the hurt ones count for what is left of them. */
export const force = (tracks: readonly Pick<AirTrack, 'hull'>[]) =>
  tracks.reduce((sum, t) => sum + (t.hull ?? 100) / 100, 0);
