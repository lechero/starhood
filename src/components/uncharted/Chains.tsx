import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { bays } from '~/lib/uncharted/bays';
import { chains, type Buyer, type Chain, type StepState } from '~/lib/uncharted/company-chains';
import { goodsNames } from '~/lib/uncharted/goods';
import { swingSign } from '~/lib/uncharted/market';
import { freightOf } from '~/lib/uncharted/port-kit';
import { cr, type Game, type GoodsId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './chains.css';

// What becomes what. A road of pictures for every finished good, each ringed by
// how far we are with it. What one base does of it is in `PlantView.tsx`.

const stateWords: Record<StepState, string> = { ours: 'we make it', slow: 'our plant waits', coming: 'its plant is on order', bought: 'sold at a port we know', none: 'not ours yet' };
const rate = (pods: number) => String(Math.round(pods * 10) / 10 || Math.round(pods * 100) / 100);

/** Every finished good as a tile, ringed by how far we are with it, and the road to the one that is picked. */
export function Chains(props: { game: Game }) {
  const list = createMemo(() => chains(props.game));
  const [picked, pick] = createSignal<GoodsId>();
  const open = createMemo(() => list().find((chain) => chain.goods === picked()) ?? list().find((chain) => !chain.done) ?? list()[0]);
  const state = (chain: Chain): StepState => (chain.done ? 'ours' : chain.steps.at(-1)!.state);
  return (
    <section class="uc-supply uc-chains" data-part="chains">
      <header><Icon name="bases" size={22} /><div><h3>What becomes what</h3><small>From the rock to what the far ports pay for</small></div></header>
      <div class="uc-chain-tiles" role="group" aria-label="Finished goods">
        <For each={list()} keyed={(chain) => chain.goods}>{(chain) =>
          <button aria-pressed={open()?.goods === chain().goods ? 'true' : 'false'} aria-label={goodsNames[chain().goods] + ': ' + stateWords[state(chain())]} onClick={() => pick(chain().goods)}><Node goods={chain().goods} state={state(chain())} /></button>
        }</For>
      </div>
      <Show when={open()}>{(chain) => <Road chain={chain()} />}</Show>
    </section>
  );
}
function Road(props: { chain: Chain }) {
  return (
    <div class="uc-chain-road" data-done={props.chain.done}>
      <div class="uc-chain-top">
        <strong>{goodsNames[props.chain.goods]}</strong>
        <Show when={props.chain.aDay > 0}><em>{rate(props.chain.aDay)} a day</em></Show>
        <Show when={props.chain.best} fallback={<small>No port we know buys it</small>}>{(best) => <Best best={best()} />}</Show>
      </div>
      <ol>
        <For each={props.chain.steps} keyed={(step) => step.goods}>{(step, i) =>
          <li>
            <Show when={i() > 0}><span class="uc-chain-link"><For each={step().also} keyed={(a) => a.goods}>{(a) => <Node goods={a().goods} state={a().state} small />}</For><Glyph name="right" size={14} /></span></Show>
            <Node goods={step().goods} state={step().state} by={step().plant && bays[step().plant!].name} />
          </li>
        }</For>
      </ol>
      <p>{props.chain.word || 'All of it is ours, from the rock up.'}</p>
      <p class="uc-chain-key" aria-hidden="true"><span><i data-state="ours" />ours</span><span><i data-state="slow" />waits</span><span><i data-state="coming" />on order</span><span><i data-state="bought" />can be bought</span><span><i data-state="none" />not yet</span></p>
    </div>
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
