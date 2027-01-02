import { For, Show, createMemo, createSignal } from 'solid-js';
import { marketRows, type MarketRow } from '~/lib/uncharted/company-views';
import { goodsNames } from '~/lib/uncharted/goods';
import { opensAt, swingSign } from '~/lib/uncharted/market';
import { listed } from '~/lib/uncharted/partners';
import { freightOf } from '~/lib/uncharted/port-kit';
import { othersAt } from '~/lib/uncharted/powers-views';
import { dateAt } from '~/lib/uncharted/readings';
import { many } from '~/lib/uncharted/ship-desks';
import { towns } from '~/lib/uncharted/towns';
import type { Game, TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { EnvoyHead } from './PowerCards';
import './market.css';

const FIRST = 4;
/** What goes on at the ports we know, now and in the next months: who pays more, who pays less, and until when. */
export function MarketNews(props: { game: Game; town?: TownId }) {
  const [all, showAll] = createSignal(false);
  const rows = createMemo(() => {
    const list = marketRows(props.game), here = props.town;
    return here ? [...list.filter((row) => row.town === here), ...list.filter((row) => row.town !== here)] : list;
  });
  // Who else brings things here: a price that is down has somebody's name on it.
  const others = createMemo(() => (props.town ? othersAt(props.game, props.town) : []));
  return (
    <>
    <Show when={props.game.at >= opensAt(props.game)}>
      <section class="uc-supply uc-market" data-part="market">
        <header><Icon name="news" size={22} /><div><h3>What goes on at the ports</h3><small>A price moves with it, for us and for our lines</small></div></header>
        <ul>
          <For each={all() ? rows() : rows().slice(0, FIRST)} keyed={(row) => row.id} fallback={<li data-none><p>A quiet season. Every port pays what it always paid.</p></li>}>{(row) => <Event game={props.game} row={row()} here={row().town === props.town} />}</For>
        </ul>
        <Show when={rows().length > FIRST}>
          <button class="uc-counter-action" data-quiet aria-expanded={all() ? 'true' : 'false'} onClick={() => showAll((on) => !on)}>{all() ? 'Show less' : 'Show all ' + rows().length}</button>
        </Show>
      </section>
    </Show>
    <Show when={others().length}>
      <section class="uc-supply uc-others" data-part="others">
        <header><Icon name="powers" size={22} /><div><h3>Who else sells here</h3><small>What they unload brings the price down for a month or two</small></div></header>
        <ul>
          <For each={others()} keyed={(row) => row.id}>{(row) =>
            <li><EnvoyHead id={row().head} ink={row().ink} size={42} /><span><b>{row().name}</b>, {many(row().ships, 'ship')}: {listed(row().goods.map((g) => g.name.toLowerCase()))}</span></li>
          }</For>
        </ul>
      </section>
    </Show>
    </>
  );
}
function Event(props: { game: Game; row: MarketRow; here: boolean }) {
  const when = () => (props.row.running ? 'Until ' + dateAt(props.game, props.row.until) : dateAt(props.game, props.row.from) + ' to ' + dateAt(props.game, props.row.until));
  const ours = () => props.row.rows.filter((r) => r.ours === 'makes').map((r) => goodsNames[r.goods].toLowerCase());
  return (
    <li data-sign={props.row.by < 1 ? 'less' : 'more'} data-running={props.row.running}>
      <div class="uc-market-top">
        <b>{swingSign(props.row.by)}</b>
        <span><strong>{props.here ? 'Here' : towns[props.row.town].name}: {props.row.name}</strong><small>{when()}{props.row.whisper ? ' · heard at a bar' : ''}</small></span>
      </div>
      <ul aria-label="Goods">
        <For each={props.row.rows} keyed={(r) => r.goods}>{(r) => <li data-ours={!!r().ours}><img src={freightOf(r().goods).small} alt="" />{goodsNames[r().goods]}</li>}</For>
      </ul>
      <p>{props.row.word}</p>
      <Show when={ours().length && props.row.by > 1}><p class="uc-market-ours">We make {listed(ours())}.</p></Show>
    </li>
  );
}
