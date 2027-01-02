import { exerciseOf } from './battle-scenarios';
import type { VesselBattle } from './vessel-battle';

export const liveMission = (tag: string) => tag.startsWith('hunt:') || tag.startsWith('raid:');

// Only a hunt accepted at the start of this battle can be settled by it.
// Later fixes and practice victories are independent of this result.
export function huntWorld(tag: string) {
  return tag.startsWith('hunt:') ? tag.slice(5) : undefined;
}

export function battleMission(game: VesselBattle) {
  const { raid, ledger } = game;
  const drill = exerciseOf(game.cast);
  const challenge = drill?.openingTarget;
  const objective = game.intercept
    ? 'Intercept · Disable ' + game.intercept.order.name + ' or recall the patrol'
    : huntWorld(game.cast)
      ? 'Bounty · Clear sector for payment'
      : game.cast.startsWith('raid:')
        ? 'Defend Aurora & claim · Live damage'
        : drill
          ? (raid?.plan.goal ?? 'Defend Aurora · ' + (challenge ? challenge + ' unscored' : 'Practice'))
          : 'Defend Aurora';
  const after = !game.result
    ? undefined
    : raid
      ? ledger.raiders.through + ' of ' + ledger.raiders.all + ' raiders got through'
      : challenge
        ? challenge + (game.standing(challenge) ? ' survived' : ' was lost') + ' · Unscored'
        : undefined;
  const losses = game.result ? game.allied.filter((name) => game.standing(name) === 0) : [];
  return {
    objective,
    after,
    losses,
    /** A raid by craft alone is lost when too many get through, with the flagship still whole. */
    won: raid ? raid.won : game.flag.hp > 0,
    missiles: game.ammo.Missiles,
    torpedoes: game.ammo.Torpedoes,
    destination: game.intercept
      ? 'threats'
      : huntWorld(game.cast)
        ? 'contracts'
        : game.cast.startsWith('raid:')
          ? 'story'
          : 'operations',
  } as const;
}
