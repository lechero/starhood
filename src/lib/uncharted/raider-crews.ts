import { pick, type Game } from './types';

// Who the raiders are. Kept apart from what a meeting does (`raiders.ts`) so
// that the rules of a claim (`outposts.ts`) can name the crew that comes
// without the two files leaning on each other.

/** The raiders of this page: names of its own. A raider is a courier's hull with guns on it, at 1.2 g. */
export const raiders = [
  { name: 'Cold Tithe', hull: 70, guns: 2, drive: 1.2, word: 'She has been on the Ceres lane since the convoys thinned.' },
  { name: 'Lean Margin', hull: 70, guns: 2, drive: 1.2, word: 'Down from Jupiter, and a long way from her haven.' },
  { name: 'Salt Marten', hull: 80, guns: 2, drive: 1.2, word: 'Slow to start a fight and slower to leave one.' },
] as const;
/** Days one raider works the lane before another takes her place. */
export const RAIDER_DAYS = 8;
/** The raider working the lane on a day: the one the bars name, and the one who comes up astern. */
export const abroad = (game: Pick<Game, 'seed'>, day: number) => pick(raiders, game.seed, 'seen', Math.floor(day / RAIDER_DAYS));
