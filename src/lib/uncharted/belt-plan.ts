import { beltReach } from '../flight/belt-reaches';
import { LOW_DRIVES } from '../flight/controls';
import { darkAt, spotName } from './anchorages';
import { waysBack, type WayBack } from './belt-scout';
import { crossingHold, massOf } from './game';
import { burnOf, leg } from './legs';
import { dateOf, townOn, USUAL_JD } from './towns';
import { DAY, type Game } from './types';
import { tonnes } from './readings';

// A crossing along the belt, reckoned before the planner is asked: how long,
// how much, and where the next fuel is from there.

export interface BeltPlan {
  to: string;
  name: string;
  days: number;
  drive: number;
  fuelKg: number;
  /** The Julian date she would be there. */
  there: number;
  /** The nearest place with fuel from there on that day, when there is none at the place itself. */
  on?: WayBack;
  /** Why she cannot, or should not. */
  hold?: string;
}
const settings = [...LOW_DRIVES, 1];
/** From where she lies to a place in the belt, at the setting that burns least. */
export function beltPlan(game: Game, to: string, fuel: number): BeltPlan | undefined {
  const from = game.world;
  if (!from || from === to) return;
  const jd = dateOf(game) ?? USUAL_JD, mass = massOf(game);
  const best = settings.map((drive) => {
    const { days, deltaV } = leg(from, to, jd, drive, mass.pace);
    return { days, drive, fuelKg: Math.ceil(burnOf(deltaV, mass, fuel, drive)) };
  }).sort((a, b) => a.fuelKg - b.fuelKg)[0];
  const there = jd + best.days;
  const dark = darkAt({ belt: game.belt, at: game.at + best.days * DAY }, to) && !townOn(to);
  const hold = best.fuelKg > fuel
    ? 'It takes ' + tonnes(best.fuelKg, 'up') + ' of fuel, and she has ' + tonnes(fuel, 'down') + '.'
    : crossingHold({ ...game, fuel }, { from, to, seconds: best.days * DAY, fuelKg: best.fuelKg });
  return { to, name: townOn(to)?.worldName ?? spotName(to), ...best, there, on: dark ? waysBack(game, to, there, mass, Math.max(0, fuel - best.fuelKg))[0] : undefined, hold };
}

/** At a reach with nothing in it, without the fuel to reach any place that has some: how much she needs to get away. */
export function stranded(game: Game, fuel: number): { to: string; kg: number } | undefined {
  if (!game.inPort || !beltReach(game.world) || !darkAt(game, game.world)) return;
  const ways = waysBack(game, game.world!, dateOf(game) ?? USUAL_JD, massOf(game), fuel);
  if (ways.some((w) => w.fuelKg <= fuel)) return;
  const least = ways.reduce((a, b) => (a.fuelKg < b.fuelKg ? a : b));
  return { to: least.name, kg: Math.ceil((least.fuelKg - fuel) / 100) * 100 };
}
