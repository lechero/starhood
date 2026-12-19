import * as v from 'valibot';
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { meanMotion, orbitPosition, type Vec3 } from '../astro/kepler';
import type { Body } from '../astro/types';
import { G } from '../flight/controls';
import { registry } from '../flight/registry';
import { random } from './random';
import { BELT_BODIES } from './system';
import type { Career } from './career';

export const STAKE = 2 * DAY;
export const PER_TONNE = DAY / 3;
export const HOLD = registry.Prospector.hold;
export const TANK = registry.Prospector.tank * 1000;
export const BUYERS = ['terminator', 'shackleton'] as const;
export type Buyer = (typeof BUYERS)[number];
export const BASE = 'rheasilvia';
export const ROCKS = 6;
const vesta = BELT_BODIES.find((b) => b.id === 'vesta')!.orbit!;

const finite = v.pipe(v.number(), v.finite());
const time = v.pipe(finite, v.minValue(0));
const count = v.pipe(time, v.safeInteger());
const vector = v.tuple([finite, finite, finite]);
const fuel = v.pipe(time, v.maxValue(TANK));
const load = v.pipe(count, v.maxValue(HOLD));
const buyer = v.picklist(BUYERS);
const burn = v.object({
  at: time,
  departure: time,
  cutoff: time,
  brake: time,
  arrival: time,
  outbound: vector,
  inbound: vector,
  drive: v.picklist([1, 2, 3]),
  startFuel: fuel,
});
const claim = v.object({
  index: v.pipe(count, v.maxValue(ROCKS - 1)),
  left: v.pipe(count, v.maxValue(60)),
  staked: v.nullable(time),
  rivalAt: time,
});
export const beltSchema = v.object({
  batch: count,
  pulse: time,
  listeners: count,
  claims: v.pipe(v.array(claim), v.maxLength(ROCKS)),
  loanUsed: v.boolean(),
  receipt: v.nullable(v.object({ port: buyer, tonnes: load, revenue: count, at: time })),
  run: v.nullable(
    v.object({
      shipId: v.nullable(v.pipe(v.string(), v.minLength(1), v.maxLength(40))),
      index: count,
      phase: v.picklist(['approach', 'alongside', 'haul', 'sale']),
      flight: v.nullable(burn),
      fuel: fuel,
      tonnes: load,
      goal: load,
      cutAt: v.nullable(time),
      port: v.nullable(v.picklist([...BUYERS, BASE])),
    }),
  ),
});
export type Belt = v.InferOutput<typeof beltSchema>;
export type Claim = Belt['claims'][number];
export type Run = NonNullable<Belt['run']>;
export type BeltCommand = { kind: 'belt' } & (
  | { action: 'scan' | 'stake' | 'stop' }
  | { action: 'approach'; index: number; batch: number; shipId: string | null }
  | { action: 'mine'; goal: number }
  | { action: 'haul'; port: Buyer | typeof BASE }
  | { action: 'sell'; tonnes: number; total: number }
);

// A small difference in semi-major axis gives each member of Vesta's family
// a distinct year. Rebase mean anomaly at the start of this discovery window.
export function deposit(id: string, epoch: number, batch: number, index: number) {
  const roll = random(id + '/vesta/' + batch + '/' + index);
  const a = vesta.a + (index % 2 ? 1 : -1) * (0.002 + 0.006 * roll());
  const epochJd = epoch + batch * 30;
  const m0 =
    vesta.m0 + (epochJd - vesta.epochJd) * vesta.n + (Math.floor(index / 2) - 1) * 0.24 + 0.04 * (roll() - 0.5);
  const body: Body = {
    id: 'claim-' + index,
    name: 'V-' + (100 + 100 * index + Math.floor(roll() * 100)),
    parentId: 'sun',
    kind: 'dwarf-planet',
    look: 'rocky',
    color: '#b2a399',
    radiusKm: 0.45 + roll(),
    orbit: { ...vesta, a, epochJd, m0, n: meanMotion(a), quality: 'estimated' },
  };
  return { body, reserve: 14 + Math.floor(roll() * 32), error: 2 * roll() - 1 };
}

export const positionKm = (body: Body, jd: number) => orbitPosition(body.orbit!, jd).map((v) => v * AU_KM) as Vec3;
export const protectedAt = (rock: Claim, now: number) => rock.staked !== null && now < rock.staked + STAKE;
export function estimate(rock: Claim, error: number) {
  const spread = rock.staked === null ? 30 : 5;
  return Math.round(rock.left * (1 + (error * spread) / 100)) + ' t ±' + spread + '%';
}
export const scanPeriod = (time: number) => Math.floor(time / (30 * DAY));

export function validBelt(c: Career, b: Belt) {
  const { epoch, time, fleet } = c.trade!;
  if (b.pulse > time || b.batch !== scanPeriod(b.pulse) || (b.receipt && b.receipt.at > time)) return false;
  if (new Set(b.claims.map((r) => r.index)).size !== b.claims.length) return false;
  for (const r of b.claims) {
    if (r.left > deposit(c.id, epoch, b.batch, r.index).reserve || (r.staked !== null && r.staked > time)) return false;
    if (r.left && (r.rivalAt <= time || r.rivalAt > time + 6 * DAY)) return false;
  }
  const run = b.run;
  if (!run) return true;
  const rock = b.claims.find((r) => r.index === run.index);
  if (!rock || (run.tonnes && rock.staked === null)) return false;
  if (run.tonnes + rock.left > deposit(c.id, epoch, b.batch, run.index).reserve) return false;
  if (run.shipId !== null) {
    const i = c.ships.findIndex((s) => s.id === run.shipId);
    if (
      i < 0 ||
      c.ships[i].class !== 'Prospector' ||
      c.ships[i].dockedAt ||
      fleet[i].trip ||
      fleet[i].service ||
      fleet[i].cargo.length
    )
      return false;
  } else if (!b.loanUsed) return false;
  if ((run.phase === 'approach' || run.phase === 'haul') !== !!run.flight) return false;
  if ((run.phase === 'haul' || run.phase === 'sale') !== !!run.port) return false;
  if (run.phase === 'approach' && (run.tonnes || run.fuel !== TANK)) return false;
  if (run.phase === 'haul' && (run.port === BASE) !== (run.tonnes === 0)) return false;
  if (run.phase === 'sale' && (!run.tonnes || run.port === BASE)) return false;
  if (
    run.cutAt !== null &&
    (run.phase !== 'alongside' ||
      rock.staked === null ||
      !rock.left ||
      run.goal <= run.tonnes ||
      run.cutAt <= time ||
      run.cutAt > time + PER_TONNE)
  )
    return false;
  const f = run.flight;
  return (
    !f ||
    (f.startFuel === run.fuel &&
      f.at <= time &&
      f.at <= f.departure &&
      f.departure < f.cutoff &&
      f.cutoff + 60 <= f.brake &&
      f.brake < f.arrival &&
      f.arrival > time &&
      f.arrival - f.at < 1000 * DAY &&
      Math.hypot(...f.outbound) <= f.drive * G + 1e-8 &&
      Math.hypot(...f.inbound) <= f.drive * G + 1e-8)
  );
}
