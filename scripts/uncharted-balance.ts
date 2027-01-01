// The money of Uncharted, played without a screen.
//   node --import tsx scripts/uncharted-balance.ts [--legs] [--date=days] [--seeds=n] [--only=names]
//
// Three captains fly the first three runs (Highport to the Moon, the Moon to
// Mars, Mars to Ceres) and then work claims at Occator for a month. Every
// step goes through the rule functions the page calls (`src/lib/uncharted`),
// and every crossing is laid by the real planner on the date. It prints the
// purse over time, what the first deed cost and when its ore had paid for it,
// and whether anybody was ever stuck. Replay the careful run with a working
// stop on the Moon on exactly the same dates and seeds. Direct skips Mars and
// flies from Highport straight to Ceres: at once, and after a round trip to
// the Moon (Moon+direct). By Mars is the same captain with the same mixed
// cargo on the usual route, so that the two ways are compared and nothing else.
//
// `--legs` uses the quick estimate of a crossing instead of the planner.
// `--date=400` starts 400 days after 26 Dec 2026. `--seeds=20` plays that
// many saves and prints the middle one and the spread. `--only=direct,greedy`
// plays those captains, so that several can be run side by side.
import { jdFromUnixMs } from '../src/lib/astro/time';
import { OPENING_PURSE } from '../src/lib/uncharted/money';
import { portDues } from '../src/lib/uncharted/harbour';
import { lay } from '../src/lib/uncharted/planner';
import { begin, byLegs, captains, voyage, workClaims, type Captain, type Dig, type Fly, type Ship } from '../src/lib/uncharted/sim';
import { workOrbit } from '../src/lib/uncharted/sim-fleet';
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
const names = ['careful', 'fleet', 'greedy', 'careless', 'by mars', 'direct', 'moon+direct'] as const;
type Name = (typeof names)[number];
const only = flag('only')?.split(',');
/** The ports of the table, in its order, and the way each captain takes through them. */
const ports: TownId[] = ['shackleton', 'phobos-yard', 'occator'];
const routes: Partial<Record<Name, TownId[]>> = { direct: ['occator'], 'moon+direct': ['shackleton', 'highport', 'occator'] };
// Days worked at the claims: a month, or `--stay=days` to see further.
const MONTH = Number(flag('stay') ?? 30);

interface Played {
  seed: number;
  /** The purse at the berth of each port of the table, after the hand-over, and the day. Left out where she did not call. */
  ports: (number | undefined)[];
  days: (number | undefined)[];
  met: string[];
  month: number[];
  deed?: Dig['deed'];
  third?: number;
  spendable?: number;
  income?: ReturnType<typeof workOrbit>['income'];
  hours?: number;
  stuck: string[];
  refit?: string;
  /** The purse she began with. */
  start: number;
}
function play(captain: Captain, seed: number, fleet: boolean, route = ports): Played {
  let ship: Ship = begin(seed, START);
  const out: Played = { seed, ports: ports.map(() => undefined), days: ports.map(() => undefined), met: [], month: [], stuck: [], start: ship.game.purse };
  for (const to of route) {
    if (fleet && ship.game.call?.town === 'shackleton') {
      const stop = workOrbit(ship);
      ship = stop.ship;
      out.income = stop.income;
      out.hours = stop.hours;
    }
    // The story's order at Phobos Yard: one upgrade before the long leg. The careful captain buys a row of racks.
    if (captain === captains.careful && ship.game.call?.town === 'phobos-yard' && ship.game.purse >= lines.hold.price[0] + 2_500) {
      const fitted = upgrade(ship.game, 'phobos-yard', 'hold');
      if (!('no' in fitted)) {
        ship = { ...ship, game: fitted.game };
        out.refit = 'Hold to 40 pods at Phobos Yard';
      }
    }
    let run = voyage(ship, captain, to, fly);
    // Sent somewhere else by a job paid in advance: go on from there.
    for (let tries = 0; tries < 4 && !run.no && run.ship.game.call?.town !== to; tries++) run = voyage(run.ship, captain, to, fly);
    ship = run.ship;
    if (run.no || ship.game.call?.town !== to) {
      out.stuck.push(towns[to].name + ': ' + (run.no ?? 'advance detour limit'));
      break;
    }
    if (run.met) out.met.push(run.met);
    const column = ports.indexOf(to);
    if (column >= 0) {
      out.ports[column] = ship.game.purse;
      out.days[column] = Math.round(ship.game.at / DAY);
    }
  }
  if (!out.stuck.length) {
    out.spendable = ship.game.purse - portDues(ship.game);
    const dug = workClaims(ship, MONTH);
    out.month = dug.purse;
    out.deed = dug.deed;
    out.third = dug.purchases[2]?.day;
    ship = dug.ship;
  }
  if (process.argv.includes('--trail')) console.log(fleet ? 'Fleet' : captain.name, seed, ship.trail.join('\n  '));
  return out;
}

const cr = (n: number | undefined) => (n === undefined ? '·' : Math.round(n).toLocaleString('en-US')).padStart(7);
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
console.log('Uncharted balance. Start ' + new Date((START - 2440587.5) * 86400000).toISOString().slice(0, 10) + ', ' + SEEDS + ' saves, crossings by ' + (fly === real ? 'the real planner' : 'the leg estimate') + '.');
console.log('Median credits after each hand-over, then at Occator. Claim payback counts ore sales less digging wages. Fleet repeats Careful with a working stop at the Moon.\n');
console.log('captain    start    Moon     Mars    Ceres   +5 d   +10 d   +15 d   +20 d   +25 d   +30 d   days to Ceres   deed paid back   met a raider   stuck');
let baseline: Played[] = [];
for (const name of names) {
  if (only && !only.includes(name)) continue;
  const fleet = name === 'fleet';
  const captain = fleet ? captains.careful : name === 'moon+direct' ? { ...captains.direct, name: 'Moon+dir.' } : name === 'by mars' ? { ...captains.direct, name: 'By Mars' } : captains[name];
  const fleetOf = (fleet: boolean) => Array.from({ length: SEEDS }, (_, i) => play(captain, 11 + i * 101, fleet, routes[name]));
  const runs = fleetOf(fleet);
  if (name === 'careful') baseline = runs;
  else if (fleet && !baseline.length) baseline = fleetOf(false);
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
    (fleet ? 'Fleet' : captain.name).padEnd(9) + cr(OPENING_PURSE) + cells.join(' ') + month.join(' ') +
      String(col((p) => p.days[2]) ?? '·').padStart(12) + '    ' +
      (back.length ? 'day ' + middle(back) + ' (' + back.length + ' of ' + runs.length + ')' : 'not in the month').padEnd(17) +
      (runs.filter((p) => p.met.length).length + ' of ' + runs.length).padEnd(15) + (stuck.length ? stuck.length + ': ' + stuck[0].stuck[0] : 'never'),
  );
  const ceres = runs.map((p) => p.ports[2]).filter((v): v is number => v !== undefined);
  if (!ceres.length) continue;
  const third = runs.filter((p) => p.third !== undefined);
  console.log('          Ceres after berth and wages ' + cr(col((p) => p.spendable)).trim() +
    ' cr · after first deed and drill ' + cr(col((p) => p.deed?.left)).trim() +
    ' cr · third claim on day ' + (col((p) => p.third) ?? '—') + ' (' + third.length + ' of ' + runs.length + ')');
  if (fleet) {
    const delta = runs.flatMap((p, i) => p.spendable === undefined || baseline[i].spendable === undefined ? [] : [p.spendable - baseline[i].spendable!]);
    console.log('          Moon work over ' + col((p) => p.hours)?.toFixed(1) + ' h in cr (median, count) · ' +
      (['shuttle', 'mission', 'distress', 'urgent', 'trade', 'costs', 'net'] as const).map((key) =>
        key + ' ' + col((p) => p.income?.[key]) + ' (' + runs.filter((p) => p.income?.[key]).length + ')').join(' · ') +
      ' · paired Ceres difference ' + cr(delta.length ? middle(delta) : undefined).trim() + ' cr');
  }
  const end = runs.map((p) => p.month.at(-1)).filter((v): v is number => v !== undefined);
  console.log('          at Ceres ' + cr(Math.min(...ceres)).trim() + ' to ' + cr(Math.max(...ceres)).trim() + ' cr · after the month ' + (end.length ? cr(Math.min(...end)).trim() + ' to ' + cr(Math.max(...end)).trim() + ' cr' : '·') +
    ' · first deed ' + cr(col((p) => p.deed?.price)).trim() + ' cr + drill ' + cr(col((p) => p.deed?.pack)).trim() +
    ' cr · both paid back ' + (withPack.length ? 'on day ' + middle(withPack) : '—') + ' (' + withPack.length + ' of ' + runs.length + ')' +
    (runs.some((p) => p.refit) ? ' · ' + runs.find((p) => p.refit)!.refit : ''));
  // What the purse buys at a yard: of the twelve lines, how many have their tier 1, 2 and 3 within reach.
  const tiers = Object.values(lines);
  const reach = (purse: number) => [0, 1, 2].map((t) => tiers.filter((line) => line.price[t] <= purse).length + ' of ' + tiers.length).join(', ');
  const on = (p: Played, day: number) => {
    const ceres = p.days[2];
    if (ceres !== undefined && day > ceres && p.month.length) return p.month[Math.min(p.month.length, day - ceres) - 1];
    return p.ports.findLast((_, i) => p.days[i] !== undefined && p.days[i]! <= day) ?? p.start;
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
