import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { bays } from '~/lib/uncharted/bays';
import { chains, tradeOf, type Buyer, type Chain, type StepState } from '~/lib/uncharted/company-chains';
import { goodsNames } from '~/lib/uncharted/goods';
import { swingSign } from '~/lib/uncharted/market';
import { freightOf } from '~/lib/uncharted/port-kit';
import { cr, daysOf, type Deed, type Game, type GoodsId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './chains.css';

// What becomes what. A road of pictures for every finished good, each ringed by
// how far we are with it, and for a base what it makes, lacks and for whom.

const stateWords: Record<StepState, string> = { ours: 'we make it', slow: 'our plant waits', coming: 'its plant is on order', bought: 'sold at a port we know', none: 'not ours yet' };
const rate = (pods: number) => String(Math.round(pods * 10) / 10 || Math.round(pods * 100) / 100);

/** Every finished good from the rock up. */
export function Chains(props: { game: Game }) {
  const list = createMemo(() => chains(props.game));
  return (
    <section class="uc-supply uc-chains" data-part="chains">
      <header><Icon name="bases" size={22} /><div><h3>What becomes what</h3><small>From the rock to what the far ports pay for</small></div></header>
      <ul><For each={list()} keyed={(chain) => chain.goods}>{(chain) => <ChainCard chain={chain()} />}</For></ul>
      <p class="uc-chain-key" aria-hidden="true"><i data-state="ours" />ours<i data-state="slow" />waits<i data-state="coming" />on order<i data-state="bought" />can be bought<i data-state="none" />not yet</p>
    </section>
  );
}
function ChainCard(props: { chain: Chain }) {
  return (
    <li data-done={props.chain.done}>
      <div class="uc-chain-top">
        <strong>{goodsNames[props.chain.goods]}</strong>
        <Show when={props.chain.aDay > 0}><em>{rate(props.chain.aDay)} a day</em></Show>
        <Show when={props.chain.best} fallback={<small>No port we know buys it</small>}>{(best) => <Best best={best()} />}</Show>
      </div>
      <ol>
        <For each={props.chain.steps} keyed={(step) => step.goods}>{(step, i) =>
          <li>
            <Show when={i() > 0}><Glyph name="right" size={14} /></Show>
            <Show when={step().also.length}><span class="uc-chain-also"><For each={step().also} keyed={(a) => a.goods}>{(a) => <Node goods={a().goods} state={a().state} small />}</For></span></Show>
            <Node goods={step().goods} state={step().state} by={step().plant && bays[step().plant!].name} />
          </li>
        }</For>
      </ol>
      <Show when={props.chain.word}><p>{props.chain.word}</p></Show>
    </li>
  );
}
function Best(props: { best: Buyer }) {
  return <small>{props.best.name} <b>{cr(props.best.price)}</b><Show when={props.best.by !== 1}><i data-sign={props.best.by < 1 ? 'out' : 'in'}>{swingSign(props.best.by)}</i></Show></small>;
}
function Node(props: { goods: GoodsId; state: StepState; by?: string; small?: boolean }) {
  const label = () => (props.small ? 'with ' : '') + goodsNames[props.goods] + (props.by ? ', from the ' + props.by.toLowerCase() : '') + ': ' + stateWords[props.state];
  return (
    <span class="uc-chain-node" data-state={props.state} data-small={!!props.small} role="img" aria-label={label()} title={label()}>
      <i><img src={freightOf(props.goods).small} alt="" /></i><Show when={!props.small}><small>{goodsNames[props.goods]}</small></Show>
    </span>
  );
}

const SHOWN = 4;
/** What this base makes and for whom, and what it lacks and who has it. */
export function BaseTrade(props: { game: Game; deed: Deed }) {
  const trade = createMemo(() => tradeOf(props.game, props.deed));
  const [all, showAll] = createSignal(false);
  const cut = <T,>(rows: T[]) => (all() ? rows : rows.slice(0, SHOWN));
  return (
    <Show when={trade().makes.length || trade().lacks.length}>
      <section class="uc-co-part uc-base-trade">
        <div>
          <h4>Makes <span>a day</span></h4>
          <ul>
            <For each={cut(trade().makes)} keyed={(row) => row.goods} fallback={<li><small>Nothing that is left over</small></li>}>{(row) =>
              <li><img src={freightOf(row().goods).small} alt="" /><span><b>{goodsNames[row().goods]}</b><Show when={row().to} fallback={<Show when={row().best} fallback={<small>No port we know buys it</small>}>{(best) => <Best best={best()} />}</Show>}><small>For {row().to}</small></Show></span><em data-sign="in">+{rate(row().aDay)}</em></li>
            }</For>
          </ul>
        </div>
        <div>
          <h4>Lacks <span>a day</span></h4>
          <ul>
            <For each={cut(trade().lacks)} keyed={(row) => row.goods} fallback={<li><small>Nothing at all</small></li>}>{(row) =>
              <li data-warn={row().days < 1}><img src={freightOf(row().goods).small} alt="" /><span><b>{goodsNames[row().goods]}</b><small>{row().from ? row().from + ' has it' : 'Nobody we know has it'} · {row().days < 1 ? 'none left' : daysOf(row().days) + ' left'}</small></span><em data-sign="out">−{rate(row().aDay)}</em></li>
            }</For>
          </ul>
        </div>
        <Show when={Math.max(trade().makes.length, trade().lacks.length) > SHOWN}><button class="uc-counter-action" data-quiet aria-expanded={all() ? 'true' : 'false'} onClick={() => showAll((on) => !on)}>{all() ? 'Show less' : 'Show all of it'}</button></Show>
      </section>
    </Show>
  );
}
