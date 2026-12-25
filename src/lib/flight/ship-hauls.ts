import * as v from 'valibot';
import { random, pick } from '../world/random';
import type { Fleet } from './ship-dispatch';
import { driveSpeed, recordEntry, transferSpeed } from './ship-economy';
import { away, capacity as petrelPods, podKg } from './ship-freight';
import { goodsOf, lightersAt, needsOf } from './ship-holdings';
import { materialIds, materials, shift, type Industry, type Material } from './ship-industry';
import { facilitiesFor, facilityKey, stationOf, type Port } from './ship-stations';

// Local cargo jobs: loads to move between the stations of one world, each
// worked by the craft given to it. Any number run at once, as long as there
// are craft to fly them. They keep the wall clock, as the markets do, so
// running the voyage fast does not move a single pod.

export const haulLines = 6;
// The last lines of the board want material out of Aurora's own bunkers.
const orderLines = 2;
// How many market shifts a posting stands before its line changes it.
const standing = 3;
const key = v.pipe(
  v.string(),
  v.check((id) => !!stationOf(id)),
);
const amount = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const terms = v.object({
  // Where the load is. Material orders come out of Aurora.
  from: v.optional(key),
  to: key,
  goods: v.pipe(v.string(), v.maxLength(40)),
  material: v.optional(v.picklist(materialIds)),
  pods: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(24)),
  pay: amount,
});
export type HaulTerms = v.InferOutput<typeof terms>;
const lineId = v.pipe(v.string(), v.regex(/^[a-z]+\/\d$/));
const run = v.pipe(
  v.object({
    id: lineId,
    terms,
    crew: v.pipe(v.array(v.pipe(v.string(), v.maxLength(60))), v.minLength(1), v.maxLength(8)),
    // Round trips of the busiest craft, and what the charter takes.
    trips: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(24)),
    fee: amount,
    start: amount,
    end: amount,
  }),
  v.check((r) => r.end > r.start && r.fee <= r.terms.pay),
);
export type Haul = v.InferOutput<typeof run>;
export const haulageSchema = v.object({
  runs: v.pipe(v.array(run), v.maxLength(24)),
  // Jobs done on each line. The next posting follows from the count.
  done: v.record(lineId, amount),
  // The posting of each material line that is already met.
  met: v.record(lineId, amount),
});
export type Haulage = v.InferOutput<typeof haulageSchema>;
export const openHaulage = (): Haulage => ({ runs: [], done: {}, met: {} });

// Credits a kilogram for material a station asked for.
export const materialBids: Record<Material, number> = { ice: 2, basalt: 3, hydrate: 4, metal: 6, pgm: 30 };

export type HaulOffer = { id: string; terms: HaulTerms };
export const worldOf = (id: string) => id.split('/')[0];
const lineOf = (id: string) => Number(id.split('/')[1]);
/** A line that wants material out of Aurora's bunkers. */
export const isOrder = (id: string) => lineOf(id) >= haulLines - orderLines;
const period = (line: number, turn: number) => Math.floor((turn + line) / standing);
/** What stands on one line of a world's board. The same flight and shift
 * always post the same job, so looking again never rolls a better one. */
export function haulOffer(world: string, line: number, haulage: Haulage, turn: number): HaulOffer | undefined {
  const id = world + '/' + line;
  const now = period(line, turn);
  const wanted = line >= haulLines - orderLines;
  if (haulage.runs.some((r) => r.id === id) || (wanted && haulage.met[id] === now)) return;
  const roll = random('haul/' + id + '/' + now + '/' + (haulage.done[id] ?? 0));
  const ports = facilitiesFor(world);
  const to = pick(roll, ports);
  if (wanted) {
    const material = pick(roll, needsOf(to));
    // Platinum group is asked for by the pod. Everything else comes in bulk.
    const pods = material === 'pgm' ? 1 : 2 + Math.floor(roll() * 5);
    const pay = Math.round((pods * podKg * materialBids[material] + 100 + 15 * pods) / 10) * 10;
    return { id, terms: { to: facilityKey(to), goods: materials[material].name, material, pods, pay } };
  }
  const from = pick(
    roll,
    ports.filter((port) => port !== to),
  );
  const pods = pick(roll, [2, 3, 4, 6, 8, 12]);
  const pay = Math.round((120 + 35 * pods + 25 * hops(from, to) + 40 * roll()) / 10) * 10;
  return { id, terms: { from: facilityKey(from), to: facilityKey(to), goods: goodsOf(from), pods, pay } };
}
export function haulBoard(world: string, haulage: Haulage, turn: number) {
  return Array.from({ length: haulLines }, (_, line) => haulOffer(world, line, haulage, turn)).filter((o) => !!o);
}

// How far apart two stations lie, in berths of the ring. The outer sites and
// the yard drift against it, so they are charged at a flat rate.
function hops(from: Port | undefined, to: Port) {
  if (!from) return 2;
  const numbered = (port: Port) => port.slot !== null && port.slot < 8;
  if (!numbered(from) || !numbered(to)) return 3;
  const apart = Math.abs(from.slot! - to.slot!);
  return Math.min(apart, 8 - apart);
}

// ── Craft ───────────────────────────────────────────────────────────────
export type HaulCraft = {
  id: string;
  name: string;
  kind: 'petrel' | 'lighter' | 'charter';
  pods: number;
  speed: number;
  handling: number;
  // The share of the pay it keeps.
  cut: number;
  // The job it is on, or why it cannot take one.
  run?: Haul;
  busy?: string;
};
export const charterId = (world: string) => 'charter/' + world;
/** Every craft that can work a world's cargo jobs, free or not. */
export function haulCraft(fleet: Fleet, world: string): HaulCraft[] {
  const { upgrades, holdings } = fleet.exchange;
  const at = (id: string) => fleet.haulage.runs.find((r) => r.crew.includes(id));
  const petrels = ([0, 1] as const).map((n): HaulCraft => {
    const id = 'petrel/' + n,
      f = fleet.shuttles[n],
      onJob = at(id);
    return {
      id,
      name: 'Petrel 0' + (n + 1),
      kind: 'petrel',
      pods: petrelPods,
      speed: driveSpeed(upgrades[`drive${n}`]),
      handling: transferSpeed(upgrades[`handler${n}`]),
      cut: 0,
      run: onJob,
      busy: onJob ? 'On a job' : away(f) ? 'Trading' : f.cargo ? 'Has cargo aboard' : undefined,
    };
  });
  const lighters = lightersAt(holdings, world).map(({ id, name }): HaulCraft => {
    const onJob = at(id);
    return {
      id,
      name,
      kind: 'lighter',
      pods: 6,
      speed: 0.9,
      handling: 1,
      cut: 0,
      run: onJob,
      busy: onJob && 'On a job',
    };
  });
  const id = charterId(world),
    hired = at(id);
  return [
    ...petrels,
    ...lighters,
    {
      id,
      name: 'Charter lighter',
      kind: 'charter',
      pods: 6,
      speed: 0.8,
      handling: 1,
      cut: 0.35,
      run: hired,
      busy: hired && 'On a job',
    },
  ];
}

// Seconds of the wall clock at stock speed.
const APPROACH = 9,
  LEG = 11,
  HOP = 5,
  POD = 2;
const crossing = (t: HaulTerms) => LEG + HOP * hops(t.from ? stationOf(t.from) : undefined, stationOf(t.to)!);
export type HaulPlan = { seconds: number; trips: number[]; busiest: number; fee: number; net: number };
/** Share a load between the craft given to it, trip by trip, so that the
 * last of them is home as soon as can be. */
export function planHaul(t: HaulTerms, crew: readonly HaulCraft[]): HaulPlan | undefined {
  if (!crew.length) return;
  const carry = crossing(t);
  const clock = crew.map((c) => APPROACH / c.speed);
  const trips = crew.map(() => 0),
    moved = crew.map(() => 0);
  const after = (i: number, pods: number) => {
    const c = crew[i];
    return clock[i] + ((trips[i] ? 2 : 1) * carry) / c.speed + (2 * POD * pods) / c.handling;
  };
  for (let left = t.pods; left > 0;) {
    let best = 0;
    for (let i = 1; i < crew.length; i++)
      if (after(i, Math.min(crew[i].pods, left)) < after(best, Math.min(crew[best].pods, left))) best = i;
    const pods = Math.min(crew[best].pods, left);
    clock[best] = after(best, pods);
    trips[best]++;
    moved[best] += pods;
    left -= pods;
  }
  const seconds = Math.ceil(Math.max(...clock.map((at, i) => (trips[i] ? at + APPROACH / crew[i].speed : 0))));
  const fee = Math.round(crew.reduce((sum, c, i) => sum + (c.cut * t.pay * moved[i]) / t.pods, 0));
  return { seconds, trips, busiest: Math.max(...trips), fee, net: t.pay - fee };
}

export type HaulOrder = { offer: HaulOffer; crew: string[] };
type Books = { fleet: Fleet; industry: Industry };
/** Why a job cannot be sent out with this crew. */
export function haulIssue({ fleet, industry }: Books, { offer, crew }: HaulOrder): string | undefined {
  const world = worldOf(offer.id);
  const posted = haulOffer(world, lineOf(offer.id), fleet.haulage, fleet.exchange.shift);
  if (!posted || JSON.stringify(posted.terms) !== JSON.stringify(offer.terms)) return 'This posting has changed';
  if (!crew.length) return 'Choose a craft';
  const craft = haulCraft(fleet, world);
  for (const id of crew) {
    const found = craft.find((c) => c.id === id);
    if (!found) return 'That craft is not here';
    if (found.busy) return found.name + ' is busy';
  }
  const { material, pods } = offer.terms;
  if (material && industry.stores[material] < pods * podKg)
    return 'Aurora has ' + industry.stores[material].toLocaleString('en-US') + ' kg of ' + pods * podKg + ' kg';
}

// A Petrel on a job is marked, so nothing else orders it out and Aurora does
// not leave without it.
function mark(fleet: Fleet): Fleet {
  const [a, b] = ([0, 1] as const).map((n) => {
    const haul = fleet.haulage.runs.some((r) => r.crew.includes('petrel/' + n)) || undefined;
    const f = fleet.shuttles[n];
    return f.haul === haul ? f : { ...f, haul };
  });
  return a === fleet.shuttles[0] && b === fleet.shuttles[1] ? fleet : { ...fleet, shuttles: [a, b] };
}
/** The marks follow the jobs, whatever a save says of them. */
export const alignHauls = mark;

export function sendHaul(books: Books, order: HaulOrder, now: number): Books | undefined {
  if (haulIssue(books, order) || !Number.isSafeInteger(now) || now < 0) return;
  const { fleet, industry } = books;
  const { offer } = order;
  const craft = haulCraft(fleet, worldOf(offer.id)).filter((c) => order.crew.includes(c.id));
  const plan = planHaul(offer.terms, craft)!;
  // A craft the load has no use for stays free.
  const crew = craft.filter((_, i) => plan.trips[i]).map((c) => c.id);
  const haul: Haul = {
    id: offer.id,
    terms: offer.terms,
    crew,
    trips: plan.busiest,
    fee: plan.fee,
    start: now,
    end: now + 1000 * plan.seconds,
  };
  const { material, pods } = offer.terms;
  const { haulage, exchange } = fleet;
  // An order for material is met once. The line asks again when its posting changes.
  const met = material ? { ...haulage.met, [offer.id]: period(lineOf(offer.id), exchange.shift) } : haulage.met;
  return {
    industry: material ? shift(industry, material, -pods * podKg) : industry,
    fleet: mark({ ...fleet, haulage: { ...haulage, met, runs: [...haulage.runs, haul] } }),
  };
}

/** Call a job off. The craft are free, nothing is paid, and Aurora has her
 * material back if the bunkers can still take it. */
export function dropHaul({ fleet, industry }: Books, id: string): Books | undefined {
  const haul = fleet.haulage.runs.find((r) => r.id === id);
  if (!haul) return;
  const { material, pods } = haul.terms;
  const back = material ? shift(industry, material, pods * podKg) : industry;
  if (material && back === industry) return;
  const runs = fleet.haulage.runs.filter((r) => r !== haul);
  const { [id]: _, ...met } = fleet.haulage.met;
  return { industry: back, fleet: mark({ ...fleet, haulage: { ...fleet.haulage, runs, met } }) };
}

/** Pay every job that is done by now, in the order they finished. */
export function settleHauls(fleet: Fleet, now: number): Fleet {
  const due = fleet.haulage.runs.filter((r) => r.end <= now).sort((a, b) => a.end - b.end);
  if (!due.length) return fleet;
  let { exchange } = fleet;
  const done = { ...fleet.haulage.done };
  for (const { id, terms: t, fee } of due) {
    const net = t.pay - fee;
    exchange = recordEntry(
      { ...exchange, rewards: exchange.rewards + net },
      { kind: 'Haul', text: t.goods + ' · ' + t.pods * podKg + ' kg to ' + stationOf(t.to)!.name, change: net },
    );
    done[id] = (done[id] ?? 0) + 1;
  }
  const runs = fleet.haulage.runs.filter((r) => !due.includes(r));
  return mark({ ...fleet, exchange, haulage: { ...fleet.haulage, runs, done } });
}

export type HaulPhase = 'Outbound' | 'Loading' | 'Carrying' | 'Unloading' | 'Returning' | 'Homing';
/** Where the busiest craft of a job is: what it is at, and how far it is from
 * the pick-up (0) to the drop (1). */
export function haulFix(haul: Haul, now: number): { phase: HaulPhase; at: number; progress: number; left: number } {
  const span = haul.end - haul.start;
  const progress = Math.max(0, Math.min(1, (now - haul.start) / span));
  const left = Math.max(0, Math.ceil((haul.end - now) / 1000));
  const carry = crossing(haul.terms);
  const handle = (POD * haul.terms.pods) / haul.trips;
  const total = 2 * APPROACH + haul.trips * (carry + 2 * handle) + (haul.trips - 1) * carry;
  const steps: [HaulPhase, number, number, number][] = [['Outbound', APPROACH, 0, 0]];
  for (let i = 0; i < haul.trips; i++) {
    if (i) steps.push(['Returning', carry, 1, 0]);
    steps.push(['Loading', handle, 0, 0], ['Carrying', carry, 0, 1], ['Unloading', handle, 1, 1]);
  }
  let t = progress * total;
  for (const [phase, length, from, to] of steps) {
    if (t < length) return { phase, at: from + ((to - from) * t) / length, progress, left };
    t -= length;
  }
  return { phase: 'Homing', at: 1, progress, left };
}
