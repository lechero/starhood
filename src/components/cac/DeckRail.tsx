import { For } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { CacDesk } from './desk';

/** The squadrons aboard: who can go, who is out and who is coming home. */
export function DeckRail(props: { desk: CacDesk }) {
  const held = () => !!props.desk.air().result;
  return (
    <section class="cac-deck" aria-label="Flight deck">
      <For each={props.desk.air().squadrons} keyed={false}>
        {(squadron) => (
          <div class="cac-squadron" data-stage={squadron().stage}>
            <span>
              <strong>{squadron().call}</strong>
              <small>
                {squadron().stage} · {squadron().out ? squadron().out + ' out' : squadron().ready + ' ready'}
              </small>
            </span>
            <button
              aria-label={'Launch a flight of ' + squadron().name}
              disabled={held() || !squadron().ready}
              onClick={() => props.desk.controls().deploy('eagles', false, squadron().index)}
            >
              <Glyph name="rocket" size={15} /> Flight
            </button>
            <button
              aria-label={'Launch all of ' + squadron().name}
              disabled={held() || !squadron().ready}
              onClick={() => props.desk.controls().deploy('eagles', true, squadron().index)}
            >
              All
            </button>
            <button
              aria-label={'Recall ' + squadron().name}
              disabled={!squadron().out || squadron().returning === squadron().out}
              onClick={() => props.desk.controls().recall({ squadron: squadron().index })}
            >
              Recall
            </button>
          </div>
        )}
      </For>
    </section>
  );
}
