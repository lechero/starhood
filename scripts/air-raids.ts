// Flies the raids on the air wing many times without a screen and prints how
// they go. Run it after a change to fighters, their weapons or their orders:
//   node --import tsx scripts/air-raids.ts [fights each] [exercise ...]
//
// Each raid is met by five watches: nobody at the desk, a wing that is
// launched and left to itself, a beginner fresh from the first lesson, a slow
// controller, and one who pays attention. A raid is worth flying when the last
// wins nearly always and the first hardly ever. Several exercises at once:
// start one process for each.
import { flyRaid, watches, type RaidTrial } from '../src/engine/air-raid-trials';
import { exercises } from '../src/engine/battle-scenarios';

const FIGHTS = Number(process.argv[2] ?? 8);
const wanted = process.argv.slice(3);
const raids = exercises.filter((e) => e.raid && (!wanted.length || wanted.includes(e.id)));
for (const id of wanted.filter((id) => !raids.some((e) => e.id === id))) {
  console.error(`There is no raid called ${id}.`);
  process.exitCode = 1;
}
const cells = (row: (string | number)[]) =>
  console.log(row.map((cell, i) => String(cell)[i > 2 ? 'padStart' : 'padEnd'](i > 2 ? 9 : i === 1 ? 7 : 17)).join(''));

cells(['Raid', 'level', 'watch', 'won', 'raiders', 'through', 'stopped', 'turned', 'hits', 'lost', 'minutes']);
for (const raid of raids)
  for (const watch of watches) {
    const all = Array.from({ length: FIGHTS }, (_, i) => flyRaid(raid, i + 1, watch).trial);
    const mean = (of: (t: RaidTrial) => number) => (all.reduce((s, t) => s + of(t), 0) / FIGHTS).toFixed(1);
    cells([
      raid.name,
      raid.level,
      watch,
      all.filter((t) => t.won).length + '/' + FIGHTS,
      all[0].raiders,
      mean((t) => t.through),
      mean((t) => t.stopped),
      mean((t) => t.turned),
      mean((t) => t.hits),
      mean((t) => t.lost),
      mean((t) => t.seconds / 60),
    ]);
  }
