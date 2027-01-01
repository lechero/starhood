import { For, Show, createMemo } from 'solid-js';
import { lookAhead, lookName, type Look, type LookGroup } from '~/engine/chart-look';
import { Glyph } from '~/components/ui/icons';
import { useDeckWord } from './deck-words';
import { DeckIcon } from './deck-icons';
import './look-bar.css';

/** Where the chart is looked from, and what it is turned towards. */
export function LookBar(props: {
  look: Look;
  places: LookGroup[];
  /** What her own ship is called here. */
  ship: string;
  /** Turned by hand, and no longer on what it was looking at. */
  turned: boolean;
  /** Where she is bound, to look towards when nothing else is said. */
  bound?: string;
  change: (look: Look) => void;
  close: () => void;
}) {
  const name = (key: string) => lookName(key, props.ship) ?? 'Out of sight';
  const from = createMemo(() => props.look.from);
  const to = createMemo(() => props.look.to ?? '');
  const options = (skip: () => string) => (
    <For each={props.places} keyed={false}>
      {(group) => (
        <optgroup label={group().name}>
          <For each={group().places} keyed={false}>
            {(place) => (
              <option value={place().key} disabled={place().key === skip()}>
                {place().name}
              </option>
            )}
          </For>
        </optgroup>
      )}
    </For>
  );
  let towards!: HTMLSelectElement;
  useDeckWord('look');
  return (
    <div class="lb" role="group" aria-label="Look from one place towards another">
      <label title="The place in the middle of the view">
        <small>From</small>
        <span>{name(from())}</span>
        <Glyph name="down" size={12} />
        <select
          aria-label="Look from"
          value={from()}
          onChange={(event) => {
            const key = event.currentTarget.value;
            props.change({ from: key, to: to() === key ? lookAhead(key, props.bound) : to() || undefined });
          }}
        >
          {options(() => '')}
        </select>
      </label>
      <button
        class="lb-swap"
        aria-label="Swap the two places"
        title="Look back the other way"
        disabled={!to()}
        onClick={() => props.change({ from: to(), to: from() })}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 9h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" />
        </svg>
      </button>
      <label title="What the view is turned towards">
        <small>Towards</small>
        <span>{to() ? name(to()) : 'Any way'}</span>
        <Glyph name="down" size={12} />
        <select
          ref={towards}
          aria-label="Look towards"
          value={to()}
          onChange={(event) => props.change({ from: from(), to: event.currentTarget.value || undefined })}
        >
          <option value="">Any way · turn by hand</option>
          {options(from)}
        </select>
      </label>
      <Show when={to() && props.turned}>
        <button
          class="lb-aim"
          aria-label={'Turn back to ' + name(to())}
          title={'Turn back to ' + name(to())}
          onClick={() => {
            // This key goes once the view is back on it.
            towards.focus();
            props.change({ from: from(), to: to() });
          }}
        >
          <DeckIcon name="look" size={18} />
        </button>
      </Show>
      <button class="lb-close" aria-label={'Back to ' + props.ship} title={'Back to ' + props.ship} onClick={() => props.close()}>
        <Glyph name="close" size={15} />
      </button>
    </div>
  );
}
