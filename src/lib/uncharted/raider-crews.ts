import { pick, type Game } from './types';

// Who the raiders are. Kept apart from what a meeting does (`raiders.ts`) so
// that the rules of a claim (`outposts.ts`) can name the crew that comes
// without the two files leaning on each other.

/**
 * How each of them hunts. She burns to close, then cuts the drive and listens,
 * for so many hours each, least and most. A feint is a burn cut short to catch
 * the radiators open. `burns` is how many she has the fuel for, and
 * `sure` how much better than the others she knows our track when she starts.
 */
export interface Habit { listen: [number, number]; burn: [number, number]; feint: number; burns?: number; sure?: number; words: string }

/** The raiders of this page: names of its own. A raider is a courier's hull with guns on it, at 1.2 g. */
export const raiders = [
  { name: 'Cold Tithe', hull: 70, guns: 2, drive: 1.2, word: 'She has been on the Ceres lane since the convoys thinned.',
    habit: { listen: [7, 11], burn: [2.5, 3.5], feint: 0, words: 'Patient. They listen for a long time.' } },
  { name: 'Lean Margin', hull: 70, guns: 2, drive: 1.2, word: 'Down from Jupiter, and a long way from her haven.',
    habit: { listen: [7, 11], burn: [2, 3], feint: 0, burns: 4, sure: 12, words: 'Short of fuel. Four burns and they have to turn back.' } },
  { name: 'Salt Marten', hull: 80, guns: 2, drive: 1.2, word: 'Slow to start a fight and slower to leave one.',
    habit: { listen: [5, 10], burn: [2.5, 4], feint: .4, words: 'Sly. They cut the drive early to catch us with the radiators open.' } },
] as const satisfies readonly { name: string; hull: number; guns: number; drive: number; word: string; habit: Habit }[];
/** Days one raider works the lane before another takes her place. */
export const RAIDER_DAYS = 8;
/** The raider working the lane on a day: the one the bars name, and the one who comes up astern. */
export const abroad = (game: Pick<Game, 'seed'>, day: number) => pick(raiders, game.seed, 'seen', Math.floor(day / RAIDER_DAYS));
