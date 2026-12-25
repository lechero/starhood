import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { AdmiralBoard } from './AdmiralDock';
import './admiral-boards.css';

// The boards are one desk: what threatens, what pays to deal with it, and
// the books. Each board carries this switch at its head, so one turns into
// another without leaving the chart.
export interface BoardTab {
  key: AdmiralBoard;
  name: string;
  // What the board would say, in a word or two.
  word: string;
  ink?: string;
  shortcut: string;
}
// The contract in hand, said on the boards that are not about it.
export interface BoardHunt {
  place: string;
  word: string;
  bounty: string;
  // How far a sweep has come, from 0 to 1, while one runs.
  progress?: number;
  open: () => void;
}

export function BoardSwitch(props: {
  board: AdmiralBoard;
  tabs: BoardTab[];
  change: (board: AdmiralBoard) => void;
  hunt?: BoardHunt;
}) {
  return (
    <div class="bs">
      <nav class="bs-tabs" aria-label="Boards">
        <For each={props.tabs} keyed={false}>
          {(tab) => (
            <button
              aria-pressed={props.board === tab().key ? 'true' : 'false'}
              aria-keyshortcuts={tab().shortcut}
              title={tab().name + ' · ' + tab().shortcut + ' to open'}
              style={{ '--ink': tab().ink }}
              onClick={() => props.change(tab().key)}
            >
              <b>{tab().name}</b>
              <small>{tab().word}</small>
            </button>
          )}
        </For>
      </nav>
      <Show when={props.board !== 'contracts' && props.hunt}>
        {(hunt) => (
          <button class="bs-hunt" title="Open the contract" onClick={() => hunt().open()}>
            <Glyph name="flag" size={14} />
            <span>
              <b>Bounty · {hunt().place}</b>
              <small>{hunt().word}</small>
            </span>
            <em>{hunt().bounty}</em>
            <Show when={hunt().progress !== undefined}>
              <i>
                <u style={{ width: (100 * (hunt().progress ?? 0)).toFixed(1) + '%' }} />
              </i>
            </Show>
          </button>
        )}
      </Show>
    </div>
  );
}
