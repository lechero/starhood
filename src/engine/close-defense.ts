import type { Vec3 } from '../lib/astro/kepler';
import { FIGHTER_RANGE, GUN_RANGE, PD_RANGE, UMBRELLA_RANGE } from '../lib/flight/ranges';
import { arms, covered, cruise, shellOf, type RoundKind } from './battle-weapons';
import type { Unit } from './vessel-battle';

// Point defense in two layers. Interceptors meet a round out to 3,500 km and
// guns fire at it inside 500 km. Every ship has a set number of channels, and
// a channel is busy until its interceptor has met the round. A missile is in
// the outer belt for 45 seconds and in the inner one for six, so a salvo
// that arrives together can be more than the channels can take.
export const channelsOf = (length: number) => Math.min(8, Math.max(1, Math.round(length / 700)));
// What an interceptor flies at, in m/s, and the chance each shot has.
export const interceptor = 20_000;
export const stops: Record<RoundKind, { belt: number; guns: number; fighter: number }> = {
  Missile: { belt: 0.6, guns: 0.28, fighter: 0.16 },
  Torpedo: { belt: 0.7, guns: 0.36, fighter: 0.2 },
  Drone: { belt: 0.5, guns: 0.25, fighter: 0.14 },
  // Nothing turns a slug.
  Slug: { belt: 0, guns: 0, fighter: 0 },
};
export const gunCycle = 1.5;
const fighterCycle = 2.8;

interface Engagement {
  by: number;
  round: number;
  until: number;
  free: number;
}
export interface Interception {
  by: Unit;
  round: Unit;
  layer: 'belt' | 'guns' | 'fighter';
  hit: boolean;
}
const range = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Dice from 0 to 1 that come out evenly spread over the ticks, so luck stays
 * small and a fight can be flown again. */
export const spread = (tick: number, salt: number) => {
  const x = tick * 0.6180339887 + salt * 0.7548776662;
  return x - Math.floor(x);
};
/** How a salvo comes in: seconds of flight, seconds between one round and the
 * next, and m/s at which the target comes to meet it. */
export interface Approach {
  seconds: number;
  spacing: number;
  closing?: number;
}
/** A ship that shoots at a salvo, and where she stands: metres out from the
 * target toward the rounds, and metres to the side of their line. */
export interface Cover {
  channels: number;
  along?: number;
  side?: number;
}
const trials = 48;
const beat = 0.25;
const known = new Map<string, number>();
/** Share of a salvo that the ships near its target let through. The defense
 * below is played out a number of times with the same rules, because no simple
 * formula holds: rounds that arrive one by one are shot one by one, rounds
 * that arrive together swamp the channels, and a ship that stands off to the
 * side has no guns in reach and meets most rounds too late. */
export function leak(kind: RoundKind, count: number, cover: readonly Cover[], { seconds, spacing: fired, closing = 0 }: Approach) {
  const { belt, guns } = stops[kind];
  if (!belt || !cover.length || count < 1) return 1;
  // Near enough the same approach gives the same answer.
  const flight = 1.1 ** Math.round(Math.log(Math.max(1, seconds)) / Math.log(1.1));
  const toward = 2000 * Math.round(closing / 2000);
  const posts = cover.map(({ channels, along = 0, side = 0 }) => ({
    channels,
    along: 100_000 * Math.round(along / 100_000),
    side: 100_000 * Math.round(side / 100_000),
  }));
  const names = posts.map((p) => [p.channels, p.along, p.side].join('/')).sort();
  const key = [kind, count, names, flight, fired.toFixed(1), toward].join();
  const before = known.get(key);
  if (before !== undefined) return before;
  const { g } = arms[shellOf(kind)];
  const speed = cruise(shellOf(kind));
  // Rounds land closer together than they left if she comes to meet them.
  const spacing = (fired * speed) / Math.max(speed / 2, speed + toward);
  const far = 1000 * PD_RANGE + Math.max(0, ...posts.map((p) => p.along));
  let through = 0;
  for (let trial = 0; trial < trials; trial++) {
    // No two salvos come in alike. With one timing for all the trials, the
    // same few shots would decide every one of them.
    const lasts = flight * (0.95 + 0.1 * spread(trial, 9));
    const meets = toward + 3000 * (spread(trial, 5) - 0.5);
    const whole = covered(lasts, g, speed);
    // Metres to go for a round that arrives in `left` seconds.
    const togo = (left: number) => whole - covered(lasts - left, g, speed) + meets * left;
    let enter = 0;
    while (enter < lasts && togo(enter) < far) enter += beat;
    const alive = Array.from({ length: count }, () => true);
    // The clock is at zero when the first round arrives.
    const crews = posts.map(({ channels, along, side }, id) => ({
      id: id + trial,
      along,
      side,
      gun: spread(trial, id) * gunCycle - enter,
      busy: Array.from({ length: channels }, () => ({ round: -1, until: -enter })),
    }));
    const last = (count - 1) * spacing;
    for (let t = -enter; t <= last; t += beat) {
      const tick = (at: number) => Math.round(60 * (at + enter)) + 997 * trial;
      const near: { i: number; away: number; speed: number }[] = [];
      for (let i = 0; i < count; i++) {
        const left = i * spacing - t;
        if (!alive[i] || left <= 0 || left > enter) continue;
        const away = togo(left);
        near.push({ i, away, speed: (away - togo(Math.max(0, left - 1))) / Math.min(1, left) });
      }
      for (const crew of crews) {
        const aside = crew.along || crew.side;
        // The same rounds as she sees them, the nearest first.
        const seen = aside
          ? near
              .map(({ i, away, speed }) => {
                const range = Math.hypot(away - crew.along, crew.side);
                return { i, away: range, speed: (speed * (away - crew.along)) / range };
              })
              .filter((r) => r.away < 1000 * PD_RANGE)
              .sort((a, b) => a.away - b.away)
          : near;
        for (const c of crew.busy)
          if (c.round >= 0 && t >= c.until) {
            // The target's own interceptors always get there before the round
            // lands. Those of a ship off to the side may not.
            const late = aside && c.round * spacing <= t;
            if (!late && spread(tick(c.until), crew.id * 7 + c.round) < belt) alive[c.round] = false;
            c.round = -1;
            c.until += 2;
          }
        const first = seen.find((r) => alive[r.i]);
        if (first && first.away < 1000 * GUN_RANGE && t >= crew.gun) {
          crew.gun = t + gunCycle;
          if (spread(tick(t), crew.id * 13 + first.i * 3) < guns) alive[first.i] = false;
        }
        for (const c of crew.busy) {
          if (c.round >= 0 || t < c.until) continue;
          const next = seen.find((r) => alive[r.i] && r.speed > 0 && !crew.busy.some((b) => b.round === r.i));
          if (!next) break;
          c.round = next.i;
          c.until = t + next.away / (next.speed + interceptor);
        }
      }
    }
    through += alive.filter(Boolean).length;
  }
  const share = through / trials / count;
  if (known.size > 2000) known.clear();
  known.set(key, share);
  return share;
}

export class CloseDefense {
  private busy: Engagement[] = [];

  checkpoint() {
    return structuredClone(this.busy);
  }
  restore(saved: ReturnType<CloseDefense['checkpoint']>) {
    this.busy = saved;
  }
  /** Channels of a ship that are waiting for an interceptor to arrive. */
  engaged(ship: { id: number }) {
    return this.busy.filter((e) => e.by === ship.id).length;
  }
  /** The next moment one of them arrives. */
  get next() {
    return Math.min(Infinity, ...this.busy.map((e) => e.until));
  }

  /** One look at every round near a hull. Returns the shots that were taken. */
  step(
    units: Unit[],
    time: number,
    roll: (salt: number) => number,
    allowed: (ship: Unit) => boolean,
    sees: (ship: Unit, round: Unit) => boolean,
  ): Interception[] {
    const shots: Interception[] = [];
    const rounds = units.filter((u) => u.hp && (u.recon || (u.kind in stops && stops[u.kind as RoundKind].belt)));
    const oddsFor = (u: Unit) => u.recon ? stops.Drone : stops[u.kind as RoundKind];
    // A cold torpedo is seen late, and a dart is small.
    const chance = (u: Unit, layer: keyof (typeof stops)['Missile']) => oddsFor(u)[layer] * (u.shot?.seen ?? 1);
    // Darts fly together as one round, and every hit takes one of them.
    const stop = (round: Unit) => {
      if (round.shot && round.shot.count > 1) round.shot.count--;
      else round.hp = 0;
    };
    if (!rounds.length) {
      this.busy = [];
      return shots;
    }
    const get = (id: number) => units.find((u) => u.id === id && u.hp);
    this.busy = this.busy.filter((e) => {
      const by = get(e.by);
      if (!by) return false;
      const round = get(e.round);
      if (time >= e.until && e.round) {
        if (round) {
          const hit = roll(e.by * 7 + e.round) < chance(round, 'belt');
          shots.push({ by, round, layer: 'belt', hit });
          if (hit) stop(round);
        }
        e.round = 0;
      }
      return time < e.free && (!!e.round || time >= e.until);
    });
    for (const ship of units) {
      if (!ship.hp || ship.recon || ship.kind === 'Shuttle' || ship.kind in stops || ship.deck?.mechanical) continue;
      if (!allowed(ship)) continue;
      const fighter = ship.kind === 'Fighter';
      const reach = 1000 * (fighter ? FIGHTER_RANGE : PD_RANGE);
      // The missiles of a dogfight are too quick for the guns of a craft, which
      // has flares and her drive against them. A ship leaves them to the
      // fighters too, unless they come in under her own guns.
      const covers = (round: Unit) => {
        const prey = round.shot && get(round.target);
        return prey && prey.kind !== 'Ship' && !(prey.kind in stops) ? (fighter ? 0 : 1000 * UMBRELLA_RANGE) : reach;
      };
      const near = rounds
        .filter((r) => r.hp && r.friendly !== ship.friendly && r.age >= r.ignition)
        .map((round) => ({ round, away: range(round.position, ship.position) }))
        .filter(({ round, away }) => away < covers(round) && sees(ship, round))
        .sort((a, b) => a.away - b.away);
      if (!near.length) continue;
      // A fighter fires at the round she was sent for first.
      const gun = near.find(({ round }) => round.id === ship.target) ?? near[0];
      if (time >= (ship.defenseReady ?? 0) && gun.away < 1000 * (fighter ? FIGHTER_RANGE : GUN_RANGE)) {
        const odds = chance(gun.round, fighter ? 'fighter' : 'guns');
        const hit = roll(ship.id * 13 + gun.round.id * 3) < odds;
        shots.push({ by: ship, round: gun.round, layer: fighter ? 'fighter' : 'guns', hit });
        ship.defenseReady = time + (fighter ? fighterCycle : gunCycle);
        if (hit) stop(gun.round);
      }
      if (fighter) continue;
      let free = channelsOf(ship.length) - this.engaged(ship);
      for (const { round, away } of near) {
        if (free <= 0) break;
        // An interceptor flies at the plume it saw from afar, and a cold torpedo shows none.
        if (!round.hp || (round.shot && round.kind === 'Torpedo')) continue;
        const met = this.busy.filter((e) => e.round === round.id && e.by === ship.id).length;
        if (met >= (round.shot?.count ?? 1)) continue;
        const line = [0, 1, 2].map((i) => round.position[i] - ship.position[i]);
        const closing = -line.reduce((sum, x, i) => sum + x * (round.velocity[i] - ship.velocity[i]), 0) / away;
        // Only what is coming this way is worth an interceptor.
        if (closing <= 0) continue;
        const until = time + away / (closing + interceptor);
        this.busy.push({ by: ship.id, round: round.id, until, free: until + 2 });
        free--;
      }
    }
    return shots;
  }
}
