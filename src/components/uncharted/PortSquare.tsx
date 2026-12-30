import { For, Show } from 'solid-js';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { squareArt, stallArt } from '~/lib/uncharted/squares';
import type { PlaceId } from '~/lib/uncharted/types';
import { placeLines } from '~/lib/uncharted/words';
import { Icon, Mark } from './icons';
import './square.css';

// Both the street and the compact directory follow the order used by the number keys.
export function PortSquare(props: { town: Town; visit: (place: PlaceId) => void; waits: (place: PlaceId) => boolean }) {
  const art = () => squareArt[props.town.id];
  const name = (p: PlaceId) => placeName(props.town, p);
  const keeper = (p: PlaceId) => keepers[props.town.keepers[p]!].name;
  return (
    <div class="uc-square">
      <nav class="uc-street" aria-label="Places">
        <img
          class="uc-paving"
          width="1920"
          height="1080"
          src={art().small}
          srcset={art().small + ' 960w, ' + art().file + ' 1920w'}
          sizes="(max-width: 600px) 480px, 100vw"
          alt={art().alt}
        />
        <For each={props.town.places}>
          {(p, i) => {
            const spot = () => art().spots[p]!;
            return (
              <button
                class="uc-stall"
                style={{ left: spot()[0] + '%', top: spot()[1] + '%' }}
                onClick={() => props.visit(p)}
                aria-keyshortcuts={String(i() + 1)}
                aria-label={name(p) + ' · ' + keeper(p) + (props.waits(p) ? ' · Something waits here' : '')}
                aria-description={placeLines[p]}
                title={keeper(p) + ' · ' + placeLines[p]}
                data-waits={props.waits(p) ? 'true' : undefined}
              >
                <Show when={stallArt(props.town, p)} fallback={<Mark size={42} />}>
                  {(file) => <img src={file()} alt="" draggable="false" />}
                </Show>
                <span><kbd>{i() + 1}</kbd><Icon name={p} size={16} /><b>{name(p)}</b></span>
              </button>
            );
          }}
        </For>
      </nav>
      <nav class="uc-directory" aria-label="Port directory">
        <For each={props.town.places}>
          {(p, i) => (
            <button onClick={() => props.visit(p)} data-waits={props.waits(p) ? 'true' : undefined}>
              <kbd>{i() + 1}</kbd>
              <Icon name={p} />
              <span><b>{name(p)}</b><small>{placeLines[p]}</small></span>
              <Show when={props.waits(p)}><i title="Something waits here" /></Show>
            </button>
          )}
        </For>
      </nav>
    </div>
  );
}
