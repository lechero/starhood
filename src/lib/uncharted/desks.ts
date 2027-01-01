import { breakdownChance, haggle, jobBonus, loadingPace, mateAt, runPoints, skill, stationNames, trim, workPace } from './crew';
import { handPace, wornChance, type WithEngine } from './engine-room';
import { berths, stations, type Game, type Station } from './types';

// What each desk does, in the words a board can show beside the skill. The
// numbers are read from the same functions the rules use, so the line and
// the rule cannot drift apart. An empty desk still works, at skill 0, and
// its line says what that costs.

export interface Desk {
  station: Station;
  name: string;
  /** Who stands the watch, if anybody. */
  who?: string;
  skill: number;
  empty: boolean;
  /** What the skill gives today, with its number. */
  effect: string;
}

type Crew = Pick<Game, 'crew' | 'short'> & WithEngine;
const pct = (share: number) => Math.round(share * 100) + '%';
const faster = (pace: number) => pct(1 / pace - 1) + ' faster';

const effects: Record<Station, (game: Crew, s: number) => string> = {
  helm: (g, s) => 'The drive gives ' + pct(trim(g) - 1) + ' more for the same fuel, and ' + runPoints(g) + ' points at getting clear (2% and 4 points a skill point).' + (s ? '' : ''),
  tactical: (_g, s) => 5 * s + (s >= 5 ? 6 : s >= 3 ? 3 : 0) + ' points in a fight (5 a skill point, 3 more at skill 3, 6 more at skill 5).',
  operations: (g) => 'Buys and sells ' + (haggle(g) * 100).toFixed(1) + '% better, jobs pay ' + pct(jobBonus(g)) + ' more, loading is ' + faster(loadingPace(g)) + '.',
  engineer: (g, s) => 'Repairs and the bench are ' + faster(workPace(g)) + '. Something small fails on ' + (breakdownChance(g) * 100).toFixed(2) + '% of days under way' + (s >= 3 && !wornChance(g) ? ', half the usual.' : '.') +
    (wornChance(g) ? ' Worn systems add ' + (wornChance(g) * 100).toFixed(2) + '% of that.' : '') + ' The rounds mend ' + handPace(s).toFixed(1) + ' points of wear a day.',
  pilot: (_g, s) => 'A shuttle trip is ' + pct(0.1 * s) + ' quicker. Each pilot can fly one more shuttle.',
  prospector: () => 'A trip brings a quarter more pods, and a site is read before you pay: a quarter either side.',
  steward: (g) => 'Fares pay ' + pct(jobBonus(g, true) - jobBonus(g)) + ' more (4% a skill point), and short rations cost no desk a point.',
  gunner: (_g, s) => 4 + 2 * s + ' points in a fight on the second gun (4, and 2 a skill point).',
};
const vacant: Record<Station, string> = {
  helm: 'Nobody at the helm: she is flown at skill 0. The drive gives 5% less for the same fuel, and nothing is added to getting clear.',
  tactical: 'Nobody at Tactical: the guns fire at half rate, 15 points worse in a fight.',
  operations: 'Nobody at Operations: prices and pay as posted, and loading takes half as long again.',
  engineer: 'Nobody at Engineering: repairs and the bench at the plain rate, nobody walks the rounds, and something small fails on {n}% of days under way.',
  pilot: 'No shuttle pilot: trips at the plain rate, and one craft out at a time.',
  prospector: 'No prospector: the paper is all you know of a site, and a trip brings its plain load.',
  steward: 'No steward: fares pay as posted, and short rations cost every desk a point.',
  gunner: 'No gunner: the second gun adds nothing in a fight.',
};

/** One desk as a board shows it: who, the skill, and what that skill does in numbers. */
export function desk(game: Crew, station: Station): Desk {
  const mate = mateAt(game, station);
  const s = skill(game, station);
  return {
    station,
    name: stationNames[station],
    who: mate?.name,
    skill: s,
    empty: !mate,
    effect: mate ? effects[station](game, s) : vacant[station].replace('{n}', (100 * breakdownChance(game)).toFixed(2)),
  };
}
/** Every desk: the four stations, then the four berths. */
export const desks = (game: Crew): Desk[] => [...stations, ...berths].map((station) => desk(game, station));
