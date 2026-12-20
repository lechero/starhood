import * as v from 'valibot';
import { livingSol } from '../world/system';
import { beltSite, mines, shipSite } from './ship-belt';
import {
  type Freight,
  type Market,
  type Source,
  type TradeRoute,
  podKg,
  sources,
  suppliers,
  claimFor,
} from './ship-freight';
import { type Fleet, inventory, freeSlots } from './ship-dispatch';
import { recordEntry, type Exchange } from './ship-economy';
import { cycleAt, incident, localHub, rescued, type Hub } from './ship-traffic';

export const jobKinds = ['supply', 'courier', 'circuit', 'mining', 'charter'] as const;
type PostingKind = (typeof jobKinds)[number];
export type JobKind = PostingKind | 'distress';
const worlds = livingSol.bodies.filter(shipSite).map((b) => b.id);
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const issuer = v.object({
  id: v.picklist(worlds),
  slot: v.nullable(v.pipe(count, v.maxValue(13))),
});
export type Issuer = v.InferOutput<typeof issuer>;
type FreightStep = { kind: 'trade' | 'collect' | 'deliver'; source: Source; port: Market; pods: number; world: string };
export type Objective = { kind: 'dock'; world: string } | { kind: 'mine'; world: string; kg: number } | FreightStep;
export type Offer = { issuer: Issuer; kind: JobKind; revision: number; steps: Objective[]; reward: number };

const key = (port: Issuer, kind: JobKind) => [port.id, port.slot ?? 'yard', kind].join('/');
const dock = (world: string): Objective => ({ kind: 'dock', world });

// Commissions are deterministic per issuing berth. Only settling that posting
// rotates it, so browsing other ports or restoring a flight can't reroll it.
export function offerFor(port: Issuer, kind: PostingKind, revision: number): Offer {
  const { id } = port;
  const seed = (port.slot === null ? 0 : port.slot + 1) + revision;
  const market = localHub(id)?.port ?? 'gateway';
  const base = seed % 2 ? 'shackleton' : 'tranquility';
  const pods = 2 + (seed % 3);
  const steps: Objective[] = [];
  let reward: number;
  switch (kind) {
    case 'charter': {
      // Service the outbound terminal, then carry its orders to the next
      // market and arrange a second shipment on arrival.
      // Outlying stations trade through Gateway first, so their second
      // shipment goes to a different market too.
      const target = market === 'gateway' ? (seed % 2 ? 'mars' : 'moon') : 'earth';
      const source = sources.find((s) => claimFor(s)?.id === id) ?? sources[(seed + 2) % sources.length];
      steps.push({ kind: 'trade', world: id, source, port: market, pods }, dock(target), {
        kind: 'trade',
        world: target,
        source: base,
        port: localHub(target)!.port,
        pods: 2,
      });
      reward = (target === 'mars' || id === 'mars' ? 4500 : 2400) + 200 * pods;
      break;
    }
    case 'supply': {
      const source = sources.find((s) => claimFor(s)?.id === id) ?? base;
      steps.push({ kind: 'trade', world: id, source, port: market, pods });
      reward = 250 + 125 * pods;
      break;
    }
    case 'courier': {
      const target =
        id === 'earth' ? ['moon', 'mars', 'venus'][seed % 3] : id === 'moon' || seed % 2 ? 'earth' : 'moon';
      steps.push(dock(target));
      reward = (id === 'earth' && target === 'moon') || id === 'moon' ? 1200 : 3600;
      break;
    }
    case 'circuit': {
      const buyer = id === 'mars' ? 'ares' : 'gateway';
      const source = seed % 2 ? 'tranquility' : 'shackleton';
      if (id !== 'moon') steps.push(dock('moon'));
      steps.push({ kind: 'collect', world: 'moon', source, port: buyer, pods });
      const world = buyer === 'ares' ? 'mars' : 'earth';
      steps.push(dock(world), { kind: 'deliver', world, source, port: buyer, pods });
      reward = 1600 * (steps.length - 1) + pods * 250;
      break;
    }
    case 'mining': {
      const mine = beltSite(id) ?? mines[seed % mines.length];
      if (mine.id !== id) steps.push(dock(mine.id));
      steps.push({ kind: 'mine', world: mine.id, kg: pods * podKg });
      reward = (mine.id === id ? 600 : 4200) + mine.bid * pods * 25;
      break;
    }
  }
  return { issuer: { id, slot: port.slot }, kind, revision, steps, reward: reward + (seed % 8) * 25 };
}

function relief(hub: Hub, cycle: number): Offer {
  const { world, port, slot } = hub;
  const { source, pods, reward } = incident(port, cycle);
  return {
    issuer: { id: world, slot },
    kind: 'distress',
    revision: cycle,
    reward,
    steps: [{ kind: 'trade', world, source, pods, port }],
  };
}

export function distressCall(world: string, exchange: Exchange) {
  const hub = localHub(world);
  if (hub && !rescued(exchange, hub.port)) return relief(hub, cycleAt(exchange));
}

const progress = v.pipe(
  v.object({
    issuer,
    kind: v.picklist([...jobKinds, 'distress']),
    step: count,
    amount: count,
    cycle: v.optional(count),
  }),
  v.check((a) =>
    a.kind === 'distress'
      ? a.cycle !== undefined && localHub(a.issuer.id)?.slot === a.issuer.slot
      : a.cycle === undefined,
  ),
);
export type Assignment = v.InferOutput<typeof progress>;
const ledger = v.object({
  active: v.optional(progress),
  completed: v.record(
    v.pipe(v.string(), v.regex(/^[a-z]+\/(yard|[0-9]|1[0-3])\/(supply|courier|circuit|mining|charter|distress)$/)),
    count,
  ),
});
export type Jobs = v.InferOutput<typeof ledger>;
export const emptyJobs = (): Jobs => ({ completed: {} });
export function posting(jobs: Jobs, port: Issuer, kind: PostingKind) {
  return offerFor(port, kind, jobs.completed[key(port, kind)] ?? 0);
}
export function assignment(jobs: Jobs) {
  const a = jobs.active;
  if (!a) return;
  const offer = a.kind === 'distress' ? relief(localHub(a.issuer.id)!, a.cycle!) : posting(jobs, a.issuer, a.kind);
  return { ...offer, step: a.step, amount: a.amount, next: offer.steps[a.step] as Objective | undefined };
}
export function required(step: Objective) {
  return step.kind === 'dock' ? 1 : step.kind === 'mine' ? step.kg : step.pods;
}
export const jobsSchema = v.pipe(
  ledger,
  v.check((j) => {
    const a = assignment(j);
    return !a || (a.step <= a.steps.length && (a.next ? a.amount < required(a.next) : a.amount === 0));
  }),
);
export function jobTitle(offer: Offer) {
  if (offer.kind === 'distress') return incident(localHub(offer.issuer.id)!.port, offer.revision).title;
  if (offer.kind === 'charter') return 'Trade relay';
  const end = offer.steps.at(-1)!;
  const world = end.world[0].toUpperCase() + end.world.slice(1);
  switch (end.kind) {
    case 'trade':
      return suppliers[end.source].goods + ' run';
    case 'deliver':
      return end.source === 'shackleton' ? 'Polar lifeline' : 'Harvest convoy';
    case 'mine':
      return world + ' extraction';
    default:
      return world + ' express';
  }
}

export function acceptJob(jobs: Jobs, offer: Offer, berth?: string, exchange?: Exchange): Jobs {
  const { issuer, kind, revision } = offer;
  if (jobs.active || issuer.id !== berth) return jobs;
  const current = kind === 'distress' ? exchange && distressCall(issuer.id, exchange) : posting(jobs, issuer, kind);
  if (!current || current.issuer.slot !== issuer.slot || current.revision !== revision) return jobs;
  return {
    ...jobs,
    active: { issuer: current.issuer, kind, step: 0, amount: 0, cycle: kind === 'distress' ? revision : undefined },
  };
}
export function settleJob(jobs: Jobs, fleet: Fleet): { jobs: Jobs; fleet: Fleet } | undefined {
  const a = assignment(jobs);
  if (!a || a.next) return;
  // Station jobs and terminal contracts have separate completion counts,
  // but their bonuses are spendable from the same fleet account.
  const e = fleet.exchange;
  const hub = a.kind === 'distress' && localHub(a.issuer.id);
  const exchange = recordEntry(
    { ...e, rewards: e.rewards + a.reward, aided: hub ? { ...e.aided, [hub.port]: a.revision } : e.aided },
    { kind: 'Bonus', text: 'Station mission · ' + jobTitle(a), change: a.reward },
  );
  const id = key(a.issuer, a.kind);
  return {
    jobs: { completed: { ...jobs.completed, [id]: (jobs.completed[id] ?? 0) + 1 } },
    fleet: { ...fleet, exchange },
  };
}

type Event =
  | { kind: 'dock'; world: string; fleet: Fleet }
  | { kind: 'mine'; world: string; kg: number }
  | { kind: 'shuttle'; world: string; before: Freight; after: Freight; fleet: Fleet };

// Consume completed orders, never a cached receipt, predicted station or
// shuttle position. A tick may finish one order and start the next one.
export function recordWork(jobs: Jobs, event: Event): Jobs {
  const a = assignment(jobs),
    step = a?.next;
  if (!jobs.active || !a || !step || step.world !== event.world) return jobs;
  let quantity = 0;
  if (step.kind === 'dock' && event.kind === 'dock') {
    // A freighter can divert or sell cargo en route. Only sign off the
    // crossing if the consignment actually travelled with Aurora.
    const load = a.steps[a.step - 1];
    if (load?.kind === 'collect') {
      const stowed = event.fleet.hold.filter((lot) => lot?.source === load.source).length;
      const aboard = event.fleet.shuttles.reduce(
        (n, f) => n + (f.at === 'aurora' && f.cargo?.source === load.source ? f.cargo.pods : 0),
        stowed,
      );
      if (aboard < load.pods) return { ...jobs, active: { ...jobs.active, step: a.step - 1, amount: stowed } };
    }
    quantity = 1;
  }
  if (step.kind === 'mine' && event.kind === 'mine') quantity = event.kg;
  if (event.kind === 'shuttle' && step.kind !== 'mine' && step.kind !== 'dock') {
    const { before, after } = event;
    const order = before.job?.order;
    if (!order || order === after.job?.order || before.cargo?.source !== step.source) return jobs;
    if (step.kind === 'collect' && order.kind === 'stow' && before.at === 'aurora') {
      const stowed = event.fleet.hold.filter((lot) => lot?.source === step.source).length;
      quantity = Math.min(order.pods, stowed - a.amount);
    }
    if (step.kind !== 'collect' && order.kind === 'sell' && before.at === step.port && after.earned > before.earned)
      quantity = order.pods;
  }
  if (quantity <= 0) return jobs;
  const amount = a.amount + quantity;
  const done = amount >= required(step);
  return {
    ...jobs,
    active: { ...jobs.active, step: a.step + Number(done), amount: done ? 0 : amount },
  };
}

// Use the normal route planner and physical hold reservations. If some
// cargo was traded away, the remaining balance can be sourced again.
export function jobRoute(step: FreightStep, amount: number, fleet: Fleet): TradeRoute | undefined {
  const lot = step.kind === 'deliver' && inventory(fleet).find((row) => row.source === step.source && row.available);
  const pods = Math.min(
    step.pods - amount,
    lot ? lot.available : step.kind === 'collect' ? freeSlots(fleet) : Infinity,
  );
  if (pods < 1) return;
  return {
    mode: lot ? 'deliver' : step.kind === 'collect' ? 'collect' : 'trade',
    source: step.source,
    port: step.port,
    own: !!lot && lot.own,
    pods,
    runs: 1,
  };
}
