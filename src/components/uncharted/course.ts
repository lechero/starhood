import { fileOf } from '~/components/encyclopedia/pictures';
import type { CourseMark, DeckFrame } from '~/components/ship/deck-frame';

import { lagrangePoint } from '~/lib/flight/lagrange';
import { designFor, facilityKey, stationOf, type Design, type Port } from '~/lib/flight/ship-stations';
import { spotName, wayPicture } from '~/lib/uncharted/anchorages';
import { destination } from '~/lib/uncharted/destinations';
import { farStationArt, isFarTown } from '~/lib/uncharted/far-ports';
import type { Order } from '~/lib/uncharted/story-script';
import { townOn } from '~/lib/uncharted/towns';
import { DAY, type Game, type Job } from '~/lib/uncharted/types';
import { left, span, momentOfJd } from '~/lib/uncharted/readings';

/** Signing starts the clock. Comparing absolute voyage seconds includes
 * time spent loading, waiting in port and waiting for the burn. */
export function deliveryTiming(jobs: readonly Job[], mark: CourseMark, arrival: number, epoch: number) {
  const town = townOn(mark.world);
  if (!town || !mark.stop || destination(town.id)?.stop !== mark.stop) return;
  const due = (job: Job) => job.taken + job.days * DAY;
  const job = jobs.filter(j => j.loaded && !j.recipient && j.to === town.id).sort((a, b) => due(a) - due(b))[0];
  if (!job) return;
  const slack = due(job) - arrival;
  const margin = slack === 0 ? 'At deadline' : (slack < 0 ? left(-slack) + ' late' : span(slack) + ' early');
  return {
    port: town.name,
    due: due(job),
    deadline: momentOfJd(epoch + due(job) / DAY),
    arrival: momentOfJd(epoch + arrival / DAY),
    margin, late: slack < 0,
  };
}

export function plottedDelivery(deck: DeckFrame) {
  const status = deck.status();
  const mark = deck.mark();
  // An onward rendezvous needs another leg after reaching the world.
  if (!status.planning || !status.course || status.course.approach || !mark || status.onward || status.course.target !== mark.world) return;
  const arrival = status.plot?.legs.at(-1)?.arrival ?? status.course.arrival;
  return deliveryTiming((deck.played() as Game).jobs, mark, arrival, status.voyage.epoch);
}

// What each design of a way station looks like.
const drawnAt: Partial<Record<Design, string>> = {
  roadstead: wayPicture('roadstead'),
  bunker: wayPicture('earth-moon-l1'),
  freeyard: wayPicture('earth-moon-l5'),
  torus: wayPicture('torus'),
  deepwatch: wayPicture('earth-moon-l2'),
  raft: wayPicture('sun-jupiter-l5'),
  collider: wayPicture('earth-moon-l3'),
  helios: wayPicture('sun-earth-l1'),
  sunfarm: wayPicture('sun-venus-l4'),
  shiplot: wayPicture('earth-moon-l4'),
  mothballs: wayPicture('sun-earth-l4'),
  hullworks: wayPicture('sun-earth-l5'),
};

export function stationPicture(stop?: string) {
  // The places at the balance points are not in the encyclopedia. Each design has a picture of its own.
  const port = stop?.startsWith('station/') ? stationOf(stop) : undefined;
  // Nor are the far ports. Each of their stations has one, the two masts at Pluto too.
  const town = port && townOn(port.id);
  if (town && isFarTown(town.id)) return farStationArt(stop!);
  // The buoys of a reach are small lights and a mast: the mark of a station says as much.
  if (port && designFor(port) === 'buoy') return;
  if (port && lagrangePoint(port.id)) return drawnAt[designFor(port)] ?? wayPicture(port.id);
  return stop?.startsWith('station/') ? `/encyclopedia/index/${fileOf(stop)}.webp` : undefined;
}

/** Execution clears the picker selection. Follow the actual berth from then on. */
export function voyageMark(mark: CourseMark | undefined, planning: boolean, port?: Port): CourseMark | undefined {
  if (!mark || mark.stop || planning || port?.id !== mark.world) return mark;
  return { world: mark.world, stop: facilityKey(port), name: port.name };
}

/** A chart station has a port name only at the town's own berth. */
export function previewDestination(mark: CourseMark) {
  const town = townOn(mark.world);
  if (town && mark.stop && destination(town.id)?.stop === mark.stop) return town.name;
  return mark.name ?? spotName(mark.world);
}

/** The same on a small key, by the name its pod has in the ring of places: Ceres, and not the berth there. */
export function markLabel(mark: CourseMark) {
  const town = townOn(mark.world);
  return town && mark.stop && destination(town.id)?.stop === mark.stop ? spotName(mark.world) : mark.name ?? spotName(mark.world);
}

/** Another station on the same world still needs the shortcut to the job's port. */
export function reviewingOrder(order: Pick<Order, 'go' | 'to'>, mark?: CourseMark) {
  if (order.go !== 'course' || !mark || order.to !== mark.world) return false;
  const town = townOn(order.to);
  return !town || destination(town.id)?.stop === mark.stop;
}
