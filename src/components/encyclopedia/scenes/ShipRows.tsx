import { For, Show, createMemo } from 'solid-js';
import type { Shape } from './from-above';

export type Row = Shape & {
  id: string;
  name: string;
  /** What stands under the name, before the length. */
  note: string;
  metres: number;
  /** Something to compare with, which has no page here. */
  plain?: true;
};

/** Ships from above, one under the other. On one scale, or each drawn to fit. */
export function ShipRows(props: { rows: readonly Row[]; scaled: boolean; open: (id: string) => void }) {
  const longest = createMemo(() => Math.max(1, ...props.rows.map((row) => row.metres)));
  const inside = (row: Row) => (
    <>
      <span>
        {row.name}
        <small>
          {row.note} · {row.metres.toLocaleString('en-US')} m
        </small>
      </span>
      <svg
        viewBox={`0 ${-row.wide / 2} 1000 ${row.wide}`}
        style={{ width: props.scaled ? (100 * row.metres) / longest() + '%' : '100%' }}
        preserveAspectRatio="xMinYMid meet"
        aria-hidden="true"
      >
        <path d={row.path} />
      </svg>
    </>
  );
  return (
    <ol class="en-rows" data-scaled={props.scaled}>
      <For each={props.rows} keyed={(row) => row.name}>
        {(row) => (
          <li>
            <Show when={!row().plain} fallback={<div>{inside(row())}</div>}>
              <button onClick={() => props.open(row().id)}>{inside(row())}</button>
            </Show>
          </li>
        )}
      </For>
    </ol>
  );
}
