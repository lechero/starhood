import { baseName, hasBay, inStore, levelOf, put, SIZES, working } from './bays';
import { siteOf } from './claims';
import type { Bay, farmFees } from './company-types';
import { hosePrice } from './fuel-market';
import { nearTownIds } from './far-ports';
import { towns } from './towns';
import { DAY, did, no, roll, townIds, type Deed, type Did, type Game, type TownId } from './types';

// The hose of a tank farm. Ships that are not ours come by and fill up, a few
// tonnes a day, for what the nearest port asks and a little more. Now and then
// a whole fleet does, and a fleet pays what is asked. What is sold at the hose
// cannot be carried to a port where a pod fetches three times as much, so the
// order for the hose is a choice each time.

export type FarmFee = (typeof farmFees)[number] | 'fair';
/** What a tonne costs next to the nearest port, and how many come for it, on a quiet day and in a fleet. */
export const fees: Record<FarmFee, { name: string; by: number; come: number; fleet: number; word: string }> = {
  cheap: { name: 'Cheap', by: 0.9, come: 1.7, fleet: 1.2, word: 'A tenth under the port. Many come.' },
  fair: { name: 'Fair', by: 1.2, come: 1, fleet: 1, word: 'A fifth over the port. It is nearer, after all.' },
  dear: { name: 'Dear', by: 1.6, come: 0.4, fleet: 0.9, word: 'Few come. A fleet pays it, and swears.' },
  shut: { name: 'Our ships only', by: 0, come: 0, fleet: 0, word: 'The hose is for our own.' },
};
/** Tonnes a day on a quiet day at a farm of the first size. */
const COMES = 1.1;
/** A fleet: one in so many days, how likely, for how long, and how many times the usual. */
const FLEET = { every: 75, chance: 0.7, days: 5, by: 9, notice: 12 } as const;

const farmBay = (deed: Deed, at: number): Bay | undefined => working(deed, at).find((b) => b.id === 'tankfarm');
export const farmFee = (deed: Deed): FarmFee => deed.gallery?.bays.find((b) => b.id === 'tankfarm')?.fee ?? 'fair';
/** The port a passing captain would go to instead. */
const nearest = new Map<string, TownId>();
export function portBy(site: string): TownId {
  const near = siteOf(site)?.near ?? 'ceres', known = nearest.get(near);
  if (known) return known;
  const own = townIds.find((t) => towns[t].world === near);
  const au = Object.values(towns).find((t) => t.world === near)?.au ?? 2.77;
  const town = own ?? [...nearTownIds].sort((a, b) => Math.abs(towns[a].au - au) - Math.abs(towns[b].au - au))[0];
  nearest.set(near, town);
  return town;
}
/** What a stranger pays for a tonne at our hose. */
export const farmPrice = (game: Game, deed: Deed, t = game.at) => Math.round(hosePrice(portBy(deed.site), game, t) * fees[farmFee(deed)].by);
export interface Fleet { from: number; until: number; ships: number }
/** The fleet that passes a farm about a moment, or the one that is announced. */
export function fleetAt(game: Pick<Game, 'seed'>, site: string, t: number, notice = 0): Fleet | undefined {
  for (const n of [Math.floor(t / (FLEET.every * DAY)), Math.floor((t + notice) / (FLEET.every * DAY))]) {
    if (roll(game.seed, 'fleet', site, n, 'is') >= FLEET.chance) continue;
    const from = (n * FLEET.every + Math.floor(roll(game.seed, 'fleet', site, n) * (FLEET.every - FLEET.days))) * DAY, until = from + FLEET.days * DAY;
    if (t < until && t + notice >= from) return { from, until, ships: 5 + Math.floor(roll(game.seed, 'fleet', site, n, 'ships') * 8) };
  }
}
export const fleetSoon = (game: Game, site: string, t = game.at) => fleetAt(game, site, t, FLEET.notice * DAY);
/** Tonnes strangers would take in a day, at the price that is asked. */
export function farmDemand(game: Game, deed: Deed, t = game.at) {
  const bay = farmBay(deed, t);
  if (!bay) return 0;
  const near = siteOf(deed.site)?.near, others = game.deeds.filter((d) => siteOf(d.site)?.near === near && farmBay(d, t)).length;
  const fee = fees[farmFee(deed)], fleet = fleetAt(game, deed.site, t);
  // Two farms by one world share the ships that pass it.
  return (COMES * (0.5 + SIZES[levelOf(bay, t)] / 2) * (fleet ? FLEET.by * fee.fleet : fee.come)) / Math.max(1, others);
}
/** A day at the hose: what is gone from the store, and what came in for it. */
export function farmDay(game: Game, deed: Deed, t: number): { deed: Deed; t: number; cr: number } {
  const want = farmDemand(game, deed, t - DAY / 2), sold = Math.min(want, inStore(deed.gallery, 'propellant'));
  if (sold <= 0) return { deed, t: 0, cr: 0 };
  return { deed: { ...deed, gallery: { ...deed.gallery!, store: put(deed.gallery!.store, 'propellant', -sold) } }, t: sold, cr: sold * farmPrice(game, deed, t) };
}
/** The order for the hose. */
export function askFee(game: Game, site: string, fee: FarmFee): Did {
  const deed = game.deeds.find((d) => d.site === site);
  if (!deed?.gallery?.bays.some((b) => b.id === 'tankfarm')) return no('There is no hose there.');
  const bays = deed.gallery.bays.map((b): Bay => (b.id === 'tankfarm' ? { ...b, fee: fee === 'fair' ? undefined : fee } : b));
  return did({ ...game, deeds: game.deeds.map((d) => (d === deed ? { ...deed, gallery: { ...deed.gallery!, bays } } : d)) }, baseName(deed) + ': ' + fees[fee].word);
}
/** What a refinery makes: propellant, or pellets. */
export function pressPellets(game: Game, site: string, index: number, press: boolean): Did {
  const deed = game.deeds.find((d) => d.site === site), bay = deed?.gallery?.bays[index];
  if (!deed || bay?.id !== 'refinery') return no('There is no refinery there.');
  const bays = deed.gallery!.bays.map((b) => (b === bay ? { ...b, press: press || undefined, ran: 0 } : b));
  return did({ ...game, deeds: game.deeds.map((d) => (d === deed ? { ...deed, gallery: { ...deed.gallery!, bays } } : d)) }, press ? 'It presses pellets now, of heavy ice and helium-3.' : 'It makes propellant and oxygen now.');
}
/** Whether a ship of ours fills up at a base for nothing, and the tonnes that leave the store for it. Where fuel is made nobody counts them. */
export function baseHose(deed: Deed | undefined, at: number, t: number): { free: boolean; store: number } {
  if (hasBay(deed, 'still', at) || (hasBay(deed, 'refinery', at) && working(deed!, at).some((b) => b.id === 'refinery' && !b.press))) return { free: true, store: 0 };
  return deed && hasBay(deed, 'tankfarm', at) && inStore(deed.gallery, 'propellant') >= t ? { free: true, store: t } : { free: false, store: 0 };
}
