import { createEffect, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { towns } from '~/lib/uncharted/towns';
import { cr } from '~/lib/uncharted/types';
import { ShuttleWork } from './Earnings';
import { Icon } from './icons';
import { day, usePlay, type Ui } from './play';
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

  return (
    <dialog ref={dialog} class="uc-shore-runs" aria-label="Shuttle dispatch">
      <header>
        <Icon name="wren" size={28} />
        <div>
          <h2>Shuttle dispatch</h2>
          <p>{towns[game().call!.town].name} · {day(now())}</p>
        </div>
        <b>{cr(game().purse)}</b>
        <button aria-label="Close shuttle dispatch" onClick={close}><Glyph name="close" size={20} /></button>
      </header>
      <nav aria-label="Shuttle desk">
        <button aria-pressed={props.ui.dispatch() === 'dispatch' ? 'true' : 'false'}
          onClick={() => props.ui.setDispatch('dispatch')}>Dispatch</button>
        <button aria-pressed={props.ui.dispatch() === 'activity' ? 'true' : 'false'}
          onClick={() => props.ui.setDispatch('activity')}>
          {runsOf(game()).length ? 'In flight · ' + runsOf(game()).length : 'Returns'}
        </button>
      </nav>
      <div class="uc-shore-scroll" ref={scroll}>
        <ShuttleWork deck={props.deck} ui={props.ui} />
      </div>
    </dialog>
  );
}
