// What the local forces report of the raiders, world by world, and what else
// there is to do at a world while a hunt goes on. The harbour's roster says
// who is there: the raiders at their havens, the cutter on the beat and the
// freighters they are after. lib/vessel/raid-report.ts makes the report of
// it, and lib/flight/ship-hunts.ts keeps the contracts.
import type { Fleet } from '../lib/flight/ship-dispatch';
import { haulBoard } from '../lib/flight/ship-hauls';
import { dividendOf } from '../lib/flight/ship-holdings';
import { lyingLow, quietUntil } from '../lib/flight/ship-hunts';
import { materials, siteHaul, siteProven, type Industry } from '../lib/flight/ship-industry';
import { localSites } from '../lib/flight/ship-sites';
import { facilitiesFor, stationOf } from '../lib/flight/ship-stations';
import { raidReport, type RaidReport } from '../lib/vessel/raid-report';
import { harbour, type HarbourClock } from './harbour';
import type { DeckStatus } from './ship-ports';

type Sky = Pick<DeckStatus, 'bodies'> & HarbourClock;

// One report for every world the raiders keep a haven at, the same world
// always in the same place. A world whose crews were all brought in still
// reports: nobody at large, and when its haven will be worked again.
export function raidReports(s: Sky, fleet: Pick<Fleet, 'exchange' | 'hunts'>): RaidReport[] {
  const port = harbour(s);
  const now = s.state.elapsed;
  const runners = port.schedule.runners;
  const worlds = [...new Set(runners.filter((runner) => runner.kind === 'pirate').map((runner) => runner.home[0]))];
  return worlds.flatMap((world) => {
    const name = s.bodies.find(({ body }) => body.id === world)?.body.name;
    if (!name) return [];
    const crews = runners.filter((runner) => runner.kind === 'pirate' && runner.home[0] === world);
    const calling = (kind: string) => [
      ...new Set(runners.filter((runner) => runner.kind === kind && world in runner.calls).map((runner) => runner.name)),
    ];
    return [
      raidReport({
        world,
        name,
        haven: port.place(crews[0].home[1])?.name,
        raiders: crews
          .filter((runner) => !lyingLow(fleet.hunts, runner.id, now))
          .map((runner) => ({
            id: runner.id,
            name: runner.name,
            hulls: runner.count ?? 1,
            doing: port.sightings.find((seen) => seen.id === runner.id)?.label ?? 'Lying up',
          })),
        cutters: calling('police'),
        shipping: calling('freighter'),
        holdings: fleet.exchange.holdings,
        quiet: quietUntil(
          fleet.hunts,
          crews.map((runner) => runner.id),
          now,
        ),
      }),
    ];
  });
}

// What a world offers a ship that lies there: ground to work, cargo to move
// and stations to buy into. The Economy board does the work. This is what a
// contract says of it, so a captain can see what the trip is worth.
export function worldWork(world: string, industry: Industry, fleet: Pick<Fleet, 'exchange' | 'haulage'>, elapsed: number) {
  const sites = localSites(world).map((site) => {
    const proven = siteProven(industry, site);
    return {
      id: site.id,
      name: site.name,
      proven,
      material: proven ? materials[site.material].name : undefined,
      color: proven ? materials[site.material].color : undefined,
      // Kilograms a harvester brings home from one run, once the ground is proven.
      haul: proven ? siteHaul(industry, site, elapsed) : 0,
    };
  });
  const jobs = haulBoard(world, fleet.haulage, fleet.exchange.shift);
  const held = Object.entries(fleet.exchange.holdings).filter(
    ([key, holding]) => stationOf(key)?.id === world && holding.share > 0,
  );
  return {
    sites,
    jobs: {
      count: jobs.length,
      best: Math.max(0, ...jobs.map((job) => job.terms.pay)),
      pay: jobs.reduce((sum, job) => sum + job.terms.pay, 0),
      out: fleet.haulage.runs.filter((run) => run.id.startsWith(world + '/')).length,
    },
    stations: {
      count: facilitiesFor(world).length,
      held: held.length,
      dividends: held.reduce((sum, [key, holding]) => sum + dividendOf(key, holding), 0),
    },
    craftOut: industry.local.runs.filter((run) => run.site.startsWith(world + '/')).length,
  };
}
export type WorldWork = ReturnType<typeof worldWork>;
