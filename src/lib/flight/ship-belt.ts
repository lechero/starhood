import { sol } from '../../data/sol';
import type { Body, StarSystem } from '../astro/types';
import { livingSol } from '../world/system';
import { launchable } from './controls';
import { farWorld, isFar } from './far-worlds';
import { isLagrange, lagrangePoint, voyageSol } from './lagrange';

// Same berths as the Living Sol terminals. Deposits, rig rates (kg/h)
// and bids (credits/kg) are game balance for the independent /ship save.
export const mines = [
  { id: 'ceres', slot: 0, name: 'Occator', ore: 'Water ice', rate: 125, reserve: 2500, bid: 4, color: 0x7adfff },
  { id: 'vesta', slot: 6, name: 'Rheasilvia', ore: 'Basalt', rate: 100, reserve: 2000, bid: 6, color: 0xffaa70 },
  {
    id: 'pallas',
    slot: 2,
    name: 'Pallas Freehold',
    ore: 'Hydrated ore',
    rate: 75,
    reserve: 1500,
    bid: 9,
    color: 0x86efd6,
  },
  { id: 'psyche', slot: 7, name: 'Psyche Deep', ore: 'Iron–nickel', rate: 50, reserve: 1000, bid: 16, color: 0xffd277 },
] as const;
export type Mine = (typeof mines)[number];
export const beltSite = (id: string) => mines.find((site) => site.id === id);
/** The numbered berth a chart key names at a world, if a transfer there can end
 * at it. A belt world is only ever approached at its mining port, and a named
 * station or a ship keeps an orbit of its own. */
export function berthAt(world: string, key: string | undefined) {
  const [kind, id, slot] = (key ?? '').split('/');
  if (kind !== 'station' || id !== world || !/^[0-7]$/.test(slot ?? '')) return;
  const fixed = beltSite(world)?.slot;
  return fixed === undefined || fixed === Number(slot) ? Number(slot) : undefined;
}
export const shipSite = (body: Body) => launchable(body) || !!beltSite(body.id) || isLagrange(body);
/** The same, with the far ports that one game sails to. */
export const voyageSite = (body: Body) => shipSite(body) || isFar(body);
/** The worlds a ship can circle in a system: the far ports are only in the one that flies there. */
export const sitesIn = (system: StarSystem) => (system === voyageSol ? voyageSite : shipSite);

// Replay older planet-to-planet orders with their original gravity model.
export function flightSystem(order: { origin: string; target: string }) {
  if (lagrangePoint(order.origin) || lagrangePoint(order.target)) return voyageSol;
  if (farWorld(order.origin) || farWorld(order.target)) return voyageSol;
  return beltSite(order.origin) || beltSite(order.target) ? livingSol : sol;
}
