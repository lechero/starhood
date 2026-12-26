import { SECONDS_PER_DAY as DAY } from '../astro/constants';
import type { Wing } from './aurora/grid';
import {
  componentIds,
  componentWorks,
  fighterIds,
  fighterWorks,
  isFighter,
  wingStands,
  type FighterComponent,
} from './ship-assembly';
import {
  awaiting,
  beltFields,
  forecast,
  holding,
  materialIds,
  maxTier,
  mostOf,
  pending,
  quote,
  recipes,
  refits,
  type Bill,
  type Craft,
  type Industry,
  type Material,
  type RecipeId,
  type Refit,
  type WorkId,
} from './ship-industry';
import { siteOf } from './ship-sites';

// Her economy read as one chain: what comes in, what lies in the bunkers,
// what the bays make of it and what that is for. Nothing here changes
// anything. The rules are in ship-industry and ship-assembly.

/** Everything the bays make that is counted aboard, by what it is for. */
export const outputs: { group: string; ids: WorkId[] }[] = [
  { group: 'Air wing', ids: fighterIds },
  { group: 'Munitions', ids: ['missiles', 'torpedoes', 'sabot', 'nuclear', 'mines'] },
  { group: 'Craft and bays', ids: ['pickets', 'drones', 'scout', 'harvester', 'fabricator'] },
];

/** One harvester bringing material home. */
export type Inflow = { from: string; material: Material; kg: number; repeat: boolean; daily: number; home: number };
type Run = { craft: Craft; kg?: number; repeat?: boolean; depart: number; leg: number; work: number };
export function inflows(s: Industry, epoch: number): Inflow[] {
  const fields = beltFields(epoch);
  const flow = (run: Run, from: string, material: Material): Inflow => {
    const total = 2 * run.leg + run.work;
    const repeat = !!run.repeat;
    return {
      from,
      material,
      kg: run.kg!,
      repeat,
      // Only a standing order keeps coming.
      daily: repeat ? (run.kg! * DAY) / total : 0,
      home: run.depart + total,
    };
  };
  return [
    ...s.sorties
      .filter((run) => run.kg)
      .map((run) => flow(run, fields[run.field].name + ' field', fields[run.field].deposits[run.deposit!].material)),
    ...s.local.runs
      .filter((run) => run.kg)
      .map((run) => {
        const site = siteOf(run.site)!;
        return flow(run, site.name, site.material);
      }),
  ].sort((a, b) => a.home - b.home);
}

export type Flow = {
  stock: number;
  /** On its way home now. */
  inbound: number;
  /** What the standing orders bring in a day. */
  daily: number;
  /** Paid already, for jobs in the queue and in the bays. */
  working: number;
};
/** Where each material stands. */
export function materialFlow(s: Industry, epoch: number): Record<Material, Flow> {
  const flows = Object.fromEntries(
    materialIds.map((id) => [id, { stock: s.stores[id], inbound: 0, daily: 0, working: 0 }]),
  ) as Record<Material, Flow>;
  for (const run of inflows(s, epoch)) {
    flows[run.material].inbound += run.kg;
    flows[run.material].daily += run.daily;
  }
  const seen: Partial<Record<RecipeId, number>> = {};
  for (const id of [...s.bays.map((bay) => bay?.recipe), ...s.queue]) {
    if (!id) continue;
    const ahead = seen[id] ?? 0;
    seen[id] = ahead + 1;
    // Each tier of a refit was dearer than the last.
    const times = refits.some((refit) => refit === id) ? Math.min(maxTier, s.tiers[id as Refit] + ahead + 1) : 1;
    for (const [material, amount] of Object.entries(recipes[id].cost) as [Material, number][])
      flows[material].working += amount * times;
  }
  return flows;
}

/** Everything a recipe draws on: raw material, and the components in between. */
export function chainOf(id: WorkId): { materials: Set<Material>; components: Set<FighterComponent> } {
  const components = new Set(componentIds.filter((part) => recipes[id].needs?.[part]));
  const bills = [recipes[id].cost, ...[...components].map((part): Bill => componentWorks[part].cost)];
  return { materials: new Set(materialIds.filter((m) => bills.some((bill) => bill[m]))), components };
}

export type Lack = {
  material: Material;
  kg: number;
  /** Seconds until the standing orders have brought it, or nothing if none does. */
  wait?: number;
};
/** What the bunkers lack for so many of a recipe, and how long that would take to come in. */
export function lacking(s: Industry, epoch: number, id: RecipeId, times = 1): Lack[] {
  const { cost } = quote(s, id, times);
  const flows = materialFlow(s, epoch);
  return materialIds.flatMap((material) => {
    const amount = (cost[material] ?? 0) - s.stores[material];
    if (amount <= 0) return [];
    const { daily } = flows[material];
    return [{ material, kg: amount, wait: daily ? (amount / daily) * DAY : undefined }];
  });
}

const plural = (name: string, count: number) => count + ' ' + name + (count === 1 || name.endsWith('i') ? '' : 's');
const list = (words: string[]) =>
  words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);

export type Outlook = { text: string; tone: 'good' | 'short' | 'stopped'; pick?: WorkId };
/** The one thing about her economy that wants attention first. */
export function outlook(s: Industry, wing: Wing, hold?: string): Outlook {
  if (hold) return { text: 'Bays standing idle. ' + hold, tone: 'stopped' };
  const { stuck } = forecast(s);
  const fighter = stuck.find(isFighter);
  if (fighter) {
    // What the bays still have in hand will be in the racks by then.
    const gone = componentIds.filter(
      (part) => s.components[part] + pending(s, part) < stuck.reduce((n, id) => n + (recipes[id].needs?.[part] ?? 0), 0),
    );
    const parts = gone.length ? gone : awaiting(s, fighter);
    return {
      text:
        plural(fighterWorks[fighter].name, stuck.filter((id) => id === fighter).length) +
        ' on order, and no bay making the ' +
        list(parts.map((part) => componentWorks[part].name.toLowerCase())) +
        '.',
      tone: 'stopped',
      pick: parts[0] ?? fighter,
    };
  }
  const wants: { id: WorkId; full: number; name: string; whole: string }[] = [
    { id: wing, full: wingStands[wing], name: fighterWorks[wing].name, whole: 'a full wing' },
    { id: 'missiles', full: holding(s, 'missiles').most, name: 'missile', whole: 'full magazines' },
    { id: 'torpedoes', full: holding(s, 'torpedoes').most, name: 'torpedo', whole: 'full magazines' },
  ];
  let ordered = false;
  for (const { id, full, name, whole } of wants) {
    const { have, adds } = holding(s, id);
    const coming = pending(s, id) * adds;
    ordered ||= coming > 0;
    const gap = full - have - coming;
    if (gap <= 0) continue;
    const { count, issue } = mostOf(s, id);
    const units = name === 'torpedo' ? gap + (gap === 1 ? ' torpedo' : ' torpedoes') : plural(name, gap);
    const say = units + ' short of ' + whole + '. ';
    if (count * adds >= gap) return { text: say + 'The bunkers can cover it.', tone: 'short', pick: id };
    if (issue === 'Queue full') return { text: say + 'The queue is full.', tone: 'short', pick: id };
    return {
      text: say + (count ? 'Material aboard for ' + count * adds + ', then short' : 'Short') + issue.slice(5) + '.',
      tone: count ? 'short' : 'stopped',
      pick: id,
    };
  }
  return ordered
    ? { text: 'Everything she is short of is on order.', tone: 'good' }
    : { text: 'Full wing and full magazines. The bays are free for spares, craft and refits.', tone: 'good' };
}
