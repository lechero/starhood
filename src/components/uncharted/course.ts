import { fileOf } from '~/components/encyclopedia/pictures';
import type { CourseMark } from '~/components/ship/deck-frame';
import { facilityKey, type Port } from '~/lib/flight/ship-stations';
import { destination } from '~/lib/uncharted/destinations';
import type { Order } from '~/lib/uncharted/story-script';
import { townOn } from '~/lib/uncharted/towns';

export function stationPicture(stop?: string) {
  return stop?.startsWith('station/') ? `/encyclopedia/index/${fileOf(stop)}.webp` : undefined;
}

/** Execution clears the picker selection. Follow the actual berth from then on. */
export function voyageMark(mark: CourseMark | undefined, planning: boolean, port?: Port): CourseMark | undefined {
  if (!mark || mark.stop || planning || port?.id !== mark.world) return mark;
  return { world: mark.world, stop: facilityKey(port), name: port.name };
}

/** Another station on the same world still needs the shortcut to the job's port. */
export function reviewingOrder(order: Pick<Order, 'go' | 'to'>, mark?: CourseMark) {
  if (order.go !== 'course' || !mark || order.to !== mark.world) return false;
  const town = townOn(order.to);
  return !town || destination(town.id)?.stop === mark.stop;
}
