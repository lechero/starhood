// How far Windfall reaches, by the planner the deck flies her on.
//   node --import tsx scripts/uncharted-range.ts [days between dates] [years]
//
// For every pair of her first four ports, and for Vesta and Jupiter, it lays
// the course the helm would lay on departure dates across three years: the
// same `planCourse`, the same order the deck gives it (constant drive, the
// belt berth of a belt world, her own mass from `massOf`). It prints the
// shortest and the longest crossing, the share of dates inside her
// provisions, and what a full tank has left.
//
// `--further` sweeps the lanes of the five further ports instead (Venus,
// Mercury, Vesta, Psyche, Pallas): every crossing a job board posts to or
// from one of them.
//
// `--far` sweeps ten crossings to and between the ports beyond the belt, with
// the largest tanks and stores a yard fits, at 1 g and at 2 g.
// `--only=callisto,titan` keeps those with one of these worlds at an end.
//
// `--json` prints the rows as data. `--save=file.json` prints the table and
// keeps the rows in a file as well.
import { writeFileSync } from 'node:fs';
import { J2000 } from '../src/lib/astro/constants';
import { jdFromUnixMs } from '../src/lib/astro/time';
import { availableDeltaV } from '../src/lib/flight/fuel';
import { massOf, newGame } from '../src/lib/uncharted/game';
import { lay } from '../src/lib/uncharted/planner';
import { stow } from '../src/lib/uncharted/goods';
import { lines } from '../src/lib/uncharted/upgrades';
import { magpie } from '../src/lib/uncharted/ship';
import { towns } from '../src/lib/uncharted/towns';
import { furtherTownIds, townIds, type TownId } from '../src/lib/uncharted/types';
import type { Game } from '../src/lib/uncharted/types';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const json = process.argv.includes('--json');
const further = process.argv.includes('--further');
const far = process.argv.includes('--far');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const save = process.argv.find((a) => a.startsWith('--save='))?.slice(7);
const STEP_DAYS = Number(args[0] ?? 15);
const YEARS = Number(args[1] ?? 3);
/** The first date: the day the page went up, so the table starts where a new captain does. */
const FROM = jdFromUnixMs(Date.UTC(2026, 11, 26));
const DAY = 86_400;

export interface Leg {
  from: string;
  to: string;
  drive: number;
  loaded: boolean;
  /** Days from casting off to the berth, one for each date. Nothing where no course was found. */
  days: (number | undefined)[];
  /** The share of a full tank each crossing burns. */
  tank: (number | undefined)[];
  deltaV: (number | undefined)[];
}

const empty: Game = far ? { ...newGame(1), upgrades: { tanks: 3, provisions: 3, hold: 3, drive: 2 } } : newGame(1);
const full: Game = { ...empty, hold: stow([], 'food', magpie.pods, 0) };
const drives = far ? [1, 2] : magpie.drive;


function sweep(from: string, to: string, drive: number, loaded: boolean): Leg {
  const leg: Leg = { from, to, drive, loaded, days: [], tank: [], deltaV: [] };
  const game = loaded ? full : empty;
  for (let jd = FROM; jd < FROM + YEARS * 365.25; jd += STEP_DAYS) {
    const course = lay(from, to, jd, drive, game);
    if (typeof course === 'string') {
      leg.days.push(undefined);
      leg.tank.push(undefined);
      leg.deltaV.push(undefined);
      continue;
    }
    leg.days.push((course.arrival - course.departure) / DAY);
    leg.tank.push(course.fuelUsed / massOf(game).tankKg);
    leg.deltaV.push(course.deltaV);
  }
  return leg;
}

const worlds = ['earth', 'moon', 'mars', 'ceres'];
const pairs: [string, string][] = [];
for (const a of worlds) for (const b of worlds) if (a !== b) pairs.push([a, b]);
pairs.push(['ceres', 'vesta'], ['mars', 'vesta'], ['earth', 'jupiter'], ['ceres', 'jupiter']);
if (further) {
  // Every lane a board posts for that begins or ends at one of the five further ports.
  pairs.length = 0;
  const isFurther = (id: TownId) => (furtherTownIds as readonly TownId[]).includes(id);
  for (const from of townIds)
    for (const to of [...towns[from].lanes, ...(towns[from].far ?? [])])
      if (isFurther(from) || isFurther(to)) pairs.push([towns[from].world, towns[to].world]);
}
if (far) pairs.splice(0, pairs.length, ['earth', 'callisto'], ['ceres', 'callisto'], ['earth', 'titan'], ['callisto', 'titan'], ['titan', 'titania'], ['earth', 'titania'], ['titania', 'triton'], ['titan', 'triton'], ['earth', 'pluto'], ['triton', 'pluto']);
if (only) pairs.splice(0, pairs.length, ...pairs.filter((pair) => pair.some((world) => only.includes(world))));

const known = (list: (number | undefined)[]) => list.filter((x): x is number => x !== undefined);
const share = (list: (number | undefined)[], limit: number) => known(list).filter((d) => d <= limit).length / Math.max(1, list.length);
const pct = (n: number) => (Math.round(n * 100) + '%').padStart(4);
const num = (n: number, digits = 1) => n.toFixed(digits).padStart(6);
const quantile = (list: number[], q: number) => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};

const tiers = lines.provisions.steps;
const rows: Leg[] = [];
if (!json) {
  console.log(
    'Windfall, ' + magpie.dryKg / 1000 + ' t dry and a ' + magpie.tankKg / 1000 + ' t tank. Δv on a full tank: ' +
      availableDeltaV(magpie.tankKg, massOf(empty)).toFixed(0) + ' km/s empty, ' + availableDeltaV(magpie.tankKg, massOf(full)).toFixed(0) + ' km/s with ' + magpie.pods + ' pods.',
  );
  console.log('Departures every ' + STEP_DAYS + ' days for ' + YEARS + ' years from 26 Dec 2026 (JD ' + FROM.toFixed(1) + ', J2000 + ' + (FROM - J2000).toFixed(0) + ').');
  console.log('Loaded, days from casting off to the berth. "in N" is the share of dates a crossing takes N days or less.\n');
  console.log('from     to       drive  shortest  median   9 in 10  longest ' + tiers.map((t) => ' in ' + String(t).padEnd(3)).join('') + '  tank   Δv km/s  no course');
}
for (const [from, to] of pairs)
  for (const drive of drives) {
    const leg = sweep(from, to, drive, true);
    rows.push(leg);
    if (json) continue;
    const days = known(leg.days);
    const tank = known(leg.tank);
    const dv = known(leg.deltaV);
    console.log(
      from.padEnd(8) + ' ' + to.padEnd(8) + ' ' + (drive + ' g').padEnd(6) +
        (days.length
          ? num(Math.min(...days)) + '   ' + num(quantile(days, 0.5)) + '   ' + num(quantile(days, 0.9)) + '  ' + num(Math.max(...days)) + '   ' +
            tiers.map((t) => pct(share(leg.days, t)) + '   ').join('') +
            pct(quantile(tank, 0.5)) + '   ' + num(quantile(dv, 0.5), 0) + '   '
          : '  none'.padEnd(78)) +
        pct((leg.days.length - days.length) / leg.days.length),
    );
  }

// The trips of her sheet: empty and loaded, at both settings, on the first date.
const sheetTrips: [string, string][] = [['earth', 'moon'], ['moon', 'mars'], ['mars', 'ceres'], ['earth', 'ceres'], ['ceres', 'vesta'], ['earth', 'jupiter']];
const trips = (far ? [] : sheetTrips).flatMap(([from, to]) =>
  magpie.drive.flatMap((drive) =>
    [false, true].map((loaded) => {
      const course = lay(from, to, FROM, drive, loaded ? full : empty);
      return typeof course === 'string'
        ? { from, to, drive, loaded, error: course }
        : { from, to, drive, loaded, days: (course.arrival - course.departure) / DAY, deltaV: course.deltaV, fuelKg: course.fuelUsed };
    }),
  ),
);
if (save) writeFileSync(save, JSON.stringify({ from: FROM, step: STEP_DAYS, years: YEARS, rows, trips }));
if (json) console.log(JSON.stringify({ from: FROM, step: STEP_DAYS, years: YEARS, rows, trips }));
else if (!far) {
  console.log('\nHer trips on 26 Dec 2026, from the same planner:');
  console.log('from     to       drive  load     days    Δv km/s   fuel t');
  for (const t of trips)
    console.log(
      t.from.padEnd(8) + ' ' + t.to.padEnd(8) + ' ' + (t.drive + ' g').padEnd(6) + ' ' + (t.loaded ? 'loaded' : 'empty ').padEnd(7) +
        ('error' in t ? '  ' + t.error : num(t.days!, t.days! < 3 ? 2 : 1) + '   ' + num(t.deltaV!, 0) + '   ' + num(t.fuelKg! / 1000, 2)),
    );
}
