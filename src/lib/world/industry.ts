import { productionLines } from '../economy/production';
import { GOODS, shortage, transponders, type Good } from '../economy/traffic';
import { portId } from './fleet';
import { cargoPlan, marketsFor, type TradeSave, type Trip } from './trading';

const roster = transponders();

export interface FreightFlow {
  ship: number;
  owner?: string;
  good: Good;
  tonnes: number;
  plan: Pick<Trip, 'from' | 'to' | 'arrival'>;
  outpost?: string;
}

// Only cargo actually underway belongs on the map. A manually flown
// load is visible but does not close demand until its captain sells it.
export function industryReport(save: TradeSave) {
  const flows: FreightFlow[] = save.routes.map((r) => ({ ship: r.id, good: r.good, tonnes: r.tonnes, plan: r.plan }));
  for (const [i, s] of save.fleet.entries()) {
    const plan = cargoPlan(s);
    if (plan)
      for (const load of s.cargo)
        flows.push({
          ship: roster.length + 1 + i,
          owner: s.id,
          good: load.good,
          tonnes: load.tonnes,
          plan,
          outpost: s.shuttle?.site,
        });
  }
  flows.sort((a, b) => a.plan.arrival - b.plan.arrival);
  const stations = marketsFor(save).map((bins, index) => {
    const id = portId(index);
    const lines = productionLines(index, bins);
    const deficits = bins
      .filter((b) => b.rate < 0 && shortage(b) > 0)
      .map((b) => ({ ...b, needed: shortage(b) }))
      .sort((a, b) => b.needed - a.needed);
    const yard = save.yards.find((y) => y.port === id);
    return { id, index, bins, lines, deficits, yard };
  });
  const goods = GOODS.map((good) => {
    const daily = stations
      .flatMap((s) => s.lines)
      .reduce((sum, l) => sum + (l.bin.good === good && l.status === 'running' ? l.output * 4 : 0), 0);
    const needed = stations.reduce((sum, s) => sum + (s.deficits.find((d) => d.good === good)?.needed ?? 0), 0);
    return { good, daily, needed };
  });
  return { stations, flows, goods };
}
export type IndustryReport = ReturnType<typeof industryReport>;
export type StationReport = IndustryReport['stations'][number];
export type IndustryFilter = Good | 'All';
