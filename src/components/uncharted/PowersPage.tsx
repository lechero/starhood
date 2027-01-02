import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { OwnerId } from '~/lib/uncharted/owners';
import { breakContract, sign } from '~/lib/uncharted/powers-contracts';
import { powersOf, takeSide, tierOf } from '~/lib/uncharted/powers-standing';
import { contractRoom, contractView, endedRows, memberRows, openOffers, powerCalls, powerRows, powerSheet, powerView, quarrelWord, rivalViews, type ContractView, type RivalView } from '~/lib/uncharted/powers-views';
import { buyOut } from '~/lib/uncharted/rivals';
import { signed, signOf } from '~/lib/uncharted/company-views';
import { many } from '~/lib/uncharted/ship-desks';
import { cr, daysOf, type Did, type Game } from '~/lib/uncharted/types';
import { bringUp, Sure } from './CompanyKeys';
import { CounterOrder } from './CounterTools';
import { FabOrder } from './FabOrders';
import { Icon } from './icons';
import { usePlay } from './play';
import { EnvoyBand, EnvoyHead, PowerFacts, PowerStanding, QuarrelNote } from './PowerCards';
import { showPart } from './RingMenu';
import type { PageProps } from './ShipPages';
import './company.css';

/** The offer that has been looked at, so that Pip does not bring it up again. */
const [read, setRead] = createSignal('');
export const offerRead = read;
type Run = (move: (game: Game) => Did) => void;

/** Who runs the ports and what they think of us, the work they offer, and who else is after it. */
export function PowersPage(props: PageProps) {
  let page!: HTMLDivElement;
  const { game } = usePlay(() => props.deck, () => props.ui);
  const [open, pick] = createSignal('');
  const [all, showAll] = createSignal(false);
  const turn = (id: string) => { const on = open() !== id; pick(on ? id : ''); if (on) bringUp(() => page, id); };
  const firm = createMemo(() => !!game().company);
  const signedOnes = createMemo(() => powersOf(game()).signed.map((c) => contractView(game(), c)));
  const offers = createMemo(() => openOffers(game()).map((c) => contractView(game(), c)));
  const room = createMemo(() => contractRoom(game()));
  const past = createMemo(() => endedRows(game()));
  const quarrel = createMemo(() => quarrelWord(game()));
  const rows = createMemo(() => powerRows(game()));
  const shown = createMemo(() => (all() ? rows() : rows().filter((row) => row.met)).map((row) => row.id));
  const rivals = createMemo(() => rivalViews(game()));
  createEffect(() => props.ui.aim(), (aim) => {
    if (!aim || !/^(power|rival|contract)\//.test(aim)) return;
    props.ui.setAim(undefined);
    if (!aim.startsWith('contract/')) { if (aim.startsWith('power/')) showAll(true); pick(aim); }
    showPart(() => page, aim);
  });
  createEffect(() => powerCalls(game()).find((call) => call.soft)?.about, (about) => { if (about) setRead(about); });
  return (
    <div ref={page} class="uc-scroll uc-own-page">
      <div class="uc-office uc-counter uc-co uc-powers">
        <Show when={quarrel()}>{(text) => <QuarrelNote text={text()} />}</Show>
        <Show when={firm()}>
          <section class="uc-supply uc-contracts" data-part="contracts">
            <header><Icon name="deed" size={24} /><div><h3>Contracts</h3><small>{room().n ? 'We keep ' + room().n + ' of the ' + room().most + ' we can' : room().most === 1 ? 'We can keep one at a time' : 'We can keep ' + room().most + ' at a time'}</small></div></header>
            <For each={signedOnes()} keyed={(c) => c.id}>{(c) => <Signed c={c()} game={game()} run={props.run} go={props.open} />}</For>
            <For each={offers()} keyed={(c) => c.id} fallback={<Show when={!signedOnes().length}><p>Nobody asks for anything at the moment. They look at the calendar once a week, and at us.</p></Show>}>{(c) => <Offer c={c()} game={game()} run={props.run} />}</For>
            <Show when={past().length}>
              <ol class="uc-power-why" aria-label="What became of the others">
                <For each={past()} keyed={false}>{(row) => <li><b data-sign={row().sign}>{row().word}</b><span>{row().text}</span><small>{row().when}</small></li>}</For>
              </ol>
            </Show>
          </section>
        </Show>
        <h3 class="uc-power-title">Who runs the ports</h3>
        <For each={shown()}>{(id) => <PowerCard id={id} game={game()} firm={firm()} open={open() === 'power/' + id} turn={() => turn('power/' + id)} run={props.run} />}</For>
        <Show when={!all() && shown().length < rows().length}>
          <button class="uc-counter-action" data-quiet onClick={() => showAll(true)}>{many(rows().length - shown().length, 'power')} we have not met</button>
        </Show>
        <Show when={rivals().length}>
          <h3 class="uc-power-title">Who else flies</h3>
          <For each={rivals()} keyed={(r) => r.id}>{(r) => <RivalCard r={r()} open={open() === 'rival/' + r().id} turn={() => turn('rival/' + r().id)} run={props.run} />}</For>
        </Show>
      </div>
    </div>
  );
}

// ── Contracts ──────────────────────────────────────────────────────────

function Offer(props: { c: ContractView; game: Game; run: Run }) {
  return (
    <article class="uc-contract" data-part={props.c.id} style={{ '--flag': props.c.ink }}>
      <header><EnvoyHead id={props.c.envoy.id} ink={props.c.ink} /><div><small>{props.c.name} asks for</small><h4>{props.c.title}</h4></div><b>{props.c.pays}</b></header>
      <p>{props.c.terms}. {daysOf(props.c.days)} to do it in.</p>
      <Show when={props.c.versus}>{(text) => <p data-warn>{text()}</p>}</Show>
      <FabOrder id={props.c.id} game={props.game} run={props.run} />
      <p class="uc-contract-small">{[props.c.cost, props.c.rival, 'The offer stands for ' + daysOf(Math.max(0, props.c.left)) + '.'].filter(Boolean).join(' ')}</p>
      <CounterOrder icon="deed" label="Sign it" off={props.c.hold} onOrder={() => { const { id } = props.c; props.run((game) => sign(game, id)); }} />
    </article>
  );
}
function Signed(props: { c: ContractView; game: Game; run: Run; go: PageProps['open'] }) {
  const share = () => Math.min(100, (100 * (props.c.done ?? 0)) / props.c.want);
  const to = () => (props.c.unit === 'open' || props.c.unit === 'made' ? 'bases' as const : 'lines' as const);
  return (
    <article class="uc-contract" data-part={props.c.id} data-signed style={{ '--flag': props.c.ink }}>
      <header><EnvoyHead id={props.c.envoy.id} ink={props.c.ink} /><div><small>Signed with {props.c.name}</small><h4>{props.c.title}</h4></div><b data-late={props.c.left <= 30}>{daysOf(Math.max(0, props.c.left))}</b></header>
      <div class="uc-contract-done"><span>{props.c.done} of {props.c.want} {props.c.unit}</span><span>{props.c.terms}</span></div>
      <div class="uc-level" role="meter" aria-label={props.c.title} aria-valuemin={0} aria-valuemax={props.c.want} aria-valuenow={props.c.done}><i style={{ width: share() + '%' }} /></div>
      <p data-warn={!!props.c.stuck}>{props.c.stuck ?? props.c.how}</p>
      <FabOrder id={props.c.id} game={props.game} run={props.run} />
      <div class="uc-co-orders">
        <button class="uc-counter-action" onClick={() => props.go(to())}><Icon name={to()} size={17} />{to() === 'bases' ? 'To the bases' : 'To the lines'}</button>
        <Sure label="Give it back" ask="They will remember it." yes="Give it back" onYes={() => { const { id } = props.c; props.run((game) => breakContract(game, id)); }} />
      </div>
    </article>
  );
}

// ── The powers ─────────────────────────────────────────────────────────

function PowerCard(props: { id: OwnerId; game: Game; firm: boolean; open: boolean; turn: () => void; run: Run }) {
  const sheet = createMemo(() => powerSheet(props.id));
  const view = createMemo(() => powerView(props.game, props.id));
  return (
    <article class="uc-supply uc-co-card uc-power" data-part={'power/' + props.id} data-open={props.open} style={{ '--flag': sheet().ink }}>
      <button class="uc-co-head" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.turn()}>
        <EnvoyHead id={sheet().envoy.id} ink={sheet().ink} />
        <span><strong>{sheet().name}</strong><small>{sheet().where}</small><em>{props.firm ? tierOf(view().value) : sheet().kind}</em></span>
        <Show when={props.firm}><b data-sign={signOf(view().value)}>{view().value > 0 ? '+' : view().value < 0 ? '−' : ''}{Math.abs(view().value)}</b></Show>
        <Glyph name="down" size={16} />
      </button>
      <Show when={props.open}>
        <div class="uc-co-body">
          <EnvoyBand id={sheet().envoy.id} name={sheet().envoy.name} role={sheet().envoy.role} ink={sheet().ink} says={view().says} seal={props.id} />
          <Show when={props.firm}><PowerStanding id={props.id} game={props.game} /></Show>
          <Members id={props.id} game={props.game} run={props.run} />
          <PowerFacts id={props.id} />
        </div>
      </Show>
    </article>
  );
}
/** Inside a government there are three who want different things, and a company it trusts can stand with one of them. */
function Members(props: { id: OwnerId; game: Game; run: Run }) {
  const rows = createMemo(() => memberRows(props.game, props.id));
  return (
    <Show when={rows().length}>
      <section class="uc-members">
        <h4>Who is inside it</h4>
        <ul>
          <For each={rows()} keyed={(m) => m.id}>{(m) =>
            <li data-on={m().ours}>
              <div><strong>{m().name}</strong><p>{m().is}</p><small>{m().wants}</small></div>
              <Show when={!m().ours} fallback={<b>We stand with them</b>}>
                <button class="uc-counter-action" disabled={!!m().hold} title={m().hold} onClick={() => { const { id } = m(); props.run((game) => takeSide(game, id)); }}>Stand with them</button>
              </Show>
            </li>
          }</For>
        </ul>
        <Show when={props.game.company && rows().find((m) => !m.ours)?.hold}>{(why) => <p class="uc-hint">{why()}</p>}</Show>
      </section>
    </Show>
  );
}

// ── The other companies ────────────────────────────────────────────────

function RivalCard(props: { r: RivalView; open: boolean; turn: () => void; run: Run }) {
  return (
    <article class="uc-supply uc-co-card uc-power" data-part={'rival/' + props.r.id} data-open={props.open} data-gone={props.r.gone} style={{ '--flag': props.r.ink }}>
      <button class="uc-co-head" aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.turn()}>
        <EnvoyHead id={props.r.head.id} ink={props.r.ink} />
        <span><strong>{props.r.name}</strong><small>{props.r.gone ? 'Their ships fly for others now' : many(props.r.ships.length, 'ship') + (props.r.rocks.length ? ' and ' + many(props.r.rocks.length, 'claim') : '')}</small><em>{props.r.mood}</em></span>
        <Show when={!props.r.gone}><b data-sign="none">{props.r.worth}</b></Show>
        <Glyph name="down" size={16} />
      </button>
      <Show when={props.open}>
        <div class="uc-co-body">
          <EnvoyBand id={props.r.head.id} name={props.r.head.name} role={props.r.head.role} ink={props.r.ink} says={props.r.says} />
          <p class="uc-power-is">{props.r.is}</p>
          <Show when={!props.r.gone}>
            <dl class="uc-co-facts uc-power-facts">
              <div><dt>Last four weeks</dt><dd><b data-sign={signOf(props.r.last)}>{signed(props.r.last)}</b></dd></div>
              <div><dt>Goes after work for</dt><dd>{props.r.likes}</dd></div>
              <Show when={props.r.rocks.length}><div data-wide><dt>Rocks it has filed</dt><dd>{props.r.rocks.join(', ')}</dd></div></Show>
            </dl>
            <ul class="uc-rival-ships" aria-label="Its ships">
              <For each={props.r.ships} keyed={false}>{(s) => <li><i aria-hidden="true" /><span><strong>{s().name}</strong><small>{s().hull} · {s().lane}</small></span></li>}</For>
            </ul>
            <Show when={!props.r.hold} fallback={<p class="uc-hint">{props.r.hold}</p>}>
              <p>{props.r.gets}</p>
              <Sure label={'Buy the house · ' + cr(props.r.price)} icon="company" ask={cr(props.r.price) + ' from the account.'} yes="Buy it" onYes={() => { const { id } = props.r; props.run((game) => buyOut(game, id as Parameters<typeof buyOut>[1])); }} />
            </Show>
          </Show>
        </div>
      </Show>
    </article>
  );
}
