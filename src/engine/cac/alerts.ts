import type { Vec3 } from '../../lib/astro/kepler';
import { FIGHTER_RANGE } from '../../lib/flight/ranges';
import { adrift, contents, courseOf, inbound, prizes, spell } from './calls';
import type { AirFlight, AirGroup, AirPicture } from './types';

// What the controller must not miss, whatever the plot is looking at. Each
// one has its own shape and its own words, so that nobody needs the colour.

export interface Alert {
  key: string;
  /** Nobody is on a group that comes in, too few are, rounds are on the way
   * to one of ours, a flight has no fuel to come home, or a ship far from the
   * carrier has nobody with her. */
  kind: 'Open' | 'Thin' | 'Rounds' | 'Adrift' | 'Bare';
  title: string;
  text: string;
  /** Seconds that are left to do something about it. */
  seconds?: number;
  urgent: boolean;
  /** Where it is, in metres from the carrier. */
  at: Vec3;
  track?: number;
  flight?: string;
}
const guns = 1000 * FIGHTER_RANGE;
// Seconds before they can shoot at which a group that nobody covers is news.
const early = 240;
const late = 75;
const thin = 150;
/** Metres from another ship at which one is out of reach of who guards the other. */
const alone = 120_000;
const span = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Our fighters that are on a group: sent after it, guarding the ship it
 * comes for, or near enough to shoot. */
export function covering(group: AirGroup, air: AirPicture) {
  const { ship } = courseOf(group, air);
  // Who guards a ship guards those that fly close beside her as well.
  const beside = new Set(
    prizes(air)
      .filter((p) => span(p.at, ship.at) < alone)
      .map((p) => p.id),
  );
  return air.flights
    .filter((f) => f.status !== 'Returning' && f.status !== 'Launching')
    .filter(({ order, lead }) => {
      const after = (id?: number) => group.members.some((t) => t.id === id);
      if (order?.kind === 'Defend' || order?.kind === 'Patrol') return beside.has(order.target ?? ship.id);
      if (order?.kind === 'Attack' && air.tracks.some((t) => t.id === order.target && !t.lost))
        return after(order.target);
      // Left to themselves they take whoever comes near next.
      return after(lead.target) || span(lead.at, group.at) < 1.4 * guns;
    })
    .reduce((sum, f) => sum + f.members.length, 0);
}

/** What needs the controller now, the most pressing first. */
export function alerts(air: AirPicture): Alert[] {
  const found: Alert[] = [];
  const ships = prizes(air);
  for (const { target, rounds, seconds } of inbound(air)) {
    const ship = ships.find((p) => p.id === target);
    const flight = air.flights.find((f) => f.members.some((t) => t.id === target));
    const name = ship?.name ?? flight?.name;
    if (!name || seconds > 90) continue;
    const word = rounds.length === 1 ? 'round' : 'rounds';
    found.push({
      key: 'R' + target,
      kind: 'Rounds',
      title: rounds.length + ' ' + word + ' on ' + name,
      text: seconds < 1 ? 'now' : 'in ' + spell(seconds),
      seconds,
      urgent: true,
      at: rounds[0].at,
      track: rounds[0].id,
    });
  }
  for (const group of air.groups) {
    if (group.kind !== 'Craft' || group.members.every((t) => t.lost)) continue;
    const { way, ship, seconds } = courseOf(group, air);
    if (way !== 'In' || seconds > early) continue;
    const ours = covering(group, air);
    const n = group.members.length;
    if (ours && (ours >= n / 2 || seconds > thin)) continue;
    found.push({
      key: 'G' + group.id,
      kind: ours ? 'Thin' : 'Open',
      title: ours ? 'Only ' + ours + ' on ' + group.name : 'Nobody on ' + group.name,
      text: contents(group) + ' can fire on ' + ship.name + (seconds > 1 ? ' in ' + spell(seconds) : ' now'),
      seconds,
      urgent: seconds < late,
      at: group.at,
      track: [...group.members].sort((a, b) => a.range - b.range)[0].id,
    });
  }
  // A ship far from the carrier has only who was sent to her.
  const raid = air.groups.some((g) => g.kind === 'Craft');
  for (const ship of raid ? ships : []) {
    const off = Math.hypot(...ship.at);
    const beside = ({ order, lead }: AirFlight) => order?.target === ship.id || span(lead.at, ship.at) < off / 2;
    if (off < alone || air.flights.some((f) => f.status !== 'Returning' && beside(f))) continue;
    found.push({
      key: 'S' + ship.id,
      kind: 'Bare',
      title: 'No guard on ' + ship.name,
      text: 'Send her a flight to defend her',
      urgent: false,
      at: ship.at,
      track: ship.id,
    });
  }
  for (const flight of air.flights)
    if (adrift(flight))
      found.push({
        key: 'F' + flight.id,
        kind: 'Adrift',
        title: flight.name + ' cannot get home',
        text: 'No fuel to turn around',
        urgent: false,
        at: flight.lead.at,
        track: flight.lead.id,
        flight: flight.id,
      });
  const rank = (a: Alert) => (a.kind === 'Rounds' ? 0 : a.kind === 'Adrift' ? 2 : 1);
  return found.sort(
    (a, b) => Number(b.urgent) - Number(a.urgent) || rank(a) - rank(b) || (a.seconds ?? 0) - (b.seconds ?? 0),
  );
}
