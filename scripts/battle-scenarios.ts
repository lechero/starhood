// Plays the battle scenarios of the Admiral's bridge many times without a
// screen and prints how they go. Run it after a change to a ship, a weapon or
// a crew:
//   node --import tsx scripts/battle-scenarios.ts [battles each] [scenario ...]
//
// Every scenario is played twice over: with nobody at the guns, and with a
// gunner who fires, dodges and launches fighters but never moves the ship. A
// captain who also maneuvers should do better than either.
import { exerciseById, exercises } from '../src/engine/battle-scenarios';
import { play, type Captain, type Trial } from '../src/engine/battle-simulation';

const BATTLES = Number(process.argv[2] ?? 10);
const wanted = process.argv.slice(3);
const chosen = wanted.length ? wanted.map((id) => exerciseById(id) ?? id) : exercises;

const mean = (trials: Trial[], of: (t: Trial) => number) => trials.reduce((s, t) => s + of(t), 0) / trials.length;
const percent = (n: number) => `${Math.round(100 * n)}%`;
const cells = (row: (string | number)[]) =>
  console.log(row.map((cell, i) => String(cell)[i ? 'padStart' : 'padEnd'](i ? 9 : 26)).join(''));

cells(['Scenario', 'level', 'captain', 'held', 'beaten', 'hull', 'sunk', 'of', 'lost', 'hits', 'taken', 'fired', 'hours', 'open']);
for (const exercise of chosen) {
  if (typeof exercise === 'string') {
    console.error(`There is no scenario called ${exercise}.`);
    process.exitCode = 1;
    continue;
  }
  for (const captain of ['nobody', 'gunner'] as Captain[]) {
    const began = Date.now();
    const trials = Array.from({ length: BATTLES }, (_, i) => play(exercise, i + 1, { captain }).trial);
    cells([
      exercise.name,
      exercise.level,
      captain,
      percent(mean(trials, (t) => +t.held)),
      percent(mean(trials, (t) => +(t.sunk.length === t.hostiles))),
      percent(mean(trials, (t) => t.hull / 100)),
      mean(trials, (t) => t.sunk.length).toFixed(1),
      trials[0].hostiles,
      mean(trials, (t) => t.lost.length).toFixed(1),
      mean(trials, (t) => t.hits).toFixed(0),
      mean(trials, (t) => t.taken).toFixed(0),
      mean(trials, (t) => t.fired).toFixed(0),
      mean(trials, (t) => t.hours).toFixed(1),
      trials.filter((t) => t.result === 'Unfinished').length,
    ]);
    if (process.env.TIMES) console.log(`  ${((Date.now() - began) / BATTLES / 1000).toFixed(1)} s each`);
  }
}
