import { numberWord, spell } from './calls';
import type { AirReport } from './types';

// What Lt. Park says after the fight: what was done well, with the numbers,
// and one thing to do better next time.

export interface Debrief {
  title: string;
  /** What came of it, in a line. */
  text: string;
  figures: { name: string; value: string; note?: string }[];
  /** What went well, the best first, and what would have helped most. */
  well: string[];
  better?: string;
}
const km = (metres: number) => Math.round(metres / 1000).toLocaleString('en') + ' km';
const percent = (share: number) => Math.round(100 * share) + '%';

export function debrief(report: AirReport): Debrief {
  const { won, raiders, sums, ships, goal } = report;
  const lostShips = ships.filter((s) => s.left <= 0);
  const met = raiders.stopped + raiders.turned;
  const stopped = sums.stoppedByWing + sums.stoppedByShips;
  const figures: Debrief['figures'] = [
    {
      name: 'Raiders stopped',
      value: met + ' of ' + raiders.all,
      note:
        [raiders.stopped && raiders.stopped + ' shot down', raiders.turned && raiders.turned + ' turned back']
          .filter(Boolean)
          .join(', ') || undefined,
    },
    {
      name: 'Got through',
      value: String(raiders.through),
      note:
        !won && report.allowed !== undefined && raiders.through > report.allowed
          ? report.allowed + ' at most'
          : raiders.fired > raiders.through
            ? raiders.fired + ' got a shot off'
            : undefined,
    },
    {
      name: 'Rounds stopped',
      value: sums.rounds ? stopped + ' of ' + sums.rounds : 'None fired',
      note: sums.hits ? sums.hits + ' hit' : undefined,
    },
    { name: 'Fighters lost', value: sums.flown ? sums.lost + ' of ' + sums.flown : 'None flew' },
    { name: 'Lowest tank', value: sums.flown ? percent(sums.lowest) : '–', note: sums.lowestName || undefined },
    { name: 'Farthest kill', value: sums.reach ? km(sums.reach) : 'None' },
  ];

  const well: string[] = [];
  if (raiders.all && !raiders.fired) well.push('Nobody got a shot at a ship. It does not get better than that.');
  else if (raiders.all && !raiders.through) well.push('Nobody finished an attack on a ship.');
  if (sums.reach > 380_000) well.push('You met them early. The first kills were ' + km(sums.reach) + ' out.');
  if (sums.flown && !sums.lost) well.push('Every fighter came through it.');
  else if (sums.flown && sums.byWing >= 3 * sums.lost && sums.byWing > 3)
    well.push(numberWord(sums.byWing) + ' kills by the wing for ' + numberWord(sums.lost).toLowerCase() + ' lost.');
  if (sums.rounds > 5 && !sums.hits && stopped > 0.8 * sums.rounds && ships.every((s) => s.left > 0.6))
    well.push('The screen held. Not one of ' + sums.rounds + ' rounds hit.');
  if (sums.flown > 8 && sums.lowest > 0.3)
    well.push('You kept fuel in hand. No tank fell below ' + percent(sums.lowest) + '.');
  if (!well.length && raiders.turned) well.push(numberWord(raiders.turned) + ' of them gave up and turned back.');
  if (!well.length) well.push(won ? 'The ships are still here.' : 'You saw it to the end.');

  let better: string | undefined;
  if (raiders.fired > 0 && sums.flown < 8 && raiders.all > 4)
    better = 'Launch early. A squadron needs half a minute to get off the deck.';
  else if (raiders.through > 0 && sums.lowest < 0.2)
    better =
      'The tanks ran dry too early. Keep flights on Defend near the ship, and send them when a group is two minutes out.';
  else if (raiders.through > 0 && sums.reach < 330_000)
    better = 'Send them out sooner. Bombers fire from just under 300 km, so meet them before that.';
  else if (raiders.through > 0)
    better = 'Put a flight on every group. The alerts at the edge of the plot name the ones that nobody is on.';
  else if (sums.lost > 3 && sums.lost * 2 > sums.byWing)
    better = 'Send two flights at a large group together. One after the other, each is outnumbered.';
  else if (sums.flown && sums.lowest < 0.08)
    better = 'Call flights home while they have fuel to spare. An empty one only drifts.';

  const title = won
    ? raiders.fired
      ? 'Raid beaten'
      : 'Clean sweep'
    : lostShips.length
      ? lostShips[0].name + ' was lost'
      : 'They got through';
  // Who came out of it worst, if anybody was hurt in earnest.
  const [worst] = ships.filter((s) => s.left > 0 && s.left < 0.75).sort((a, b) => a.left - b.left);
  const state = worst ? ' ' + worst.name + ' has ' + percent(worst.left) + ' of her hull left.' : '';
  return {
    title,
    text: goal + ' ' + (won ? 'Done' : 'Not this time') + ', in ' + spell(report.seconds) + '.' + state,
    figures,
    well: well.slice(0, 2),
    better,
  };
}
