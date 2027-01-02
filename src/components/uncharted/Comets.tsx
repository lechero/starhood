import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { type Comet } from '~/lib/flight/comets';
import type { FarId } from '~/lib/flight/far-reaches';
import { beltPlan } from '~/lib/uncharted/belt-plan';
import { canStop } from '~/lib/uncharted/comet-path';
import { clustersAt } from '~/lib/uncharted/belt-scout';
import {
  answerGang, blocksOf, buyOut, BUY_OUT, callGang, cometLog, cometRows, cometStop, cutComet, engineNames, gangAsks, gangDays, gangHold, GANG_PRICE, mishap, mooredComet, parts, placesFor, placeWords,
  postHold, postPrice, POSTS_MOST, routeNames, routesFor, sendGang, sendPost, skyParts, stopComet, stopHold, stopSheet, type CometRow, type StopPlan,
} from '~/lib/uncharted/comet-watch';
import { carriers, cratesHere, depotHold, depotOffer, loadCrates, sendDepot, type Carrier } from '~/lib/uncharted/far-ground';
import { spotName } from '~/lib/uncharted/anchorages';
import { beltLog } from '~/lib/uncharted/belt-scout';
import { owners } from '~/lib/uncharted/owners';
import { portStop } from '~/lib/uncharted/port-clock';
import { sizeWords } from '~/lib/uncharted/rocks';
import { DAY, cr, daysOf, type Chase, type Did, type Game } from '~/lib/uncharted/types';
import { left, span } from '~/lib/uncharted/readings';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { Cluster, PlanCard } from './Scouting';
import './comets.css';

// Comets and the Kuiper belt, with the same cards as the rest of the belt: what
// is known of one, the way to it, and what the company can do about it.

interface Frame { deck: DeckFrame; ui: Ui }
/** Make a move and keep what came of it under the card for a while. */
function useSay(props: Frame) {
  const play = usePlay(() => props.deck, () => props.ui);
  const [said, setSaid] = createSignal<{ text: string; at: number }>();
  const run = (move: (g: Game) => Did) => {
    const made = play.act(move, true);
    setSaid({ text: play.last(), at: play.now() });
    if (!made && play.last()) props.deck.tell(play.last());
  };
  return { ...play, run, told: () => { const line = said(); return line && play.now() - line.at < 600 ? line.text : ''; } };
}
/** On a small screen the dial fills the card. What the gang asks is why one came, so the card opens there. */
function useInSight() {
  let node: HTMLElement | undefined;
  onSettled(() => {
    const box = node?.closest('.uc-bv-body');
    if (!box || !node) return;
    const top = node.getBoundingClientRect().top, { top: from, bottom } = box.getBoundingClientRect();
    if (top > bottom - 120) box.scrollTop += top - from - 12;
  });
  return (el: HTMLElement) => { node = el; };
}
/** Days before or after it is nearest to the Sun. */
const nearWords = (near: number) => (near >= 1 ? 'in ' + daysOf(Math.round(near)) : near <= -1 ? daysOf(Math.round(-near)) + ' ago' : 'today');
const stateWords = { heard: 'Only our posts hear it', seen: 'On every chart', hidden: '' } as const;

export function CometCard(props: Frame & { comet: Comet }) {
  const { game, now, fuel, run, told, skipAhead } = useSay(props);
  const id = () => props.comet.id;
  const row = createMemo(() => cometRows(game()).find((r) => r.comet.id === id()));
  const chase = createMemo(() => { const c = cometLog(game()).chase; return c?.comet === id() ? c : undefined; });
  const here = () => !!game().inPort && game().world === id();
  const plan = createMemo(() => (here() || !game().inPort || !row() ? undefined : beltPlan(game(), id(), fuel())));
  const rows = createMemo(() => clustersAt(game(), id()));
  const moored = createMemo(() => mooredComet(game(), id()));
  const ahead = () => {
    const stop = cometStop(game());
    if (stop) skipAhead(stop.until - now(), portStop(game()), undefined, 5);
  };
  return (
    <div class="sc-reach" style={{ '--ink': props.comet.color }}>
      <p class="sc-where"><b>{props.comet.fresh ? 'From the Oort cloud' : 'Comes round again'}</b><Show when={row()}>{(r) => <span class="cm-state" data-heard={r().state === 'heard'}>{stateWords[r().state]}</span>}</Show></p>
      <p class="sc-note">{props.comet.note}</p>
      <Show when={row()}>{(r) =>
        <dl class="cm-facts">
          <div><dt>From the Sun</dt><dd>{r().au.toFixed(1)} AU</dd></div>
          <div><dt>Nearest</dt><dd>{nearWords(r().near)}</dd></div>
          <div><dt>Across</dt><dd>{r().size}</dd></div>
        </dl>
      }</Show>
      <Show when={row()?.owner}>{(owner) => <p class="sc-dark"><Icon name="deed" size={16} />{owners[owner()].name} has its name on it.</p>}</Show>
      <Show when={moored()}><p class="sc-dark" data-lit><Icon name="deed" size={16} />It lies still, and it is ours. It is with our rocks on the Belt board.</p></Show>
      <Show when={told()}><p class="uc-told" aria-live="polite">{told()}</p></Show>

      <Show when={chase()} fallback={<Show when={row() && !moored()}><Send {...props} row={row()!} run={run} /></Show>} keyed={false}>{(c) =>
        <Show when={c().step !== 'met'} fallback={<Met {...props} chase={c()} run={run} />}>
          <section class="sc-running">
            <p><b>{c().step === 'out' ? 'Our gang is on the way' : c().due > now() ? 'It is being stopped' : 'It lies still'}</b><span>{left(c().due - now())} to go</span></p>
            <progress max="1" value={Math.min(1, (now() - c().since) / (c().due - c().since))} aria-label="Done so far" />
            <Show when={c().step === 'haul'}><p class="cm-line">{engineNames[c().engine!].name}, to {spotName(c().place!)}. {Math.round(c().lost! * 100)}% of it goes out of the back.</p></Show>
            <Show when={!c().ask}>
              <div>
                <Show when={game().inPort}><button class="uc-go" onClick={ahead}><Glyph name="forward" size={16} />Skip ahead</button></Show>
                <Show when={c().step === 'out'}><button class="uc-deal" onClick={() => run(callGang)}>Call them back</button></Show>
              </div>
            </Show>
          </section>
          <Show when={c().ask}><Ask {...props} chase={c()} run={run} /></Show>
        </Show>
      }</Show>

      <Show when={here() && rows().length}>
        <h3>On the ice</h3>
        <ul class="sc-clusters"><For each={rows()} keyed={(r) => r.id}>{(r) => <Cluster row={r()} here deck={props.deck} ui={props.ui} run={run} />}</For></ul>
      </Show>
      <Show when={plan()}>{(p) => <>
        <h3>Go there ourselves</h3>
        <PlanCard plan={p()} quiet onCourse={() => { const { drive } = p(), to = id(); props.ui.showBelt(undefined); props.deck.course(to, undefined, drive); }} />
      </>}</Show>
    </div>
  );
}

/** Nobody is after it yet. */
function Send(props: Frame & { row: CometRow; run: (move: (g: Game) => Did) => void }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const id = () => props.row.comet.id;
  const hold = createMemo(() => gangHold(game(), id()));
  return (
    <section class="sc-plan">
      <Show when={canStop(props.row.comet) && !props.row.owner}><p class="cm-line"><b>Stop it, and keep it.</b> A gang goes out, stands on it and boils it until it slows down. What is left lies in the belt, kilometres of ice, and is ours.</p></Show>
      <Show when={hold()} fallback={<button class="uc-go" onClick={() => { const comet = id(); props.run((g) => sendGang(g, comet)); }}><Icon name="wren" size={17} />Send a gang · {cr(GANG_PRICE)}, {daysOf(gangDays(game(), props.row.comet))}</button>}>
        {(why) => <p class="uc-hint">{why()}</p>}
      </Show>
    </section>
  );
}

/** The gang stands on it: how it is to be stopped, by which way, and where it is to lie. */
function Met(props: Frame & { chase: Chase; run: (move: (g: Game) => Did) => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const routes = createMemo(() => routesFor(game()));
  const [picked, setPicked] = createSignal<Partial<StopPlan>>({});
  const plan = (): StopPlan => ({ engine: 'steam', place: 'ceres', ...picked(), route: routes().includes(picked().route!) ? picked().route! : routes()[0] ?? 'straight' });
  const sheet = createMemo(() => stopSheet(game(), plan()));
  const hold = createMemo(() => stopHold(game(), plan()));
  const blocks = createMemo(() => blocksOf(game(), props.chase.comet));
  const set = (part: Partial<StopPlan>) => { setPicked((was) => ({ ...was, ...part })); };
  const seen = useInSight();
  const lost = (part: Partial<StopPlan>) => { const s = stopSheet(game(), { ...plan(), ...part }); return s ? Math.round(s.lost * 100) + '% goes out of the back' : 'Too late for that'; };
  return (
    <Show when={!props.chase.owner} fallback={
      <section class="sc-plan" data-hold>
        <p class="sc-hold">{owners[props.chase.owner!].name} was here first, and sits by its flag. It can be talked to.</p>
        <button class="uc-go" disabled={(game().company?.account ?? 0) < BUY_OUT} onClick={() => props.run(buyOut)}>Buy it · {cr(BUY_OUT)}</button>
        <button class="uc-deal" onClick={() => props.run(callGang)}>Let them have it, and come home</button>
      </section>
    }>
      <section ref={seen} class="sc-plan cm-met" aria-label="How to stop it">
        <p class="cm-line"><b>Our gang stands on it.</b> They wait {left(props.chase.due - now())} for a word. Then they cut what they can carry, and come home.</p>
        <Show when={routes().length} fallback={<p class="sc-hold">It is past the belt, and too late to stop it.</p>}>
          <Choice name="What pushes">
            <For each={['steam', 'torch'] as const}>{(engine) => <Pick on={plan().engine === engine} name={engineNames[engine].name} does={engineNames[engine].does} says={lost({ engine })} press={() => set({ engine })} />}</For>
          </Choice>
          <Show when={routes().length > 1}>
            <Choice name="Which way"><For each={routes()}>{(route) => <Pick on={plan().route === route} name={routeNames[route].name} does={routeNames[route].does} says={lost({ route })} press={() => set({ route })} />}</For></Choice>
          </Show>
          <Choice name="Where it is to lie">
            <For each={placesFor}>{(place) => <Pick on={plan().place === place} name={spotName(place)} does={placeWords[place]} says={(() => { const s = stopSheet(game(), { ...plan(), place }); return s ? daysOf(s.days) : 'Too late'; })()} press={() => set({ place })} />}</For>
          </Choice>
          <Show when={sheet()}>{(s) =>
            <dl class="cm-facts">
              <div><dt>Lies still in</dt><dd>{daysOf(s().days)}</dd></div>
              <div><dt>Left of it</dt><dd>{sizeWords(s().metres)}, {s().pods[0].toLocaleString('en-US')} to {s().pods[1].toLocaleString('en-US')} pods</dd></div>
              <div><dt>Costs</dt><dd>{cr(s().cost)}</dd></div>
            </dl>
          }</Show>
          <Show when={hold()}><p class="sc-hold">{hold()}</p></Show>
          <button class="uc-go" disabled={!!hold()} onClick={() => { const way = plan(); props.run((g) => stopComet(g, way)); }}>Stop it at {spotName(plan().place)}</button>
        </Show>
        <button class="uc-deal" onClick={() => props.run(cutComet)}>Cut {blocks().pods} pods, and let it go · {cr(blocks().cr)}</button>
      </section>
    </Show>
  );
}
function Choice(props: { name: string; children: JSX.Element }) {
  return <div class="cm-choice" role="group" aria-label={props.name}><h4>{props.name}</h4>{props.children}</div>;
}
function Pick(props: { on: boolean; name: string; does: string; says: string; press: () => void }) {
  return <button aria-pressed={props.on ? 'true' : 'false'} onClick={() => props.press()}><b>{props.name}</b><em>{props.says}</em><Show when={props.on}><small>{props.does}</small></Show></button>;
}

/** Something happened on the way, and the gang wants to know what to do. */
function Ask(props: Frame & { chase: Chase; run: (move: (g: Game) => Did) => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const what = createMemo(() => mishap(game(), props.chase.ask!.id)), seen = useInSight();
  return (
    <section ref={seen} class="sc-plan cm-ask" data-hold aria-live="polite">
      <b>{what().title}</b>
      <p class="cm-line">{what().word}</p>
      <For each={what().ways}>{(way, i) => <button class="uc-room-row" onClick={() => { const pick = i() as 0 | 1; props.run((g) => answerGang(g, pick)); }}><span><b>{way.label}</b><small>{way.does}</small></span><Glyph name="right" size={16} /></button>}</For>
      <p class="uc-hint">Without a word from us in {left(props.chase.ask!.until - now())}, they {what().ways[0].label.toLowerCase()}.</p>
    </section>
  );
}

/** What waits for the captain's word, on the first page of the Belt board. */
export function GangCall(props: { game: Game; open: (id: string) => void }) {
  return (
    <Show when={gangAsks(props.game)}>{(text) =>
      <button class="uc-belt-open cm-call" onClick={() => props.open(cometLog(props.game).chase!.comet)}>
        <Icon name="comet" size={26} /><span><b>A call from the gang</b><small>{text()}</small></span><Glyph name="right" size={18} />
      </button>
    }</Show>
  );
}

/** The comets on the chart, and the one our gang is after, as rows of the board. */
export function CometList(props: Frame & { pick: (id: string) => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const rows = createMemo(() => cometRows(game()));
  const hauled = () => { const c = cometLog(game()).chase; return c?.step === 'haul' ? c : undefined; };
  const word = (r: CometRow) => {
    const c = cometLog(game()).chase;
    if (c?.comet === r.comet.id) return c.step === 'met' ? 'Our gang stands on it' : 'Our gang is there in ' + left(c.due - now());
    return r.owner ? owners[r.owner].name + ' has it' : r.state === 'heard' ? 'Only we hear it' : 'Nearest ' + nearWords(r.near);
  };
  return (
    <>
      <h3>Comets</h3>
      <Show when={rows().length || hauled()} fallback={<p class="uc-hint">None on the chart today. They come by themselves, every year or so, out of a cloud two thousand times as far off as the Sun.</p>}>
        <ul class="sc-list">
          <Show when={hauled()}>{(c) =>
            <li style={{ '--ink': '#a8f2ea' }}><button onClick={() => props.pick(c().comet)}><i><Icon name="comet" size={22} /></i><span><b>{spotName(c().comet)}</b><small>Ours, and on its way to {spotName(c().place!)}</small></span><em class="cm-when">{left(c().due - now())}</em></button></li>
          }</Show>
          <For each={rows()} keyed={(r) => r.comet.id}>{(r) =>
            <li style={{ '--ink': r().comet.color }} data-here={game().inPort && game().world === r().comet.id}>
              <button onClick={() => props.pick(r().comet.id)}><i><Icon name="comet" size={22} /></i><span><b>{r().comet.name}</b><small>{r().size} · {word(r())}</small></span><em class="cm-when">{r().au.toFixed(1)} AU</em></button>
            </li>
          }</For>
        </ul>
      </Show>
      <Show when={game().company}><Posts deck={props.deck} ui={props.ui} /></Show>
    </>
  );
}
/** Listening posts: which part of the sky to listen to. */
function Posts(props: Frame) {
  const { game, now, run, told } = useSay(props);
  const posts = createMemo(() => skyParts.map((part) => {
    const own = cometLog(game()).posts.filter((p) => p.part === part), out = own.filter((p) => p.from <= now()).length, next = own.find((p) => p.from > now());
    return { part, own: own.length, word: next ? 'A post is there in ' + left(next.from - now()) : out > 1 ? 'Two posts listen. Seven years’ warning' : out ? 'One post listens. Three years’ warning' : parts[part].word, hold: postHold(game(), part) };
  }));
  return (
    <>
      <h3>Listening posts</h3>
      <p class="uc-hint">Everybody sees a comet a year before it is here. A post hears it years before that, and nobody else does.</p>
      <Show when={told()}><p class="uc-told" aria-live="polite">{told()}</p></Show>
      <ul class="sc-list cm-posts">
        <For each={posts()} keyed={(p) => p.part}>{(p) =>
          <li><div>
            <i><Icon name="radar" size={20} /></i>
            <span><b>{parts[p().part].name}</b><small>{p().word}</small></span>
            <Show when={p().own < POSTS_MOST}><button class="uc-deal" disabled={!!p().hold} title={p().hold} onClick={() => { const { part } = p(); run((g) => sendPost(g, part)); }}>{p().own ? 'A second' : 'Send one'} · {cr(postPrice(game()))}</button></Show>
          </div></li>
        }</For>
      </ul>
    </>
  );
}

/** A depot at a place where nobody else has one: two ways to send it, and the crates in it for whoever gets there. */
export function Depot(props: Frame & { reach: FarId; run: (move: (g: Game) => Did) => void }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  const tender = () => beltLog(game()).tenders[props.reach];
  const crates = createMemo(() => (game().world === props.reach ? cratesHere(game()) : 0));
  return (
    <>
      <Show when={tender()?.ours && tender()!.from > now()}><p class="sc-dark"><Icon name="fuel" size={16} />Our depot is there in {left(tender()!.from - now())}.</p></Show>
      <Show when={!tender()}>
        <section class="sc-plan">
          <p class="cm-line"><b>Send a depot ahead.</b> Fuel, stores and 60 crates of food, there before she is. Nobody else keeps one.</p>
          <div class="cm-two">
            <For each={['slow', 'fast'] as const}>{(by: Carrier) => {
              const offer = createMemo(() => depotOffer(game(), props.reach, by)), hold = createMemo(() => depotHold(game(), props.reach, by));
              return <button class="uc-room-row" disabled={!!hold()} title={hold()} onClick={() => { const to = props.reach; props.run((g) => sendDepot(g, to, by)); }}><span><b>{carriers[by].name}</b><small>{span(offer().days * DAY)}</small></span><em>{cr(offer().cost)}</em></button>;
            }}</For>
          </div>
          <Show when={depotHold(game(), props.reach, 'slow')}>{(why) => <p class="uc-hint">{why()}</p>}</Show>
        </section>
      </Show>
      <Show when={crates()}>
        <section class="sc-plan">
          <p class="cm-line"><b>{crates()} crates of food stand in the hut.</b> When the stores run out on the way, the crew opens one.</p>
          <button class="uc-deal" onClick={() => props.run(loadCrates)}>Load crates</button>
        </section>
      </Show>
    </>
  );
}
