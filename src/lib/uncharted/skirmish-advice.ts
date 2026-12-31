import type { Order, Picture } from './skirmish';
import type { DistressRoute } from './types';

export interface Counsel {
  text: string;
  /** The order that does it. `help` is the choice of whom to call. */
  order: Order | 'help';
}

/** A patrol that can be alongside before the raider is. The nearest one, if there are two. */
export const inTime = (p: Picture, routes: readonly DistressRoute[]) =>
  p.early && !p.t.distress ? routes.filter((r) => r.patrol && r.arrival < p.step.toContact).sort((a, b) => a.arrival - b.arrival)[0] : undefined;

/** How likely both jets, fired the same way one turn after the other, take her past them unseen. */
export function slipOdds(p: Picture) {
  const { port, coast, charges } = p.drift, left = p.step.toContact;
  // The second one has a turn less to carry us aside.
  const jets = charges > 1 ? 1 + Math.max(0, left - p.step.dt) / left : charges;
  return Math.round(Math.min(95, coast.chance + (port.chance - coast.chance) * jets));
}

/** What Pip would do now, in one line: a way out while there is one, and the shortest fight when there isn't. */
export function counsel(p: Picture, routes: readonly DistressRoute[] = []): Counsel {
  const { t, drift, patrol } = p;
  if (p.early) {
    if (patrol) return { order: 'advance', text: p.arrivalIn
      ? patrol.ship + ' is on the way. Keep flying and let them reach us first.'
      : patrol.ship + ' is alongside. Keep flying. The next shot is theirs.' };
    if (t.distress) return { order: 'advance', text: (t.distress.patrol ? t.distress.ship + ' has our call.' : 'The station is calling them.') + ' Keep flying while we wait.' };
    if (t.drift) {
      const way = drift.speed < 0 ? 'port' : 'starboard';
      if (!drift.charges) return { order: 'advance', text: 'Both jets are spent. Coast past them, and nobody touches the radio.' };
      return drift.speed
        ? { order: way, text: 'Good. Once more to ' + way + ', and we’re further off their line.' }
        : { order: 'port', text: 'We’re dark. Push us aside with a jet, then fire the second one the same way.' };
    }
    const near = inTime(p, routes);
    if (near) return { order: near.channel, text: near.ship + ' can reach us before they do. Send the SOS.' };
    if (p.pulseLeft) return { order: 'advance', text: 'Our pulse is still ringing out there. Wait for it to fade, then go cold.' };
    return { order: 'cold', text: 'They’re on our track. Go cold, and we’ll be somewhere else when they get here.' };
  }
  if (p.incoming) return p.cover
    ? { order: p.gunHold ? 'advance' : 'gun', text: p.cover + ' has the missiles.' + (p.gunHold ? ' Keep flying.' : ' Fire back.') }
    : { order: 'evade', text: 'Two missiles. Our laser stops one. Evade, and we dodge the other.' };
  if (patrol?.fire) return { order: p.gunHold ? 'advance' : 'gun', text: patrol.ship + ' has them in range. ' + (p.gunHold ? 'Keep flying and let them shoot.' : 'Fire together.') };
  if (p.blocked) return { order: 'advance', text: p.blocked + ' is in the way. Hold fire until we’re past.' };
  if (!p.missileHold) return { order: 'salvo', text: 'Missiles reach them from here. They turn back at ' + p.breakAt + ' hull.' };
  if (!p.gunHold) return { order: 'gun', text: 'We have the range. Fire: they turn back at ' + p.breakAt + ' hull.' };
  if (p.close) return { order: 'evade', text: 'Their guns reach us and ours don’t. Evade while they close.' };
  if (patrol) return { order: 'advance', text: patrol.ship + ' is beside us. Keep flying until they have a clear shot.' };
  return { order: 'advance', text: 'Let them come. We can still run or pay, below.' };
}
