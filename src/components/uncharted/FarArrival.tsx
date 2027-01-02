import { For, onSettled } from 'solid-js';
import { Vector3 } from 'three';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { pipPortrait } from '~/lib/uncharted/faces';
import { arrivalShot, farArrivals, shotBefore } from '~/lib/uncharted/far-arrivals';
import { towns } from '~/lib/uncharted/towns';
import type { FarTownId } from '~/lib/uncharted/types';

/** The shot for how she lies today: see `shotBefore`. */
function shotOf(deck: DeckFrame, id: string) {
  const { bodies, state, motion } = deck.status(), home = motion.pose.clone().invert();
  const find = (one?: string | null) => bodies.find(({ body }) => body.id === one);
  const seen = ({ position }: { position: readonly number[] }) => new Vector3(...position.map((x, i) => x - state.position[i])).applyQuaternion(home);
  const world = find(id);
  if (!world) return arrivalShot;
  const way = seen(world), planet = find(world.body.parentId);
  const half = (Math.asin(Math.min(1, world.body.radiusKm / way.length())) * 180) / Math.PI;
  return shotBefore(way.toArray(), half, planet && planet.body.kind !== 'star' ? seen(planet).toArray() : undefined);
}

/** In at a port beyond the belt for the first time: the place itself, and a few words under it. */
export function FarArrival(props: { town: FarTownId; deck: DeckFrame; close: () => void }) {
  useDeckWord('filmed');
  onSettled(() => {
    const deck = props.deck;
    deck.watchShip();
    deck.film(shotOf(deck, towns[props.town].world));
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
