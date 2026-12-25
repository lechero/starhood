// Fights fits of equal cost on the same hull against each other and prints who
// wins. Run it after a change to a part's figures:
//   node --import tsx scripts/balance.ts [fights for each pair]
//
// There are far more fits than can all meet, so it takes a sample and lets the
// weaker half drop out, round after round. The last ones are the contenders: they
// meet a few hundred times each, and the table is theirs. The first round is
// printed too, because a good fit always looks better among poor ones.
import { classShip } from '../src/lib/fitting/class-frames';
import { loose, partById } from '../src/lib/fitting/components';
import { LONGEST, duel } from '../src/lib/fitting/duel';
import { faults, mates, type Loadout } from '../src/lib/fitting/hardpoints';
import { forSale, priceOf } from '../src/lib/fitting/recipes';
import type { Class } from '../src/lib/flight/registry';
import { pick, random } from '../src/lib/world/random';

const FIGHTS = Number(process.argv[2] ?? 200);
/** A hull, and what a captain may spend on her, give or take a twentieth. */
const hulls: [Class, number][] = [
  ['Frigate', 16_000],
  ['Courier', 14_000],
];
const SAMPLE = 384,
  CONTENDERS = 24;
/** Both see each other at this many kilometers, bow to bow. */
const START = 10_000;

type Fit = { loadout: Loadout; added: string[]; price: number; score: number; met: number };
const rate = (f: Fit) => f.score / f.met;
const percent = (n: number) => `${Math.round(100 * n)}%`;

for (const [hull, budget] of hulls) {
  const ship = classShip(hull);
  const roll = random(`fits:${hull}`);
  // Only parts that count in a fight, and those that feed or cool them.
  const useful = loose.filter((p) => forSale(p.id) && (p.rating > 0 || p.power < 0 || p.heat < 0));
  const built = Object.values(ship.standard.fit);
  const free = ship.frame.hardpoints.filter((p) => !p.builtIn);
  const offers = free.map((p) => ({ mount: p.id, parts: useful.filter((part) => mates(ship.frame, p, part) === '') }));

  const fits = new Map<string, Fit>();
  for (let tries = 0; fits.size < SAMPLE && tries < 2e6; tries++) {
    const fit = { ...ship.standard.fit };
    for (const { mount, parts } of offers) if (roll() > 0.25) fit[mount] = pick(roll, parts).id;
    // A part she was built with costs nothing, on whichever mount it is now.
    const own = [...built];
    const added = Object.values(fit).filter((id) => {
      const at = own.indexOf(id);
      if (at >= 0) own.splice(at, 1);
      return at < 0;
    });
    const price = added.reduce((sum, id) => sum + priceOf(id), 0);
    if (Math.abs(price - budget) > budget / 20 || faults(ship.frame, { fit }, partById).length) continue;
    // The same guns on other mounts are the same fit for this table.
    fits.set(added.sort().join(), { loadout: { fit }, added, price, score: 0, met: 0 });
  }

  // Fights that nobody won inside the time. Hull left decides those, so many of them make a weak table.
  let long = 0;
  const meet = (a: Fit, b: Fit, times: number) => {
    for (let n = 0; n < times; n++) {
      // Each takes the first place half of the time.
      const [x, y] = n % 2 ? [b, a] : [a, b];
      const { winner, seconds } = duel(
        [
          { ship, loadout: x.loadout },
          { ship, loadout: y.loadout },
        ],
        START,
        `${hull}:${x.added}:${y.added}:${n}`,
      );
      x.score += winner === 0 ? 1 : winner === null ? 0.5 : 0;
      y.score += winner === 1 ? 1 : winner === null ? 0.5 : 0;
      long += +(seconds === LONGEST);
      x.met++;
      y.met++;
    }
  };
  const everyone = (list: Fit[], times: number) => {
    for (const f of list) f.score = f.met = 0;
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) meet(a, b, times);
    return list.sort((a, b) => rate(b) - rate(a));
  };

  let pool = everyone([...fits.values()], 2);
  const first = rate(pool[0]);
  while (pool.length > CONTENDERS) pool = everyone(pool.slice(0, Math.max(CONTENDERS, pool.length / 2)), 4);
  long = 0;
  everyone(pool, FIGHTS);

  const share = new Map<string, number>();
  for (const f of pool) for (const id of new Set(f.added)) share.set(id, (share.get(id) ?? 0) + 1 / pool.length);
  const shares = [...share].sort((a, b) => b[1] - a[1]);

  console.log(`\n### ${hull}, ${budget.toLocaleString('en-US')} credits of parts\n`);
  console.log(`${fits.size} fits, ${pool.length} contenders, ${FIGHTS} fights for each pair.\n`);
  console.log('| Wins | Price | Parts added |\n| ---: | ---: | --- |');
  for (const f of pool)
    console.log(
      `| ${percent(rate(f))} | ${f.price.toLocaleString('en-US')} | ${f.added.map((id) => partById(id)!.name).join(', ')} |`,
    );
  console.log(`\nBest fit: ${percent(rate(pool[0]))} among the contenders, ${percent(first)} in the first round.`);
  console.log(`Ran out of time: ${percent(long / ((FIGHTS * pool.length * (pool.length - 1)) / 2))} of the fights.`);
  console.log(
    `Most used: ${shares
      .slice(0, 5)
      .map(([id, n]) => `${partById(id)!.name} ${percent(n)}`)
      .join(', ')}.`,
  );
}
