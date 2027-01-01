import { Show, createEffect, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { PortBanner } from './PortBanner';
import { ShuttleActivity } from './Earnings';
import { ShuttleRuns } from './ShuttleRuns';
import { beside } from './held-dialog';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { dateAt } from '~/lib/uncharted/readings';
import './dispatch.css';

/** The room stays mounted behind the desk. A visit to the flight camera
 * restores the same room and the Activity tab through the shore UI. */
export function ShoreDispatch(props: { deck: DeckFrame; ui: Ui }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  let dialog!: HTMLDialogElement;
  let scroll!: HTMLDivElement;
  const close = () => props.ui.setDispatch();
  onSettled(() => {
    const cancel = (event: Event) => {
      event.preventDefault();
      close();
    };
    dialog.addEventListener('cancel', cancel);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('cancel', cancel);
      dialog.close();
    };
  });
  // A phone can be scrolled several offers down. Reveal the confirmation
  // and next assignment on launch, without jumping when a pilot returns.
  createEffect(
    () => props.ui.dispatch() === 'dispatch' ? (game().shuttle?.served.length ?? 0) : -1,
    () => { scroll.scrollTo(0, 0); },
  );

  useDeckWord('port-desk');
  return (
    <dialog ref={dialog} class="uc-port-desk uc-shore-runs" aria-label="Shuttle dispatch"
      onClick={e => { if (beside(dialog, e)) close(); }}>
      <PortBanner title="Shuttles" town={game().call!.town} when={dateAt(game(), now())} credits={game().purse}
        closeLabel="Close shuttle dispatch" onClose={close} />
      <div class="uc-office">
        <nav aria-label="Shuttle desk">
          <button aria-pressed={props.ui.dispatch() === 'dispatch' ? 'true' : 'false'}
            onClick={() => props.ui.setDispatch('dispatch')}>
            <Icon name="wren" /> Dispatch
          </button>
          <button aria-pressed={props.ui.dispatch() === 'activity' ? 'true' : 'false'}
            onClick={() => props.ui.setDispatch('activity')}>
            <Icon name="clock" /> {runsOf(game()).length ? 'In flight · ' + runsOf(game()).length : 'Returns'}
          </button>
        </nav>
        <div class="uc-desk-scroll" ref={scroll}>
          <Show when={props.ui.dispatch() === 'activity'} fallback={<ShuttleRuns deck={props.deck} ui={props.ui} />}>
            <ShuttleActivity deck={props.deck} ui={props.ui} />
          </Show>
        </div>
      </div>
    </dialog>
  );
}
