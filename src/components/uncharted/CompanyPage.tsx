import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { alerts, basesOf, COMPANY_TOWN, transfer, type Alert } from '~/lib/uncharted/company';
import { easySums, isSoft, pressing, ringAboard, signed, signOf, standing, weekBars, type WeekBar } from '~/lib/uncharted/company-views';
import { goodsNames } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { dateAt } from '~/lib/uncharted/readings';
import { giveRing, ringBook, ringRows, stageNow, stages } from '~/lib/uncharted/ring-orders';
import { many } from '~/lib/uncharted/ship-desks';
import { towns } from '~/lib/uncharted/towns';
import { cr, type Did, type Game } from '~/lib/uncharted/types';
import { leads, openAbout } from './company-open';
import { CharterCard, ViCard } from './CompanyOffers';
import { CounterOrder } from './CounterTools';
import { Icon, type IconName } from './icons';
import { MarketNews } from './MarketNews';
import { usePlay } from './play';
import { showPart } from './RingMenu';
import { Pips } from './ShipDesk';
import { StarDesk } from './StarDesk';
import type { PageProps } from './ShipPages';
import './company.css';

const callIcons: Record<Alert['kind'], IconName> = { money: 'purse', ship: 'lines', base: 'bases', power: 'powers', comet: 'comet', star: 'glass', fuel: 'fuel' };

/** The company itself: how she stands, what waits for an answer, her account, the Ring and the news. */
export function CompanyPage(props: PageProps) {
  let page!: HTMLDivElement;
  const { game } = usePlay(() => props.deck, () => props.ui);
  const company = createMemo(() => game().company);
  const calls = createMemo(() => alerts(game()));
  const open = (call: Alert) => {
    if (call.about === 'stars') showPart(() => page, 'stars');
    else if (call.about) openAbout(props.ui, game(), call.about);
    else showPart(() => page, 'account');
  };
  return (
    <div ref={page} class="uc-scroll uc-own-page">
      <div class="uc-office uc-counter uc-co">
        <Show when={company()} fallback={
          <>
            <CharterCard game={game()} run={props.run} />
            <Show when={game().call?.town !== COMPANY_TOWN}>
              <p class="uc-hint">{towns[COMPANY_TOWN].name} lies at {towns[COMPANY_TOWN].worldName}. The registrar sits in the claims office.</p>
            </Show>
            <Show when={!game().deeds.some((deed) => deed.outpost)}>
              <button class="uc-counter-action" onClick={() => props.open('belt')}><Icon name="claim" size={18} />Our claims, and how a rig gets there</button>
            </Show>
          </>
        }>
          <ViCard game={game()} run={props.run} />
          <Show when={calls().length}>
            <section class="uc-supply uc-co-calls" data-part="calls" data-soft={!pressing(calls()).length}>
              <header><Icon name="news" size={22} /><div><h3>{pressing(calls()).length ? 'Waiting for an answer' : 'Worth a thought'}</h3></div><Show when={pressing(calls()).length}>{(n) => <strong>{n()}</strong>}</Show></header>
              <ul>
                <For each={calls()} keyed={(call) => call.id}>{(call) =>
                  <li><button class="uc-co-call" data-kind={call().kind} data-soft={isSoft(call())} onClick={() => open(call())}>
                    <Icon name={callIcons[call().kind]} size={20} /><span>{call().text}</span><Glyph name="right" size={16} />
                  </button></li>
                }</For>
              </ul>
            </section>
          </Show>
          <Standing game={game()} open={props.open} />
          <Account game={game()} run={props.run} />
          <TheRing game={game()} run={props.run} />
          <StarDesk game={game()} run={props.run} deck={props.deck} ui={props.ui} />
          <MarketNews game={game()} />
          <News game={game()} open={(about) => openAbout(props.ui, game(), about)} />
        </Show>
      </div>
    </div>
  );
}

function Standing(props: { game: Game; open: PageProps['open'] }) {
  const at = createMemo(() => standing(props.game));
  const bases = createMemo(() => basesOf(props.game).length);
  return (
    <section class="uc-supply uc-co-rank" data-part="rank">
      <header>
        <Icon name="reputation" size={26} />
        <div><h3>{at().name}</h3><small>Worth {cr(at().has)}</small></div>
        <Pips n={at().n + 1} of={at().of} label="Rank" />
      </header>
      <div class="uc-level" role="meter" aria-label="The way to the next rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * at().share)}><i style={{ width: 100 * at().share + '%' }} /></div>
      <Show when={at().next} fallback={<p>There is no rank above this one. The rest of it is yours to make up.</p>}>{(next) =>
        <p>{cr(next().worth - at().has)} more make us <b>{next().name === 'Mogul' ? 'a Mogul' : next().name.toLowerCase()}</b>, with {next().lines} lines and papers for {next().papers} ships.</p>
      }</Show>
      <div class="uc-co-counts">
        <button onClick={() => props.open('lines')}><Icon name="lines" size={17} /><span>On lines</span><b>{props.game.company!.lines.length} of {at().lines}</b></button>
        <button onClick={() => props.open('lines')}><Icon name="hull" size={17} /><span>Old ships</span><b>{props.game.oldShips?.length ?? 0} of {at().papers}</b></button>
        <button onClick={() => props.open('bases')}><Icon name="bases" size={17} /><span>Bases</span><b>{bases()}</b></button>
      </div>
    </section>
  );
}

// ── The account ────────────────────────────────────────────────────────

const H = 74, W = 20;
/** The weeks as bars. One slider lies over all of them, so a thumb need not meet a bar, and the arrow keys go from week to week. */
function Weeks(props: { weeks: WeekBar[]; picked: number; pick: (i: number) => void; game: Game }) {
  const scale = createMemo(() => {
    const up = Math.max(0, ...props.weeks.map((w) => w.net)), down = Math.max(0, ...props.weeks.map((w) => -w.net)), all = up + down;
    // Each side keeps enough room for a bar that can be seen.
    const zero = 5 + (H - 10) * (all ? up / all : 1);
    return { zero, per: (H - 10) / (all || 1) };
  });
  const tall = (week: WeekBar) => (week.net ? Math.max(2.5, Math.abs(week.net) * scale().per) : 1.5);
  return (
    <div class="uc-co-weeks">
      <input type="range" min="0" max={props.weeks.length - 1} step="1" value={props.picked} aria-label="Week"
        aria-valuetext={'From ' + dateAt(props.game, props.weeks[props.picked].at) + ', ' + signed(props.weeks[props.picked].net)} onInput={(event) => props.pick(Number(event.currentTarget.value))} />
      <svg viewBox={'0 0 ' + W * props.weeks.length + ' ' + H} preserveAspectRatio="none" aria-hidden="true">
        <rect class="uc-co-picked" x={W * props.picked + 1} y="0" width={W - 2} height={H} rx="5" />
        <path class="uc-co-zero" d={'M0 ' + scale().zero + 'H' + W * props.weeks.length} />
        <For each={props.weeks} keyed={false}>{(week, i) =>
          <rect class="uc-co-bar" data-sign={week().before ? 'none' : week().net < 0 ? 'out' : 'in'} x={W * i + 4} width={W - 8} rx="2"
            y={week().net < 0 ? scale().zero : scale().zero - tall(week())} height={tall(week())} />
        }</For>
      </svg>
    </div>
  );
}

function Account(props: { game: Game; run: (move: (game: Game) => Did) => void }) {
  const account = () => props.game.company!.account;
  const weeks = createMemo(() => weekBars(props.game));
  // Counted from this week back, so a week stays picked while the clock runs.
  const [back, setBack] = createSignal<number>();
  const picked = () => weeks().length - 1 - (back() ?? (weeks().at(-1)!.rows.length || !weeks().at(-2)!.rows.length ? 0 : 1));
  const week = () => weeks()[picked()];
  const title = () => (picked() === weeks().length - 1 ? 'This week' : picked() === weeks().length - 2 ? 'Last week' : 'The week of ' + dateAt(props.game, week().at));
  const came = () => week().rows.filter((row) => row.cr > 0), went = () => week().rows.filter((row) => row.cr < 0);
  return (
    <section class="uc-supply uc-co-account" data-part="account" data-debt={account() < 0}>
      <header>
        <Icon name="purse" size={26} />
        <div><h3>The account</h3><small>{account() < 0 ? 'Ships go on flying, and buy nothing until it is paid in' : 'Twelve weeks, and what was left of each'}</small></div>
        <strong>{account() < 0 ? '−' + cr(-account()) : cr(account())}</strong>
      </header>
      <Weeks weeks={weeks()} picked={picked()} pick={(i) => setBack(weeks().length - 1 - i)} game={props.game} />
      <div class="uc-co-week" aria-live="polite">
        <p><span>{title()}</span><b data-sign={signOf(week().net)}>{signed(week().net)}</b></p>
        <Show when={week().rows.length} fallback={<small>{week().before ? 'The company was not there yet.' : 'Nothing came in and nothing went out.'}</small>}>
          <div>
            <ul aria-label="Came in"><For each={came()} keyed={(row) => row.sum} fallback={<li>Nothing came in</li>}>{(row) => <li>{row().name}<b data-sign="in">{signed(row().cr)}</b></li>}</For></ul>
            <ul aria-label="Went out"><For each={went()} keyed={(row) => row.sum} fallback={<li>Nothing went out</li>}>{(row) => <li>{row().name}<b data-sign="out">{signed(row().cr)}</b></li>}</For></ul>
          </div>
        </Show>
        <Show when={week().spared}><small>Our own fuel spared our ships {cr(week().spared)} at the hose.</small></Show>
        <Show when={week().lost}><small data-warn>Raiders took cargo worth {cr(week().lost)}.</small></Show>
      </div>
      <Show when={props.game.call} fallback={<p class="uc-hint">In any port we can pay in from the purse, or draw out.</p>}>
        <Sums label="Pay in" most={props.game.purse} debt={account() < 0 && props.game.purse > -account() ? -account() : undefined} none="The purse is empty." onSum={(sum) => props.run((game) => transfer(game, sum))} />
        <Sums label="Draw out" most={account()} none="There is nothing to draw." onSum={(sum) => props.run((game) => transfer(game, -sum))} />
      </Show>
    </section>
  );
}
/** One way for the money to go: a few easy sums, and all of it. */
function Sums(props: { label: string; most: number; debt?: number; none: string; onSum: (sum: number) => void }) {
  const sums = createMemo(() => easySums(props.most));
  return (
    <div class="uc-co-sums" role="group" aria-label={props.label}>
      <span>{props.label}</span>
      <Show when={sums().length} fallback={<small>{props.none}</small>}>
        <div>
          <Show when={props.debt}>{(debt) => <button class="uc-counter-action" title={cr(debt())} onClick={() => props.onSum(debt())}>What is short</button>}</Show>
          <For each={props.debt ? sums().slice(-3) : sums()} keyed={false}>{(sum, i) =>
            <button class="uc-counter-action" data-quiet aria-label={props.label + ' ' + cr(sum())} onClick={() => props.onSum(sum())}>{i === (props.debt ? sums().slice(-3) : sums()).length - 1 ? 'All' : cr(sum())}</button>
          }</For>
        </div>
      </Show>
    </div>
  );
}

// ── The Ring ───────────────────────────────────────────────────────────

function TheRing(props: { game: Game; run: (move: (game: Game) => Did) => void }) {
  const stage = createMemo(() => stageNow(props.game));
  const rows = createMemo(() => ringRows(props.game));
  const aboard = createMemo(() => ringAboard(props.game));
  return (
    <section class="uc-supply uc-co-ring" data-part="ring">
      <header>
        <Icon name="collar" size={26} />
        <div><h3>{stage() ? 'The Ring · ' + stage()!.name : 'The Ring is whole'}</h3><small>{stage()?.word ?? 'The last plates are ours. You can walk round the world and not step outside.'}</small></div>
        <Pips n={ringBook(props.game).stage} of={stages.length} label="Stages closed" />
      </header>
      <Show when={stage()}>{(now) => <>
        <ul>
          <For each={rows()} keyed={(row) => row.goods}>{(row) =>
            <li data-done={row().given >= row().want}>
              <img src={freightOf(row().goods).small} alt="" />
              <span><b>{goodsNames[row().goods]}</b><small>{cr(row().pays)} a pod</small></span>
              <strong>{row().given} / {row().want}</strong>
              <div class="uc-level" role="meter" aria-label={goodsNames[row().goods] + ' given'} aria-valuemin={0} aria-valuemax={row().want} aria-valuenow={row().given}><i style={{ width: (100 * row().given) / row().want + '%' }} /></div>
            </li>
          }</For>
        </ul>
        <p>{cr(now().prize)} more on the day it is complete. The Accord takes only what we made ourselves.</p>
        <Show when={aboard().here} fallback={<p class="uc-hint">It is handed over at Highport: by a line of ours that calls there, or out of our own hold.</p>}>
          <CounterOrder icon="collar" label={aboard().pods ? 'Hand over ' + many(aboard().pods, 'pod') : 'Hand over what we have'} note={aboard().closes ? 'That closes this stage' : undefined}
            price={aboard().pods ? aboard().cr : undefined} off={aboard().pods ? undefined : 'We have nothing aboard that the Ring wants'} onOrder={() => props.run(giveRing)} />
        </Show>
      </>}</Show>
    </section>
  );
}

// ── News ───────────────────────────────────────────────────────────────

const FIRST = 6;
function News(props: { game: Game; open: (about: string) => void }) {
  const [all, showAll] = createSignal(false);
  const list = createMemo(() => props.game.company!.news);
  return (
    <section class="uc-supply uc-co-news" data-part="news">
      <header><Icon name="news" size={22} /><div><h3>From the company</h3></div></header>
      <ol>
        <For each={all() ? list() : list().slice(0, FIRST)} fallback={<li><small>Nothing yet.</small></li>}>{(item) =>
          <li>
            <small>{dateAt(props.game, item.at)}</small>
            <Show when={item.about && leads(props.game, item.about)} fallback={<p>{item.text}</p>}>
              <button onClick={() => props.open(item.about!)}><span>{item.text}</span><Glyph name="right" size={14} /></button>
            </Show>
          </li>
        }</For>
      </ol>
      <Show when={list().length > FIRST}>
        <button class="uc-counter-action" data-quiet aria-expanded={all() ? 'true' : 'false'} onClick={() => showAll((on) => !on)}>{all() ? 'Show less' : 'Show all ' + list().length}</button>
      </Show>
    </section>
  );
}
