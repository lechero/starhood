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
import { recordEntry } from './ship-economy';

export const jobKinds = ['supply', 'courier', 'circuit', 'mining'] as const;
export type JobKind = (typeof jobKinds)[number];
const worlds = livingSol.bodies.filter(shipSite).map((b) => b.id);
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const issuer = v.object({
  id: v.picklist(worlds),
  slot: v.nullable(v.pipe(count, v.maxValue(11))),
});
export type Issuer = v.InferOutput<typeof issuer>;
type FreightStep = { kind: 'trade' | 'collect' | 'deliver'; source: Source; port: Market; pods: number; world: string };
export type Objective = { kind: 'dock'; world: string } | { kind: 'mine'; world: string; kg: number } | FreightStep;
export type Offer = { issuer: Issuer; kind: JobKind; revision: number; steps: Objective[]; reward: number };

const key = (port: Issuer, kind: JobKind) => [port.id, port.slot ?? 'yard', kind].join('/');
const dock = (world: string): Objective => ({ kind: 'dock', world });

// Commissions are deterministic per issuing berth. Only settling that posting
// rotates it, so browsing other ports or restoring a flight can't reroll it.
export function offerFor(port: Issuer, kind: JobKind, revision: number): Offer {
  const { id } = port;
  const seed = (port.slot === null ? 0 : port.slot + 1) + revision;
  const market = id === 'mars' ? 'ares' : id === 'moon' ? 'selene' : 'gateway';
  const base = seed % 2 ? 'shackleton' : 'tranquility';
  const pods = 2 + (seed % 3);
  const steps: Objective[] = [];
  let reward: number;
  switch (kind) {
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

const progress = v.object({ issuer, kind: v.picklist(jobKinds), step: count, amount: count });
export type Assignment = v.InferOutput<typeof progress>;
const ledger = v.object({
  active: v.optional(progress),
  completed: v.record(
    v.pipe(v.string(), v.regex(/^[a-z]+\/(yard|[0-9]|1[01])\/(supply|courier|circuit|mining)$/)),
    count,
  ),
});
export type Jobs = v.InferOutput<typeof ledger>;
export const emptyJobs = (): Jobs => ({ completed: {} });
export function posting(jobs: Jobs, port: Issuer, kind: JobKind) {
  return offerFor(port, kind, jobs.completed[key(port, kind)] ?? 0);
}
export function assignment(jobs: Jobs) {
  const a = jobs.active;
  if (!a) return;
  const offer = posting(jobs, a.issuer, a.kind);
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

export function acceptJob(jobs: Jobs, offer: Offer, berth?: string): Jobs {
  const { issuer, kind, revision } = offer;
  if (jobs.active || issuer.id !== berth || posting(jobs, issuer, kind).revision !== revision) return jobs;
  return { ...jobs, active: { issuer: { id: issuer.id, slot: issuer.slot }, kind, step: 0, amount: 0 } };
}
export function settleJob(jobs: Jobs, fleet: Fleet): { jobs: Jobs; fleet: Fleet } | undefined {
  const a = assignment(jobs);
  if (!a || a.next) return;
  // Station jobs and terminal contracts have separate completion counts,
  // but their bonuses are spendable from the same fleet account.
  const e = fleet.exchange;
  const exchange = recordEntry(
    { ...e, rewards: e.rewards + a.reward },
    { kind: 'Bonus', text: 'Station mission · ' + jobTitle(a), change: a.reward },
  );
  return {
    jobs: { completed: { ...jobs.completed, [key(a.issuer, a.kind)]: a.revision + 1 } },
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
  if (!a || !step || step.world !== event.world) return jobs;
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
      if (aboard < load.pods)
        return { ...jobs, active: { issuer: a.issuer, kind: a.kind, step: a.step - 1, amount: stowed } };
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
    active: { issuer: a.issuer, kind: a.kind, step: a.step + Number(done), amount: done ? 0 : amount },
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
