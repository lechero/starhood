import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { bayHold, bayList, bayPrice, canRest, dropBay, flows, growBay, HULL_DAYS, layHull, leaveAt, nameBase, orderBay, restBay, takeAt, TOWN } from '~/lib/uncharted/bays';
import { counted, kitWords } from '~/lib/uncharted/bases';
import { alerts, basesOf } from '~/lib/uncharted/company';
import type { BayId, Stock, Want } from '~/lib/uncharted/company-types';
import { baseView, bayRows, callersAt, growWords, handOvers, liesBy, sizedName, slipAt, wantedAt } from '~/lib/uncharted/company-views';
import { freePods, goodsNames } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { spoken } from '~/lib/uncharted/readings';
import { hasRoom } from '~/lib/uncharted/rooms';
import { many } from '~/lib/uncharted/ship-desks';
import { cr, daysOf, goodsIds, type Deed, type GoodsId } from '~/lib/uncharted/types';
import { BoardBlank } from './BoardHead';
import { BaseTrade, Chains } from './Chains';
import { bringUp, Sure } from './CompanyKeys';
import { GalleryCut } from './GalleryDrawing';
import { Icon, type IconName } from './icons';
import { usePlay } from './play';
import { RockFace } from './RockDrawing';
import { showPart } from './RingMenu';
import type { PageProps } from './ShipPages';
import './company.css';

/** A rate with one figure behind the point, and two where it is less than a tenth. */
const rate = (pods: number) => String(Math.round(pods * (pods < 0.1 ? 100 : 10)) / (pods < 0.1 ? 100 : 10));
const wantWords: Record<Want, string> = { power: 'power', people: 'people', food: 'food', filters: 'air filters', cells: 'power cells' };

/** Every rock of ours with a drill on it, cut open. */
export function BasesPage(props: PageProps) {
  let page!: HTMLDivElement;
  const { game } = usePlay(() => props.deck, () => props.ui);
  const names = createMemo(() => basesOf(game()).map((deed) => deed.site).join('|'));
  const ids = createMemo(() => names().split('|').filter(Boolean));
  const [picked, pick] = createSignal<string>();
  const open = () => picked() ?? (ids().length === 1 ? ids()[0] : '');
  const bare = createMemo(() => game().deeds.length - ids().length);
  createEffect(() => { const aim = props.ui.aim(); return aim && ids().includes(aim) ? aim : undefined; }, (aim) => {
    if (!aim) return;
    pick(aim);
    props.ui.setAim(undefined);
    showPart(() => page, aim);
  });
  return (
    <div ref={page} class="uc-scroll uc-own-page">
      <div class="uc-office uc-counter uc-co">
        <Show when={ids().length && game().company} fallback={
          <BoardBlank icon="bases" title={ids().length ? 'A rock with a rig on it' : 'Nothing of ours on a rock'} text={ids().length
            ? 'Under the rig there is room for more: light, air and people, and then plants that make metal, food and machinery. The company orders it all by radio.'
            : 'A rig on a claim of ours is where a base begins. The belt desk knows what it takes.'}>
            <button class="uc-go" onClick={() => props.open(ids().length ? 'company' : 'belt')}><Icon name={ids().length ? 'company' : 'claim'} size={18} />{ids().length ? 'First the company' : 'To the belt'}</button>
          </BoardBlank>
        }>
          <For each={ids()}>{(id) => <BaseCard {...props} id={id} open={open() === id} turn={() => { const on = open() !== id; pick(on ? id : ''); if (on) bringUp(() => page, id); }} go={props.open} />}</For>
          <Chains game={game()} />
          <Show when={bare()}>
            <button class="uc-counter-action" data-quiet onClick={() => props.open('belt')}><Icon name="claim" size={17} />{many(bare(), 'claim')} without a rig</button>
          </Show>
        </Show>
      </div>
    </div>
  );
}

type CardProps = Pick<PageProps, 'deck' | 'ui' | 'run'> & { id: string; open: boolean; turn: () => void; go: PageProps['open'] };
function BaseCard(props: CardProps) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const deed = createMemo(() => game().deeds.find((d) => d.site === props.id));
  return (
    <Show when={deed()}>{(deed) => {
      const view = createMemo(() => baseView(game(), deed()));
      const calls = createMemo(() => alerts(game()).filter((call) => call.about === props.id).length);
      const [naming, name] = createSignal(false);
      const [draft, setDraft] = createSignal('');
      return (
        <article class="uc-supply uc-co-card uc-co-base" data-part={props.id} data-open={props.open}>
          <div class="uc-co-top">
            <button class="uc-co-head" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.turn()}>
              <Show when={view().rock}>{(rock) => <RockFace rock={rock()} size={54} />}</Show>
              <span>
                <strong>{view().name}</strong>
                <small>{view().ore ? goodsNames[view().ore!] : 'No ore'}{view().rock ? ' · ' + view().rock!.metres + ' m' : ''}</small>
                <em>{view().town ? 'A town of ' + view().people + ' people' : view().people ? view().people + ' people live here' : view().taken ? 'Nobody lives here yet' : 'A rig and a bunker'}</em>
              </span>
              <Show when={calls()}>{(n) => <i class="uc-co-alarm" role="img" aria-label={many(n(), 'thing') + ' to look at'}>{n()}</i>}</Show>
              <Glyph name="down" size={16} />
            </button>
          </div>
          <Show when={props.open}>
            <div class="uc-co-body">
              <Show when={view().rock}>{(rock) => <GalleryCut game={game()} deed={deed()} rock={rock()} />}</Show>
              <Show when={deed().gallery}>
                <Show when={naming()} fallback={
                  <button class="uc-co-rename" onClick={() => { setDraft(''); name(true); }}><Icon name="deed" size={16} />{deed().gallery!.name ? 'Another name' : 'Give it a name'}</button>
                }>
                  <form class="uc-co-name" data-row onSubmit={(event) => { event.preventDefault(); const title = draft(), { id } = props; props.run((game) => nameBase(game, id, title)); name(false); }}>
                    <label><span>The name on the chart</span><input ref={(field) => { requestAnimationFrame(() => field.focus({ preventScroll: true })); }} value={draft()} maxlength="24" placeholder={view().name} autocomplete="off" enterkeyhint="done" onInput={(event) => setDraft(event.currentTarget.value)} /></label>
                    <button class="uc-counter-action" disabled={!draft().trim()}>Save</button>
                    <button type="button" class="uc-counter-action" data-quiet onClick={() => name(false)}>Keep</button>
                  </form>
                </Show>
              </Show>
              <Show when={hasRoom(deed(), 'shaft')} fallback={
                <div class="uc-co-first">
                  <p>The shaft comes first. Every bay opens off it, and its parts are bolted together from our own hold.</p>
                  <button class="uc-counter-action" onClick={() => { const { id } = props; props.go('belt'); props.ui.setAim(id); }}><Icon name="claim" size={17} />The shaft, on the belt desk</button>
                </div>
              }>
                <Vitals game={game} deed={deed()} />
                <BaseTrade game={game()} deed={deed()} />
                <Wanted game={game} deed={deed()} lines={() => props.go('lines')} />
                <BayRows {...props} game={game} deed={deed()} />
                <Slip {...props} game={game} deed={deed()} />
                <Store {...props} game={game} deed={deed()} />
              </Show>
            </div>
          </Show>
        </article>
      );
    }}</Show>
  );
}
type PartProps = { game: ReturnType<typeof usePlay>['game']; deed: Deed };

/** Light and hands: what there is, and what the bays ask for. */
function Vitals(props: PartProps) {
  const view = createMemo(() => baseView(props.game(), props.deed));
  const short = () => props.deed.gallery?.short ?? [];
  return (
    <div class="uc-co-vitals">
      <Vital icon="heat" name="Light" have={view().light} want={view().lightWant} />
      <Vital icon="crew" name="People" have={view().people} want={view().hands} />
      <Show when={short().length}><p data-warn>Short of {short().map((want) => wantWords[want]).join(', ')}. Everything here goes at a slower pace.</p></Show>
      <Show when={!view().town && view().people}><p>With {TOWN} people it is a town, and ships that are not ours pay for a berth.</p></Show>
    </div>
  );
}
function Vital(props: { icon: IconName; name: string; have: number; want: number }) {
  const most = () => Math.max(props.have, props.want, 1);
  return (
    <div class="uc-co-vital" data-low={props.have < props.want}>
      <span><Icon name={props.icon} size={16} />{props.name}</span><b>{props.have} / {props.want}</b>
      <div class="uc-level" role="meter" aria-label={props.name} aria-valuemin={0} aria-valuemax={props.want} aria-valuenow={Math.min(props.have, props.want)} aria-valuetext={props.have + ' there, ' + props.want + ' needed'}>
        <i style={{ width: (100 * Math.min(props.have, most())) / most() + '%' }} />
      </div>
    </div>
  );
}

/** Parts that are still to come, where they are sold, and who brings them. */
function Wanted(props: PartProps & { lines: () => void }) {
  const wanted = createMemo(() => wantedAt(props.game(), props.deed));
  const callers = createMemo(() => callersAt(props.game(), props.deed.site).map((ship) => ship.name).join(' and '));
  return (
    <>
      <Show when={wanted().length}>
        <section class="uc-co-part">
          <h4>Still to come</h4>
          <ul class="uc-co-goods">
            <For each={wanted()} keyed={(row) => row.goods}>{(row) =>
              <li><img src={freightOf(row().goods).small} alt="" /><span><b>{counted(row().goods, row().pods)}</b>
                <small>{row().coming ? (row().coming >= row().pods ? 'On the way in our ships' : row().coming + ' on the way in our ships') : row().from.length ? 'Sold at ' + row().from.map((port) => port.name + ' for ' + cr(port.each)).join(', ') : 'Nobody sells it'}</small></span></li>
            }</For>
          </ul>
        </section>
      </Show>
      <Show when={callers()} fallback={
        <div class="uc-co-first"><p>No ship of ours calls here. A line brings what the base needs, and takes what it makes.</p><button class="uc-counter-action" onClick={() => props.lines()}><Icon name="lines" size={17} />Put a ship on it</button></div>
      }><p class="uc-co-callers"><Icon name="lines" size={16} />{callers()} call{callers().includes(' and ') ? '' : 's'} here</p></Show>
    </>
  );
}

/** The bays as a list, each with its order, and the picker for the next one. */
function BayRows(props: PartProps & Pick<PageProps, 'run'>) {
  const list = createMemo(() => bayRows(props.deed, props.game().at));
  const site = () => props.deed.site;
  const [picking, setPicking] = createSignal(false);
  const view = createMemo(() => baseView(props.game(), props.deed));
  const full = () => view().taken >= view().of;
  const order = (id: BayId) => { const at = site(); props.run((game) => orderBay(game, at, id)); };
  return (
    <section class="uc-co-part">
      <h4>Bays <span>{view().taken} of {view().of}</span></h4>
      <Show when={list().length}>
        <ul class="uc-co-rows">
          <For each={list()} keyed={(row) => row.index}>{(row) =>
            <li data-state={row().state}>
              <span><b>{sizedName(row().id, row().level)}{row().n > 1 ? ' × ' + row().n : ''}</b><small>{row().word}</small></span>
              <Show when={row().state === 'waits'}><Sure label="Take back" ask="Nothing is lost by it." yes="Take back" onYes={() => { const at = site(), { index } = row(); props.run((game) => dropBay(game, at, index)); }} /></Show>
              <Show when={row().grows === 'can'}><Sure label="Enlarge" ask={growWords(row().id, row().level as 0 | 1, row().ran)} yes="Order the parts" onYes={() => { const at = site(), { index } = row(); props.run((game) => growBay(game, at, index)); }} /></Show>
              <Show when={row().grows === 'waits'}><Sure label="Take back" ask="It stays the size it is. Nothing is lost by it." yes="Take back" onYes={() => { const at = site(), { index } = row(); props.run((game) => dropBay(game, at, index)); }} /></Show>
              <Show when={canRest(row().id) && (row().state === 'open' || row().state === 'rests')}>
                <button class="uc-counter-action" data-quiet={row().state === 'open'} onClick={() => { const at = site(), { index, state } = row(); props.run((game) => restBay(game, at, index, state === 'open')); }}>{row().state === 'rests' ? 'Run again' : 'Stand still'}</button>
              </Show>
            </li>
          }</For>
        </ul>
      </Show>
      <Show when={!full()} fallback={<p class="uc-hint">This rock has no room for more bays.</p>}>
        <button class="uc-counter-action" aria-expanded={picking() ? 'true' : 'false'} onClick={() => setPicking((on) => !on)}><Icon name="bases" size={17} />{picking() ? 'Put the list away' : 'Order a bay'}</button>
        <Show when={picking()}>
          <div class="uc-co-picker">
            <For each={bayList}>{(kind) => {
              const hold = createMemo(() => bayHold(props.game(), site(), kind.id));
              return (
                <button disabled={!!hold()} onClick={() => order(kind.id)}>
                  <strong>{kind.name}<b>{bayPrice(kind.id)}</b></strong>
                  <span>{kind.does}</span>
                  <small>{kitWords(kind.kit)} · {daysOf(kind.days)}</small>
                  <small class="uc-co-gives">
                    <i data-sign={kind.power < 0 ? 'out' : 'in'}>{(kind.power < 0 ? '−' : '+') + Math.abs(kind.power)} power</i>
                    <Show when={kind.people}><i data-sign={kind.people < 0 ? 'out' : 'in'}>{(kind.people < 0 ? '−' : '+') + Math.abs(kind.people)} people</i></Show>
                  </small>
                  <Show when={hold()}><small data-warn>{hold()}</small></Show>
                </button>
              );
            }}</For>
          </div>
          <p class="uc-hint">The price is what the parts cost about. Our ships buy and bring them, and the drill begins when they are there.</p>
        </Show>
      </Show>
    </section>
  );
}

/** Goods in store, what comes and goes in a day, and the pods that go over by hand while she lies here. */
function Store(props: PartProps & Pick<PageProps, 'run'>) {
  const near = createMemo(() => liesBy(props.game(), props.deed.site));
  const rows = createMemo(() => {
    const store: Stock = props.deed.gallery?.store ?? {}, run = new Map(flows(props.game(), props.deed).map((flow) => [flow.goods, flow]));
    return goodsIds.filter((goods) => store[goods] || run.has(goods)).map((goods) => ({ goods, has: Math.floor((store[goods] ?? 0) + 1e-6), in: run.get(goods)?.in ?? 0, out: run.get(goods)?.out ?? 0 }));
  });
  const ours = createMemo(() => (near() ? handOvers(props.game()) : []));
  const move = (way: typeof leaveAt, goods: GoodsId, pods: number) => { const at = props.deed.site; props.run((game) => way(game, at, goods, pods)); };
  return (
    <section class="uc-co-part">
      <h4>In store <span>a day</span></h4>
      <ul class="uc-co-goods">
        <For each={rows()} keyed={(row) => row.goods} fallback={<li><small>Nothing yet. Once a line calls here, the ore comes up into the store.</small></li>}>{(row) =>
          <li>
            <img src={freightOf(row().goods).small} alt="" />
            <span><b>{goodsNames[row().goods]}</b><small>{many(row().has, 'pod')}</small></span>
            <em><Show when={row().in}><i data-sign="in">+{rate(row().in)}</i></Show><Show when={row().out}><i data-sign="out">−{rate(row().out)}</i></Show></em>
            <Show when={near() && row().has >= 1}>
              <button class="uc-counter-action" data-quiet disabled={!freePods(props.game())} aria-label={'Take ' + goodsNames[row().goods].toLowerCase()} onClick={() => move(takeAt, row().goods, row().has)}>Take</button>
            </Show>
          </li>
        }</For>
      </ul>
      <Show when={near()}>
        <Show when={ours().length} fallback={<p class="uc-hint">We lie by it. What is ours in the hold could be left here, and there is nothing of ours aboard.</p>}>
          <h4>Out of our hold</h4>
          <ul class="uc-co-goods">
            <For each={ours()} keyed={(row) => row.goods}>{(row) =>
              <li><img src={freightOf(row().goods).small} alt="" /><span><b>{goodsNames[row().goods]}</b><small>{many(row().pods, 'pod')} aboard</small></span>
                <Show when={row().pods > 1}><button class="uc-counter-action" data-quiet aria-label={'Leave one pod of ' + goodsNames[row().goods].toLowerCase()} onClick={() => move(leaveAt, row().goods, 1)}>One</button></Show>
                <button class="uc-counter-action" aria-label={'Leave all ' + goodsNames[row().goods].toLowerCase()} onClick={() => move(leaveAt, row().goods, row().pods)}>Leave{row().pods > 1 ? ' all' : ' it'}</button></li>
            }</For>
          </ul>
        </Show>
      </Show>
    </section>
  );
}

/** The slip: what a hull takes, her name, and how far she is. */
function Slip(props: PartProps & Pick<PageProps, 'run'>) {
  const slip = createMemo(() => slipAt(props.game(), props.deed));
  const [name, setName] = createSignal('');
  return (
    <Show when={slip()}>{(slip) =>
      <section class="uc-co-part uc-co-slip">
        <h4>{slip().hull ? slip().hull!.name + ' is on the slip' : 'A hull of our own'}</h4>
        <img src="/uncharted/way/hull-ox-freighter.webp" alt="" />
        <Show when={slip().hull} fallback={<>
          <p>An Ox to the old drawings, with nothing worn. She carries 200 pods, and takes {daysOf(HULL_DAYS)} to build.</p>
          <ul class="uc-co-kit">
            <For each={slip().parts} keyed={(part) => part.goods}>{(part) => <li data-done={part().have >= part().want}><span>{goodsNames[part().goods]}</span><b>{part().have} / {part().want}</b></li>}</For>
          </ul>
          <Show when={!slip().hold} fallback={<p class="uc-hint">{slip().hold}</p>}>
            <form class="uc-co-name" onSubmit={(event) => { event.preventDefault(); const title = name(), at = props.deed.site; props.run((game) => layHull(game, at, title)); }}>
              <label><span>What shall she be called?</span><input value={name()} maxlength="24" placeholder="Firstborn" autocomplete="off" enterkeyhint="done" onInput={(event) => setName(event.currentTarget.value)} /></label>
              <button class="uc-go"><Icon name="hull" size={18} />Lay her keel</button>
            </form>
          </Show>
        </>}>{(hull) => <>
          <div class="uc-level" role="meter" aria-label={hull().name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * slip().share)}><i style={{ width: 100 * slip().share + '%' }} /></div>
          <p>She flies in {spoken(hull().ready - props.game().at)}.</p>
        </>}</Show>
      </section>
    }</Show>
  );
}
