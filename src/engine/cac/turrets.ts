import { TURRET_RANGE } from '../../lib/flight/ranges';
import { stops, type Interception } from '../close-defense';
import { craftPlans, isCraftId } from '../craft/plans';
import type { Unit } from '../vessel-battle';

// A gunship has turrets that turn on their own. They take rounds that come
// near her, whoever those were meant for, and her pilot's target and orders
// change nothing about it. So she covers the craft and ships beside her.

const cycle = 1.5;
/** How many of her turrets bear on any one side. */
export function turretsOn(model: string) {
  const all = isCraftId(model) ? (craftPlans[model].turrets ?? 0) : 0;
  return Math.ceil(all / 3);
}

export function turretFire(
  units: readonly Unit[],
  time: number,
  roll: (salt: number) => number,
  sees: (round: Unit) => boolean,
): Interception[] {
  const shots: Interception[] = [];
  for (const by of units) {
    if (by.kind !== 'Fighter' || !by.hp || by.deck?.mechanical || time < (by.turrets ?? 0)) continue;
    const guns = turretsOn(by.model);
    if (!guns) continue;
    const near = units
      .filter(
        (r) =>
          r.hp && r.friendly !== by.friendly && r.kind in stops && r.kind !== 'Slug' && r.age >= r.ignition && sees(r),
      )
      .map((round) => ({ round, away: Math.hypot(...round.position.map((x, i) => x - by.position[i])) }))
      .filter(({ away }) => away < 1000 * TURRET_RANGE)
      .sort((a, b) => a.away - b.away);
    if (!near.length) continue;
    by.turrets = time + cycle;
    // Each turret takes the nearest round that is still there.
    for (let i = 0; i < guns; i++) {
      const round = near.find((n) => n.round.hp)?.round;
      if (!round) break;
      const odds = stops[round.kind as keyof typeof stops].fighter * (round.shot?.seen ?? 1);
      const hit = roll(by.id * 19 + round.id * 3 + i * 7) < odds;
      shots.push({ by, round, layer: 'guns', hit });
      if (!hit) continue;
      if (round.shot && round.shot.count > 1) round.shot.count--;
      else round.hp = 0;
    }
  }
  return shots;
}
