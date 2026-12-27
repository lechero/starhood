// The money of Uncharted, played without a screen.
//   node --import tsx scripts/uncharted-balance.ts [--legs] [--date=days] [--seeds=n]
//
// Three captains fly the first three runs (Highport to the Moon, the Moon to
// Mars, Mars to Ceres) and then work claims at Occator for a month. Every
// step goes through the rule functions the page calls (`src/lib/uncharted`),
// and every crossing is laid by the real planner on the date. It prints the
// purse over time, what the first deed cost and when its ore had paid for it,
// and whether anybody was ever stuck.
//
// `--legs` uses the quick estimate of a crossing instead of the planner.
// `--date=400` starts 400 days after 26 Dec 2026. `--seeds=20` plays that
// many saves and prints the middle one and the spread.
import { jdFromUnixMs } from '../src/lib/astro/time';
import { OPENING_PURSE } from '../src/lib/uncharted/money';
import { lay } from '../src/lib/uncharted/planner';
import { begin, byLegs, captains, voyage, workClaims, type Captain, type Fly, type Ship } from '../src/lib/uncharted/sim';
import { dateOf, towns } from '../src/lib/uncharted/towns';
import { lines } from '../src/lib/uncharted/upgrades';
import { upgrade } from '../src/lib/uncharted/yard';
import { DAY, type TownId } from '../src/lib/uncharted/types';

const flag = (name: string) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const START = jdFromUnixMs(Date.UTC(2026, 11, 26)) + Number(flag('date') ?? 0);
const SEEDS = Number(flag('seeds') ?? 9);
const real: Fly = (game, from, to, fuelKg, drive) => {
  const course = lay(from, to, dateOf(game)!, drive, game, fuelKg);
  return typeof course === 'string' ? course : { days: (course.arrival - course.departure) / DAY, fuelKg: course.fuelUsed };
};
const fly = process.argv.includes('--legs') ? byLegs : real;
const route: TownId[] = ['shackleton', 'phobos-yard', 'occator'];
// Days worked at the claims: a month, or `--stay=days` to see further.
const MONTH = Number(flag('stay') ?? 30);

interface Played {
  seed: number;
  /** The purse at the berth of each port of the route, after the hand-over. */
  ports: number[];
  days: number[];
  met: string[];
  month: number[];
  deed?: { site: string; price: number; pack: number; paidBackOnDay?: number; withPackOnDay?: number };
  stuck: string[];
  refit?: string;
  /** The purse she began with. */
  start: number;
}
function play(captain: Captain, seed: number): Played {
  let ship: Ship = begin(seed, START);
  const out: Played = { seed, ports: [], days: [], met: [], month: [], stuck: [], start: ship.game.purse };
  for (const to of route) {
    // The story's order at Phobos Yard: one upgrade before the long leg. The careful captain buys a row of racks.
    if (captain.name === 'Careful' && ship.game.call?.town === 'phobos-yard' && ship.game.purse >= lines.hold.price[0] + 2_500) {
      const fitted = upgrade(ship.game, 'phobos-yard', 'hold');
      if (!('no' in fitted)) {
        ship = { ...ship, game: fitted.game };
        out.refit = 'Hold to 28 pods at Phobos Yard';
      }
    }
    let run = voyage(ship, captain, to, fly);
    // Sent somewhere else by a job paid in advance: go on from there.
    for (let tries = 0; tries < 4 && !run.no && run.ship.game.call?.town !== to; tries++) run = voyage(run.ship, captain, to, fly);
    ship = run.ship;
    if (run.no) out.stuck.push(towns[to].name + ': ' + run.no);
    if (run.met) out.met.push(run.met);
    out.ports.push(ship.game.purse);
    out.days.push(Math.round(ship.game.at / DAY));
    if (run.no) break;
  }
  if (!out.stuck.length) {
    const dug = workClaims(ship, MONTH);
    out.month = dug.purse;
    out.deed = dug.deed;
    ship = dug.ship;
  }
  if (process.argv.includes('--trail')) console.log(captain.name, seed, ship.trail.join('\n  '));
  return out;
}

const cr = (n: number | undefined) => (n === undefined ? '·' : Math.round(n).toLocaleString('en-US')).padStart(7);
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
console.log('Uncharted balance. Start ' + new Date((START - 2440587.5) * 86400000).toISOString().slice(0, 10) + ', ' + SEEDS + ' saves, crossings by ' + (fly === real ? 'the real planner' : 'the leg estimate') + '.');
console.log('The purse in cr after each hand-over, then while working claims at Occator. The middle save, with the lowest and highest.\n');
console.log('captain    start    Moon     Mars    Ceres   +5 d   +10 d   +15 d   +20 d   +25 d   +30 d   days to Ceres   deed paid back   met a raider   stuck');
for (const captain of Object.values(captains)) {
  const runs = Array.from({ length: SEEDS }, (_, i) => play(captain, 11 + i * 101));
  const col = (pick: (p: Played) => number | undefined) => {
    const values = runs.map(pick).filter((v): v is number => v !== undefined);
    return values.length ? middle(values) : undefined;
  };
  const cells = [0, 1, 2].map((i) => cr(col((p) => p.ports[i])));
  const month = [4, 9, 14, 19, 24, 29].map((d) => cr(col((p) => p.month[d])));
  const back = runs.map((p) => p.deed?.paidBackOnDay).filter((v): v is number => v !== undefined);
  const withPack = runs.map((p) => p.deed?.withPackOnDay).filter((v): v is number => v !== undefined);
  const stuck = runs.filter((p) => p.stuck.length);
  console.log(
    captain.name.padEnd(9) + cr(OPENING_PURSE) + cells.join(' ') + month.join(' ') +
      String(col((p) => p.days[2]) ?? '·').padStart(12) + '    ' +
      (back.length ? 'day ' + middle(back) + ' (' + back.length + ' of ' + runs.length + ')' : 'not in the month').padEnd(17) +
      (runs.filter((p) => p.met.length).length + ' of ' + runs.length).padEnd(15) + (stuck.length ? stuck.length + ': ' + stuck[0].stuck[0] : 'never'),
  );
  const ceres = runs.map((p) => p.ports[2]).filter((v) => v !== undefined);
  const end = runs.map((p) => p.month.at(-1)).filter((v): v is number => v !== undefined);
  console.log('          at Ceres ' + cr(Math.min(...ceres)).trim() + ' to ' + cr(Math.max(...ceres)).trim() + ' cr · after the month ' + (end.length ? cr(Math.min(...end)).trim() + ' to ' + cr(Math.max(...end)).trim() + ' cr' : '·') +
    (runs[0].deed ? ' · first deed ' + runs[0].deed.site + ', ' + runs[0].deed.price + ' cr and ' + runs[0].deed.pack + ' cr for the drill pack' + (withPack.length ? ', both paid back on day ' + middle(withPack) + ' (' + withPack.length + ' of ' + runs.length + ')' : '') : '') + (runs.some((p) => p.refit) ? ' · ' + runs.find((p) => p.refit)!.refit : ''));
  // What the purse buys at a yard: of the twelve lines, how many have their tier 1, 2 and 3 within reach.
  const tiers = Object.values(lines);
  const reach = (purse: number) => [0, 1, 2].map((t) => tiers.filter((line) => line.price[t] <= purse).length + ' of ' + tiers.length).join(', ');
  const on = (p: Played, day: number) => {
    const ceres = p.days[2];
    if (ceres !== undefined && day > ceres && p.month.length) return p.month[Math.min(p.month.length, day - ceres) - 1];
    const calls = p.days.filter((d) => d <= day).length;
    return calls ? p.ports[calls - 1] : p.start;
  };
  console.log(
    '          tiers 1, 2 and 3 within reach of the purse · day 30: ' + reach(col((p) => on(p, 30)) ?? 0) +
      ' · day 90: ' + reach(col((p) => on(p, 90)) ?? 0) + ' · the richest save on day 90: ' + reach(Math.max(...runs.map((p) => on(p, 90)))),
  );
  // The day the purse first covers the cheapest tier 3, and the dearest, while she works her claims.
  const first = (price: number) => {
    const days = runs.map((p) => {
      const day = p.month.findIndex((purse) => purse >= price);
      return day < 0 || p.days[2] === undefined ? undefined : p.days[2] + day + 1;
    });
    const reached = days.filter((d): d is number => d !== undefined);
    return reached.length ? 'day ' + middle(reached) + ' (' + reached.length + ' of ' + runs.length + ')' : 'not in ' + MONTH + ' days at the claims';
  };
  const dear = tiers.map((line) => line.price[2]);
  console.log('          the cheapest tier 3 (' + Math.min(...dear) + ' cr) within reach: ' + first(Math.min(...dear)) + ' · the dearest (' + Math.max(...dear) + ' cr): ' + first(Math.max(...dear)));
}
