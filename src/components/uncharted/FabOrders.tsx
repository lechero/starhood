import { For, Show, createMemo } from 'solid-js';
import { kitWords } from '~/lib/uncharted/bases';
import { forDrawings, lengthOf, makersFor, plantsFor, setMaker } from '~/lib/uncharted/fab-orders';
import { bays } from '~/lib/uncharted/bays';
import { pieces } from '~/lib/uncharted/fab-pieces';
import { prints } from '~/lib/uncharted/fab-prints';
import { goodsIn } from '~/lib/uncharted/rooms';
import { powersOf } from '~/lib/uncharted/powers-standing';
import { cr, daysOf, type Did, type Game } from '~/lib/uncharted/types';
import './company.css';
import './fab.css';

// An order by the piece, beside the contract it is: which of our bases would
// do it, what that costs them, and what we take for it.

type Run = (move: (game: Game) => Did) => void;
/** Which bases could make it, how long each takes and what the way costs. Signed, each can be put on it or taken off. */
export function FabOrder(props: { id: string; game: Game; run: Run }) {
  const order = createMemo(() => { const p = powersOf(props.game); return [...p.signed, ...p.offers].find((c) => c.id === props.id && c.piece); });
  return (
    <Show when={order()}>{(c) => {
      const makers = createMemo(() => makersFor(props.game, c())), piece = () => pieces[c().piece!], need = createMemo(() => plantsFor(c())), on = createMemo(() => makers().filter((m) => m.on).length);
      return (
        <div class="uc-fab-order">
          <p>{piece().word}</p>
          <ul class="uc-co-rows" aria-label="Bases that could make it">
            <For each={makers()} keyed={(m) => m.site} fallback={<li><span><small>No base of ours has a {bays[piece().plant].name.toLowerCase()} any more.</small></span></li>}>{(m) =>
              <li data-state={m().on ? 'open' : 'rests'}>
                <span><b>{m().name}</b>
                  <small>{m().hold ?? [c().signed === undefined || !m().on ? 'alone ' + daysOf(m().days) : 'at work on it', 'freight ' + cr(m().haul) + ' each', m().gives > 0 ? 'gives up ' + cr(m().gives) + ' of its own goods' : ''].filter(Boolean).join(' · ')}</small>
                  <Show when={!m().hold && goodsIn(m().lacks).length}><small>lacks {kitWords(m().lacks)}</small></Show>
                </span>
                <Show when={c().signed !== undefined}>
                  <button class="uc-counter-action" data-quiet={m().on} aria-pressed={m().on ? 'true' : 'false'} disabled={!!m().hold} onClick={() => { const { id } = props, { site, on } = m(); props.run((game) => setMaker(game, id, site, !on)); }}>{m().on ? 'Take it off' : 'Put it on'}</button>
                </Show>
              </li>
            }</For>
          </ul>
          <Show when={need() > Math.max(1, on()) && c().signed === undefined}><p data-warn>{daysOf(Math.round(lengthOf(c().piece!)))} of work for each. One {bays[piece().plant].name.toLowerCase()} of the first size is too slow for it: it takes {need()}, or a larger one.</p></Show>
          <Show when={c().signed === undefined && c().print}>{(print) =>
            <div class="uc-fab-pay" role="group" aria-label="What we take for it">
              <button aria-pressed={c().forPrint ? 'false' : 'true'} onClick={() => { const { id } = props; props.run((game) => forDrawings(game, id, false)); }}><b>{cr(c().prize)}</b><small>at the end</small></button>
              <button aria-pressed={c().forPrint ? 'true' : 'false'} onClick={() => { const { id } = props; props.run((game) => forDrawings(game, id, true)); }}><b>{prints[print()].name}</b><small>the drawings, in place of it. {prints[print()].opens}</small></button>
            </div>
          }</Show>
        </div>
      );
    }}</Show>
  );
}
