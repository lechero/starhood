import type { Vec3 } from '../lib/astro/kepler';
import { standOff, type Course } from './battle-course';
import { chance } from './raid-start';
import type { Unit, VesselBattle } from './vessel-battle';

// How a ship fights when nobody tells her what to do. She has the same
// planner, the same weapons and the same sensors as the player, and she acts
// only on what her own side holds a track of. What differs is the habit.
export type Habit = 'pirate' | 'jung' | 'line' | 'exercise' | 'fleet';
interface Ways {
  /** Missiles fired together, the seconds between salvos, and the longest flight worth it. */
  salvo: number;
  gap: number;
  flight: number;
  /** Fraction of the battery’s reach worth a shot, and metres at which to dodge. */
  slugs: number;
  dodge: number;
  /** Share of her hull at which she leaves. */
  run: number;
  /** Closes and stays, or goes straight past. */
  stay: boolean;
  /** Burns behind a world when she can, and keeps silent until she fires. */
  sly: boolean;
  /** Spends her way home on a target that is nearly done. */
  press: boolean;
}
export const habits: Record<Habit, Ways> = {
  // Out for easy money. She hides, empties her cells at once and leaves early.
  pirate: { salvo: 8, gap: 420, flight: 900, slugs: 0.65, dodge: 14e6, run: 0.65, stay: false, sly: true, press: false },
  // Trained crews who press an attack.
  jung: { salvo: 8, gap: 200, flight: 1500, slugs: 0.85, dodge: 9e6, run: 0.25, stay: true, sly: false, press: true },
  // Ships of the line. They hide from nobody and open fire as far out as ours.
  line: { salvo: 8, gap: 150, flight: 1500, slugs: 1, dodge: 14e6, run: 0.2, stay: true, sly: false, press: true },
  // The exercise squadron follows its plan: two waves on the clock.
  exercise: { salvo: 4, gap: 300, flight: 1200, slugs: 0.6, dodge: 8e6, run: 0.4, stay: false, sly: false, press: false },
  // Ships of the fleet that are free to act stay with the flag and answer fire.
  fleet: { salvo: 8, gap: 150, flight: 1200, slugs: 1, dodge: 14e6, run: 0.3, stay: false, sly: false, press: false },
};
export interface Mind {
  habit: Habit;
  stance: 'Inbound' | 'Attack' | 'Break off';
  think: number;
  /** When she may fire again. */
  next: number;
  /** When she last made a plan, and whether she waits for cover to burn. */
  planned: number;
  waits?: number;
  /** Since when she has had nobody, and how often she has gone to look. */
  blind?: number;
  looks?: number;
}
export const mindOf = (habit: Habit, time: number): Mind => ({
  habit,
  stance: 'Inbound',
  think: time,
  next: time,
  // JSON has no infinity.
  planned: -1e9,
});
export const thinkEvery = 20;
// How long a crew in orbit waits for somebody to come round, and how often it
// goes to look before it gives the raid up.
const lookAfter = 3000;
const mostLooks = 4;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

const exitReserve = 800;
/** m/s it takes to leave the world she is at, with a margin. */
export function exitCost(game: VesselBattle, unit: Unit) {
  const { host } = game.space.about(unit.position, game.origin);
  if (!host) return 500;
  const world = game.space.world(host, game.space.elapsed);
  const state = game.space.state(unit, game.origin);
  const r = size(minus(state.position, world.position));
  const v = size(minus(state.velocity, world.velocity));
  return 1000 * Math.max(0, Math.sqrt((2 * world.mu) / r) - v) + exitReserve;
}

/** One look round for a ship that is free to act. One that has been told whom
 * to attack only dodges by herself. */
export function command(game: VesselBattle, unit: Unit, led = false) {
  const mind = unit.mind;
  if (!mind || !unit.hp || game.time < mind.think) return;
  mind.think = game.time + thinkEvery;
  const ways = habits[mind.habit];
  const picture = game.picture(unit);
  // A noisy picket is worth one missile, never a full anti-ship salvo.
  if (!led && !unit.friendly && game.time >= mind.next) {
    const picket = picture.find(({ unit: u, lost }) => u.recon && !lost && !game.blocked(unit, u, 'Missiles'));
    if (picket) {
      game.salvo(unit, picket.unit, 'Missiles', 1);
      mind.next = game.time + ways.gap;
    }
  }
  const known = picture
    .filter((c) => c.unit.kind === 'Ship')
    .map((c) => ({ ...c, range: size(minus(c.position, unit.position)) }))
    .sort((a, b) => a.range - b.range);
  const near = known[0];
  const exit = exitCost(game, unit);
  const spare = unit.deltaV - exit;
  unit.jink = !!near && !near.lost && near.range < ways.dodge && spare > 500 && !unit.course?.burns.some((b) => b.to > game.tick);
  if (led) return;
  if (unit.length > 8000) {
    // A towed platform fights where she lies.
    unit.jink = false;
    if (near) shoot(game, unit, mind, ways, known);
    return;
  }
  const hurt = unit.hp / unit.maxHp <= ways.run;
  const ammo = unit.rack?.ammo;
  const dry = !ammo || (!ammo.Missiles && !ammo.Drones && !(ammo.Torpedoes && game.reach(unit, 'Torpedoes')) &&
    !(ammo.Slugs >= 4 && game.reach(unit, 'Slugs')));
  if (mind.habit !== 'fleet' && mind.stance !== 'Break off' && (hurt || dry || (spare <= 0 && !ways.press))) {
    leave(game, unit, mind, known, exit);
    return;
  }
  if (mind.stance === 'Break off') {
    // Out of the fight, and still in sight or not yet free of the world: burn
    // again if she can afford it.
    const seen = !!near && !near.lost && near.range < 30e6;
    const held = exit > exitReserve + 100 && !unit.course?.burns.some((b) => b.to > game.tick);
    if ((seen || held) && spare > 1500 && game.time > mind.planned + 1800) leave(game, unit, mind, known, exit);
    return;
  }
  if (!near) {
    if (mind.habit === 'fleet') return;
    if (ways.sly) unit.posture = 'silent';
    look(game, unit, mind, exit);
    return;
  }
  mind.blind = undefined;
  mind.stance = 'Attack';
  shoot(game, unit, mind, ways, known);
  if (mind.habit === 'fleet') return;
  // Radar gives a railgun its solution, and gives the ship away.
  const loose = !game.tracks.solves(near.unit, 'rail');
  unit.posture = near.range < 30e6 && loose && (!ways.sly || unit.rack!.fired) ? 'radar' : unit.rack!.fired || !ways.sly ? 'link' : 'silent';
  // Gone by, and too far to shoot again: she is on her way home.
  const away = minus(near.position, unit.position);
  const drift = minus(near.velocity, unit.velocity);
  const opening = away[0] * drift[0] + away[1] * drift[1] + away[2] * drift[2] > 0;
  if (!ways.stay && unit.rack!.fired && opening && near.range > 45e6) {
    mind.stance = 'Break off';
    mind.planned = game.time;
    game.note('leave', unit, unit.name + ' is on her way out');
    return;
  }
  steer(game, unit, mind, ways, near, exit);
}

type Known = ReturnType<VesselBattle['picture']>[number] & { range: number };

function leave(game: VesselBattle, unit: Unit, mind: Mind, known: Known[], exit: number) {
  if (mind.stance !== 'Break off') game.note('leave', unit, unit.name + ' is breaking off');
  mind.stance = 'Break off';
  mind.planned = game.time;
  // She burns for speed and not only to get free of the world, even from ships
  // she has not found. At bare escape speed it would take her half a day.
  const budget = Math.min(unit.deltaV - 400, Math.max(exit + 4000, 0.6 * unit.deltaV));
  const course = game.nav.flee(unit, known, game.thrustOf(unit), budget);
  if (typeof course !== 'string') unit.course = course;
}

/** In orbit with nobody found she does not wait for ever. She looks again from
 * a quarter of the way round the world, and in the end she goes home. A ship
 * on her way past keeps to her pass. */
function look(game: VesselBattle, unit: Unit, mind: Mind, exit: number) {
  const bound = exit > exitReserve + 1;
  if (!bound || unit.course?.burns.some((b) => b.to > game.tick)) {
    mind.blind = undefined;
    return;
  }
  mind.blind ??= game.time;
  if (game.time < mind.blind + lookAfter) return;
  mind.blind = game.time;
  const budget = Math.min(unit.deltaV - exit, 0.2 * unit.deltaV);
  if (budget < 300 || (mind.looks ?? 0) >= mostLooks) {
    leave(game, unit, mind, [], exit);
    return;
  }
  mind.looks = (mind.looks ?? 0) + 1;
  for (const turn of [90, 60, 40]) {
    const course = game.nav.round(unit, (turn * Math.PI) / 180, game.thrustOf(unit), budget, 12_000);
    if (typeof course === 'string') continue;
    unit.course = course;
    return;
  }
}

function shoot(game: VesselBattle, unit: Unit, mind: Mind, ways: Ways, known: Known[]) {
  if (game.time < mind.next) return;
  const wait = openFire(game, unit, ways, known.filter((c) => !c.lost));
  if (wait) mind.next = game.time + wait * (0.85 + 0.3 * chance(unit.id, Math.round(game.time)));
}
/** Fire on the first contact worth it. Gives the seconds to the next time. */
export function openFire(game: VesselBattle, unit: Unit, ways: Ways, targets: { unit: Unit; range: number }[]) {
  for (const { unit: target, range } of targets) {
    if (range < ways.slugs * game.reach(unit, 'Slugs') && !game.blocked(unit, target, 'Slugs') && game.quote(unit, target, 'Slugs').chance > 0.08) {
      game.salvo(unit, target, 'Slugs', 3 * (unit.rack?.guns ?? 1));
      return 45;
    }
    for (const shell of ['Missiles', 'Torpedoes', 'Drones'] as const) {
      if (game.blocked(unit, target, shell)) continue;
      // One round at a time never gets through, so a salvo is judged whole.
      const left = (unit.rack ?? game).ammo[shell];
      const most = unit.rack?.salvo ?? ways.salvo;
      const count = Math.min(left, shell === 'Missiles' ? most : Math.ceil(most / 2));
      const { seconds, chance: odds } = game.quote(unit, target, shell, count);
      if (seconds > ways.flight || (unit.friendly && odds * count < 0.5)) continue;
      game.salvo(unit, target, shell, count);
      return ways.gap;
    }
  }
}

function steer(game: VesselBattle, unit: Unit, mind: Mind, ways: Ways, near: Known, exit: number) {
  if (unit.course && unit.course.burns.some((b) => b.to > game.tick)) return;
  if (game.time < mind.planned + 900) return;
  const nearly = ways.press && near.unit.hp / near.unit.maxHp < 0.35;
  const budget = Math.min(unit.deltaV - (nearly ? 300 : exit), 0.45 * unit.deltaV);
  if (budget < 300) return;
  // She is where she wants to be: beside her target, or about to pass her.
  const drift = minus(near.velocity, unit.velocity);
  const offset = minus(near.position, unit.position);
  const left = -(offset[0] * drift[0] + offset[1] * drift[1] + offset[2] * drift[2]) / Math.max(1, size(drift) ** 2);
  const pass = left > 0 ? size(offset.map((x, k) => x + drift[k] * left) as Vec3) : Infinity;
  if (!ways.stay && pass < 9e6) return;
  if (ways.stay && near.range < 2 * standOff && size(drift) < 1500) return;
  // A sly crew waits for a world to come between before the drive is lit.
  if (ways.sly && !game.space.occluded(unit.position, near.position, game.origin)) {
    mind.waits ??= game.time;
    if (game.time < mind.waits + 2400) return;
  }
  mind.waits = undefined;
  mind.planned = game.time;
  const reach = ways.stay ? standOff : 0.7 * standOff;
  const away = game.nav.beside(near, unit.position, reach);
  const course: Course | string = game.nav.meet(unit, near, away, game.thrustOf(unit), ways.stay ? 'Attack' : 'Pass', {
    match: ways.stay,
    budget,
    target: near.unit.id,
    // A long search would hold up the clock, and she looks again later.
    patience: 12_000,
  });
  if (typeof course !== 'string') unit.course = course;
}
