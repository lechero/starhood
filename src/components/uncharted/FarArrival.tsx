import { For, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { pipPortrait } from '~/lib/uncharted/faces';
import { arrivalShot, farArrivals } from '~/lib/uncharted/far-arrivals';
import { towns } from '~/lib/uncharted/towns';
import type { FarTownId } from '~/lib/uncharted/types';

/** In at a port beyond the belt for the first time: the place itself, and a few words under it. */
export function FarArrival(props: { town: FarTownId; deck: DeckFrame; close: () => void }) {
  useDeckWord('filmed');
  onSettled(() => {
    const deck = props.deck;
    deck.watchShip();
    deck.film(arrivalShot);
    return () => deck.film();
  });
  const open = (dialog: HTMLDialogElement) => {
    queueMicrotask(() => { if (dialog.isConnected && !dialog.open) dialog.showModal(); });
  };
  const place = () => farArrivals[props.town];
  return (
    <dialog class="uc-filmed uc-far" ref={open} aria-label={towns[props.town].name} onCancel={() => props.close()} onClose={() => props.close()}
      onKeyDown={event => event.stopPropagation()}>
      <header><small>{place().over}</small><h2>{towns[props.town].name}</h2></header>
      <article class="uc-far-card">
        <For each={place().lines}>{line => <p>{line}</p>}</For>
        <footer>
          <img src={pipPortrait} alt="Pip" width="44" height="44" />
          <p>{place().pip}</p>
          <button class="uc-go" autofocus onClick={() => props.close()}>Go in <span aria-hidden="true">→</span></button>
        </footer>
      </article>
    </dialog>
  );
}
