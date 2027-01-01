import { For, Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { wagesPerDay } from '~/lib/uncharted/crew';
import { payOf } from '~/lib/uncharted/jobs';
import { cr, daysOf } from '~/lib/uncharted/types';
import { BoardBlank, BoardHead } from './BoardHead';
import { Icon } from './icons';
import { day, usePlay, type Ui } from './play';
import { accountName, accounts, daysPaid } from './purse-accounts';
import { FleetCard } from './WayTrades';
import './purse.css';

const signed = (amount: number) => (amount < 0 ? '−' + cr(-amount) : '+' + cr(amount));

/** The purse: what it has to carry, what each kind of business came to, and every booking under that. */
export function PurseBoard(props: { deck: DeckFrame; ui: Ui; earn?: () => void }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const wages = () => wagesPerDay(game());
  const paid = () => daysPaid(game());
  const signedFor = createMemo(() => game().jobs.reduce((n, job) => n + payOf(game(), job), 0));
  const sums = createMemo(() => accounts(game().ledger));
  return (
    <>
      <BoardHead board="ledger" title={'Purse ' + cr(game().purse)} sub={cr(wages()) + ' a day in wages'}
        onClose={() => props.ui.setBoard(undefined)} />
      <div class="uc-scroll">
        <dl class="uc-gauges uc-purse-state">
          <div data-low={paid() !== undefined && paid()! < 14}>
            <dt><Icon name="crew" size={14} />Wages last</dt><dd>{paid() === undefined ? 'No crew' : daysOf(paid()!)}</dd>
          </div>
          <div data-low={game().owed > game().purse}>
            <dt><Icon name="clock" size={14} />Crew is owed</dt><dd>{cr(game().owed)}</dd>
          </div>
          <div><dt><Icon name="jobs" size={14} />Jobs will pay</dt><dd>{cr(signedFor())}</dd></div>
        </dl>
        <FleetCard deck={props.deck} ui={props.ui} />
        <Show when={sums().list.length} fallback={
          <BoardBlank icon="purse" title="Nothing booked yet"
            text="Every pay and every bill is written down here, so you can see what earns and what costs.">
            <Show when={props.earn}>{earn => <button class="uc-go" onClick={() => earn()()}><Icon name="wren" size={18} />Find paying work</button>}</Show>
          </BoardBlank>
        }>
          <section class="uc-accounts" aria-label="What each account came to">
            <p><span data-sign="in">{signed(sums().came)}</span> came in · <span data-sign="out">{signed(-sums().went)}</span> went out</p>
            <ul>
              <For each={sums().list} keyed={one => one.kind}>{one => (
                <li data-sign={one().amount < 0 ? 'out' : 'in'} style={{ '--share': one().share }}>
                  <span>{accountName(one().kind)}</span><b>{signed(one().amount)}</b>
                </li>
              )}</For>
            </ul>
          </section>
          <table class="uc-table uc-ledger">
            <tbody>
              <For each={game().ledger.slice(0, 80)}>
                {(row) => (
                  <tr>
                    <td>{day(row.at)}</td>
                    <th>{accountName(row.kind)}</th>
                    <td>{row.kind === 'Berth' ? row.text.replace(/^Berth at /, 'Docking fees at ') : row.text}</td>
                    <td data-sign={row.amount < 0 ? 'out' : 'in'}>{signed(row.amount)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Show>
      </div>
    </>
  );
}
