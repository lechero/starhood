import { castOf, exerciseById, type Exercise } from './battle-scenarios';
import { practice } from './battle-trials';
import { alerts, covering } from './cac/alerts';
import { courseOf } from './cac/calls';
import { airPicture } from './cac/picture';
import type { AirFlight, AirGroup, AirPicture } from './cac/types';
import { practiceArmor } from './practice-orbit';
import type { VesselBattle } from './vessel-battle';

// The raids on the air wing played without a screen, for the tests and for
// the script that sets their numbers.

/** Who runs the air wing.
 *
 * - Nobody: the pickets and the guns of the ships are all there is.
 * - Free: the wing is launched and left to itself.
 * - Slow: a controller who launches two minutes late and looks at the plot
 *   once a minute.
 * - Beginner: somebody fresh from the first lesson, who sends every flight
 *   at a group as soon as it is out.
 * - Controller: somebody who reads the plot, as a player would, and nothing
 *   but the plot. */
export const watches = ['Nobody', 'Free', 'Beginner', 'Slow', 'Controller'] as const;
export type Watch = (typeof watches)[number];

const span = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const order = (game: VesselBattle, flight: AirFlight, issue: Parameters<VesselBattle['commands']['issue']>[0]) => {
  game.commands.select(flight.members.filter((t) => !t.returning && !t.held).map((t) => t.id));
  game.commands.issue(issue);
};
/** One look at the plot, and the orders a fair player gives on it: enough
 * flights on each group that comes in, a guard on a ship far off, and home
 * with whoever is short of fuel. */
export function control(game: VesselBattle, air: AirPicture, keep: readonly string[]) {
  const prizes = [
    { id: air.carrier.id, at: [0, 0, 0], velocity: [0, 0, 0] },
    ...air.tracks.filter((t) => t.friendly && t.kind === 'Ship' && keep.includes(t.name)),
  ];
  // Seconds until a group is near enough to a ship to hurt her.
  const due = (group: AirGroup) =>
    Math.min(
      ...prizes.map((ship) => {
        const range = span(group.at, ship.at);
        const closing =
          range -
          span(
            group.at.map((x, i) => x + group.velocity[i] - ship.velocity[i]),
            ship.at,
          );
        return closing > 200 ? (range - 300_000) / closing : range < 350_000 ? 0 : Infinity;
      }),
    );
  const ready = air.flights.filter((f) => f.status !== 'Launching' && f.status !== 'Returning' && !f.lead.held);
  for (const flight of ready)
    if (flight.berth && flight.spare < 250) {
      game.deck!.recall(flight.members.map((t) => game.get(t.id)!));
      ready.splice(ready.indexOf(flight), 1);
    }
  const groups = air.groups
    .filter((g) => g.kind === 'Craft' && !g.members.every((t) => t.lost))
    .map((group) => ({ group, due: due(group) }))
    .filter(({ due }) => due < 150)
    .sort((a, b) => a.due - b.due);
  const on = (group: AirGroup) =>
    ready.filter((f) => f.order?.kind === 'Attack' && group.members.some((t) => t.id === f.order!.target));
  const idle = ready.filter((f) => !groups.some(({ group }) => on(group).includes(f)) && f.spare > 500);
  for (const { group } of groups) {
    let strength = on(group).reduce((sum, f) => sum + f.members.length, 0);
    while (strength < 1.3 * group.members.length && idle.length) {
      idle.sort((a, b) => span(a.lead.at, group.at) - span(b.lead.at, group.at));
      const flight = idle.shift()!;
      const target = [...group.members].sort((a, b) => span(a.at, flight.lead.at) - span(b.at, flight.lead.at))[0];
      order(game, flight, { kind: 'Attack', target: target.id });
      strength += flight.members.length;
    }
  }
  // Whoever has nothing to do guards a ship, and saves the fuel for it. Of a
  // pair of ships each gets every second flight.
  idle.forEach((flight) => {
    const target = prizes[air.flights.indexOf(flight) % prizes.length].id;
    const guards = flight.order?.kind === 'Defend' && prizes.some((ship) => ship.id === flight.order!.target);
    if (!guards) order(game, flight, { kind: 'Defend', target, priority: 'Any' });
  });
}

/** What the lesson teaches and no more: a guard for a ship that has none, and
 * every flight at the group that has the fewest on it, as soon as it is out. */
export function follow(game: VesselBattle, air: AirPicture) {
  const idle = air.flights.filter((f) => f.status === 'Free' && f.spare > 500);
  for (const alert of alerts(air))
    if (alert.kind === 'Bare' && idle.length)
      order(game, idle.shift()!, { kind: 'Defend', target: alert.track!, priority: 'Any' });
  const coming = air.groups.filter((g) => g.kind === 'Craft' && courseOf(g, air).way === 'In');
  const load = new Map(coming.map((g) => [g, covering(g, air) / g.members.length]));
  for (const flight of idle) {
    const group = coming.sort((a, b) => load.get(a)! - load.get(b)!)[0];
    if (!group) return;
    order(game, flight, { kind: 'Attack', target: group.members[0].id });
    load.set(group, load.get(group)! + flight.members.length / group.members.length);
  }
}

export interface RaidTrial {
  won: boolean;
  seconds: number;
  /** Hostile craft in all, and how many fired on a ship, got through, were shot down and turned back. */
  raiders: number;
  fired: number;
  through: number;
  stopped: number;
  turned: number;
  hits: number;
  lost: number;
  lowest: number;
  hull: number;
}
export function flyRaid(exercise: Exercise | string, seed: number, watch: Watch) {
  const chosen = typeof exercise === 'string' ? exerciseById(exercise)! : exercise;
  const { game, session } = practice(chosen.location);
  const wear = practiceArmor(game, session);
  game.scenario = castOf(chosen);
  game.assemble();
  game.engage(chosen.start, seed);
  const slow = watch === 'Slow';
  let out = false;
  let next = slow ? 120 : 0;
  while (!game.result && game.battleTime < 3600) {
    if (watch !== 'Nobody' && game.battleTime >= next) {
      // Half the wing at once. A controller sends the other half when the first comes home.
      if (!out) for (const squadron of [0, 1]) game.deck!.launch('eagles', true, squadron);
      if (watch !== 'Free') {
        const air = airPicture(game);
        if (watch === 'Beginner') follow(game, air);
        else control(game, air, chosen.raid?.keep ?? []);
        const flying = air.flights.filter((f) => f.berth && f.status !== 'Returning').length;
        if (out && flying < 4) game.deck!.launch('eagles', true);
      }
      out = true;
      next = game.battleTime + (slow ? 60 : 10);
    }
    game.advance(2);
    wear(2);
  }
  const { raiders, sums } = game.ledger;
  const trial: RaidTrial = {
    won: !!game.raid?.won && !!game.result,
    seconds: Math.round(game.battleTime),
    raiders: raiders.all,
    fired: raiders.fired,
    through: raiders.through,
    stopped: raiders.stopped,
    turned: raiders.turned,
    hits: sums.hits,
    lost: sums.lost,
    lowest: sums.lowest,
    hull: Math.round(game.flag.hp),
  };
  return { trial, game };
}
