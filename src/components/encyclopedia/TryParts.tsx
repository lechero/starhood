import { createMemo, createSignal, onSettled } from 'solid-js';
import { FittingBench, type BenchDesk } from '~/components/fitting/FittingBench';
import { Glyph } from '~/components/ui/icons';
import { roles } from '~/engine/black-ship/roles';
import { refittable, shipFor, shipToTry } from '~/engine/part-pages';
import { startChanges } from '~/lib/fitting/class-frames';
import { partById } from '~/lib/fitting/components';
import { loadoutOf } from '~/lib/fitting/locker';

const ships = refittable.map((ship) => ({ id: ship.id, name: ship.frame.name }));

/** The fitting screen with every part free. Nothing is bought, and nothing is
 * kept. It opens on a ship, or on a part that is already on a ship. */
export default function TryParts(props: { ship?: string; part?: string; close: () => void }) {
  let dialog!: HTMLDialogElement;
  const trial = createMemo(() => (props.part ? shipFor(props.part) : undefined));
  const [id, choose] = createSignal<string>(() => trial()?.ship.id ?? props.ship ?? 'aurora');
  const [said, say] = createSignal(() => {
    const part = props.part && trial() ? partById(props.part)!.name + ' is on her. ' : '';
    return part + 'Every part is free here, and nothing is kept.';
  });
  const desk = createMemo((): BenchDesk => {
    const ship = shipToTry(id())!,
      first = startChanges(ship.hull),
      // She opens as a captain first takes her: a yard leaves some rings empty, and her first owner did not.
      standard = first ? loadoutOf(ship, first) : ship.standard,
      on = trial();
    const now = on?.ship.id === id() ? { ...standard, fit: { ...standard.fit, [on.mount]: props.part! } } : standard;
    return { ships, ship, choose, now, say, kept: roles };
  });
  onSettled(() => {
    dialog.showModal();
  });
  return (
    <dialog ref={(el) => (dialog = el)} class="en-try" aria-label="Try parts on a ship" onClose={() => props.close()}>
      <header>
        <h2>Try parts</h2>
        <p role="status">{said()}</p>
        <button aria-label="Close" onClick={() => dialog.close()}>
          <Glyph name="close" size={16} />
        </button>
      </header>
      <div>
        <FittingBench desk={desk()} />
      </div>
    </dialog>
  );
}
