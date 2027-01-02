import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { bayHold, bayList, bayPrice, canRest, dropBay, growBay, orderBay, restBay } from '~/lib/uncharted/bays';
import { kitWords } from '~/lib/uncharted/bases';
import type { BayId } from '~/lib/uncharted/company-types';
import { baseView, growWords, sizedName } from '~/lib/uncharted/company-views';
import { cradleView, waysOf, type Fix, type Side, type Way } from '~/lib/uncharted/fab-plant';
import { goodsNames } from '~/lib/uncharted/goods';
import { fullHere, onMoon } from '~/lib/uncharted/moon-works';
import { freightOf } from '~/lib/uncharted/port-kit';
import { daysOf, type Deed, type Did, type Game } from '~/lib/uncharted/types';
import { Sure } from './CompanyKeys';
import { Icon } from './icons';
import './company.css';
import './fab.css';

// A base as one story, from the rock to what leaves it: what goes into each
// plant, what comes out and for whom, and under a plant that waits the reason
// and the order that mends it.

type Run = (move: (game: Game) => Did) => void;
type Props = { game: () => Game; deed: Deed; run: Run };
const rate = (pods: number) => String(Math.round(pods * (pods < 0.1 ? 100 : 10)) / (pods < 0.1 ? 100 : 10));

/** The orders that would help, each one press, with what it brings and when. */
export function Fixes(props: { fixes: Fix[]; run: Run }) {
  return (
    <For each={props.fixes} keyed={(fix) => fix.key}>{(fix) =>
      <div class="uc-fix">
        <button class="uc-counter-action" data-quiet={fix().quiet} disabled={!!fix().hold} onClick={() => { const { go } = fix(); props.run(go); }}>{fix().label}</button>
        <Show when={fix().hold ?? fix().note}>{(note) => <small>{note()}</small>}</Show>
      </div>
    }</For>
  );
}

function Sides(props: { sides: Side[]; out?: boolean }) {
  return (
    <ul class="uc-way-side" data-out={!!props.out}>
      <For each={props.sides} keyed={(side) => side.goods}>{(side) =>
        <li data-low={side().low} title={goodsNames[side().goods] + ': ' + side().has + ' in store, ' + side().note}>
          <img src={freightOf(side().goods).small} alt="" />
          <span><b>{goodsNames[side().goods]}</b><em data-sign={props.out ? 'in' : 'out'}>{side().aDay ? (props.out ? '+' : '−') + rate(side().aDay) : '·'}</em>{' '}<small>{side().has} here{side().note ? ' · ' + side().note : ''}</small></span>
        </li>
      }</For>
    </ul>
  );
}
function WayRow(props: { way: Way; open: boolean; turn: () => void; run: Run; site: string }) {
  return (
    <li class="uc-plant-way" data-state={props.way.state} data-part={'way/' + props.way.key}>
      <button class="uc-way-top" aria-expanded={props.open ? 'true' : 'false'} disabled={!props.way.rows.length} onClick={() => props.turn()}>
        <span><strong>{props.way.name}</strong><small>{props.way.word}</small></span>
        <Show when={props.way.rows.length}><Glyph name="down" size={14} /></Show>
      </button>
      <div class="uc-way-flow" data-only={props.way.ins.length && props.way.outs.length ? undefined : props.way.ins.length ? 'in' : 'out'}>
        <Show when={props.way.ins.length}><Sides sides={props.way.ins} /></Show>
        <Show when={props.way.ins.length && props.way.outs.length}><i class="uc-way-belt" aria-hidden="true" style={{ '--share': String(props.way.share) }} /></Show>
        <Show when={props.way.outs.length}><Sides sides={props.way.outs} out /></Show>
      </div>
      <Show when={props.way.why}><p data-warn={props.way.state === 'slow'}>{props.way.why}</p></Show>
      <Fixes fixes={props.way.fixes} run={props.run} />
      <Show when={props.open}><BayControls rows={props.way.rows} site={props.site} run={props.run} /></Show>
    </li>
  );
}
/** One bay after another: enlarge it, let it rest, or take an order back. */
function BayControls(props: { rows: Way['rows']; site: string; run: Run }) {
  return (
    <ul class="uc-co-rows">
      <For each={props.rows} keyed={(row) => row.index}>{(row) =>
        <li data-state={row().state}>
          <span><b>{sizedName(row().id, row().level)}{row().n > 1 ? ' × ' + row().n : ''}</b><small>{row().word}</small></span>
          <Show when={row().state === 'waits'}><Sure label="Take back" ask="Nothing is lost by it." yes="Take back" onYes={() => { const at = props.site, { index } = row(); props.run((game) => dropBay(game, at, index)); }} /></Show>
          <Show when={row().grows === 'can'}><Sure label="Enlarge" ask={growWords(row().id, row().level as 0 | 1, row().ran)} yes="Order the parts" onYes={() => { const at = props.site, { index } = row(); props.run((game) => growBay(game, at, index)); }} /></Show>
          <Show when={row().grows === 'waits'}><Sure label="Take back" ask="It stays the size it is. Nothing is lost by it." yes="Take back" onYes={() => { const at = props.site, { index } = row(); props.run((game) => dropBay(game, at, index)); }} /></Show>
          <Show when={canRest(row().id) && (row().state === 'open' || row().state === 'rests')}>
            <button class="uc-counter-action" data-quiet={row().state === 'open'} onClick={() => { const at = props.site, { index, state } = row(); props.run((game) => restBay(game, at, index, state === 'open')); }}>{row().state === 'rests' ? 'Run again' : 'Stand still'}</button>
          </Show>
        </li>
      }</For>
    </ul>
  );
}

/** What works in a base, and the picker for the next bay. */
export function PlantView(props: Props) {
  const ways = createMemo(() => waysOf(props.game(), props.deed));
  const [open, turn] = createSignal('');
  return (
    <section class="uc-co-part uc-plant" data-part="plant">
      <h4>From the rock to the dock <span>a day</span></h4>
      <ol class="uc-plant-ways">
        <For each={ways()} keyed={(way) => way.key}>{(way) =>
          <WayRow way={way()} open={open() === way().key} turn={() => turn((now) => (now === way().key ? '' : way().key))} run={props.run} site={props.deed.site} />
        }</For>
      </ol>
      <NextBay {...props} />
    </section>
  );
}
/** The bays that can be ordered now, and behind one more press those that cannot, with the reason. */
function NextBay(props: Props) {
  const [picking, setPicking] = createSignal(false);
  const [all, showAll] = createSignal(false);
  const view = createMemo(() => baseView(props.game(), props.deed));
  const site = () => props.deed.site;
  const list = createMemo(() => (picking() ? bayList.filter((kind) => kind.id !== 'massdriver' || fullHere(site())).map((kind) => ({ kind: onMoon(site(), kind), hold: bayHold(props.game(), site(), kind.id) })) : []));
  const shown = createMemo(() => { const can = list().filter((one) => !one.hold); return all() || !can.length ? [...can, ...list().filter((one) => one.hold)] : can; });
  const order = (id: BayId) => { const at = site(); props.run((game) => orderBay(game, at, id)); };
  return (
    <Show when={view().taken < view().of} fallback={<p class="uc-hint">{fullHere(site()) ?? 'All ' + view().of + ' bays of this rock are taken.'}</p>}>
      <button class="uc-counter-action" aria-expanded={picking() ? 'true' : 'false'} onClick={() => setPicking((on) => !on)}><Icon name="bases" size={17} />{picking() ? 'Put the list away' : 'Order a bay · room for ' + (view().of - view().taken)}</button>
      <Show when={picking()}>
        <div class="uc-co-picker">
          <For each={shown()} keyed={(one) => one.kind.id}>{(one) =>
            <button disabled={!!one().hold} onClick={() => order(one().kind.id)}>
              <strong>{one().kind.name}<b>{bayPrice(one().kind.id)}</b></strong>
              <span>{one().kind.does}</span>
              <small>{kitWords(one().kind.kit)} · {daysOf(one().kind.days)}</small>
              <small class="uc-co-gives">
                <i data-sign={one().kind.power < 0 ? 'out' : 'in'}>{(one().kind.power < 0 ? '−' : '+') + Math.abs(one().kind.power)} power</i>
                <Show when={one().kind.people}><i data-sign={one().kind.people < 0 ? 'out' : 'in'}>{(one().kind.people < 0 ? '−' : '+') + Math.abs(one().kind.people)} people</i></Show>
              </small>
              <Show when={one().hold}><small data-warn>{one().hold}</small></Show>
            </button>
          }</For>
        </div>
        <Show when={!all() && shown().length < list().length}><button class="uc-counter-action" data-quiet onClick={() => showAll(true)}>{list().length - shown().length} more that cannot be cut here yet</button></Show>
        <p class="uc-hint">The price is what the parts cost about. Our ships buy and bring them, and the drill begins when they are there.</p>
      </Show>
    </Show>
  );
}

/** What the base lays down for somebody else. */
export function CradleCard(props: Props & { go: (order: string) => void }) {
  const view = createMemo(() => cradleView(props.game(), props.deed));
  return (
    <Show when={view()}>{(v) =>
      <section class="uc-co-part uc-cradle" data-part="cradle">
        <h4>On an order <span>{v().laid === undefined ? 'waits' : Math.round(100 * v().laid!) + '%'}</span></h4>
        <p><b>{v().title}.</b> {v().word}</p>
        <Show when={v().laid !== undefined} fallback={
          <ul class="uc-co-kit">
            <For each={v().lacks} keyed={(part) => part.goods}>{(part) => <li data-done={part().has >= part().want}><span>{goodsNames[part().goods]}</span><b>{part().has} / {part().want}</b></li>}</For>
          </ul>
        }>
          <div class="uc-level" role="meter" aria-label={'The ' + v().name + ' on the cradle'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * v().laid!)}><i style={{ width: 100 * v().laid! + '%' }} /></div>
        </Show>
        <Fixes fixes={v().fixes} run={props.run} />
        <button class="uc-counter-action" data-quiet onClick={() => props.go(v().id)}><Icon name="deed" size={17} />The order</button>
      </section>
    }</Show>
  );
}
