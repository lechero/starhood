import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import { dressOf } from '~/engine/uncharted/windfall-look';
import { benchHold, benchItem, feed, hoursFor, knownItems, make, metals, patch, recipes, stockKg } from '~/lib/uncharted/bench';
import { built, conditionOf, engineOf, systems, wearOf, works } from '~/lib/uncharted/engine-room';
import { bunkerWord, conditionWord, driveWords, engineDesk, firstPick, readList, readSystems, roundsWord, torchWord, workWord, type EngineKey, type EnginePick } from '~/lib/uncharted/engine-desk';
import { engineIn, markOf } from '~/lib/uncharted/engines';
import { feedName, setPlain, torchHold } from '~/lib/uncharted/torch';
import { build, engineer, service, setDown, wentAft } from '~/lib/uncharted/engineering';
import { faces, pipPortrait } from '~/lib/uncharted/faces';

import { goodsNames, ownPods } from '~/lib/uncharted/goods';
import { answerHum, heardHum, humCard, humNews, humState, type HumAsk, type HumCard as Tale, type HumChoice } from '~/lib/uncharted/hum';
import { HOUR, did, systemIds, type Did, type Game, type GoodsId, type SystemId, type WorkId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { onBench } from '~/lib/uncharted/fab-bench';
import { Portrait } from './art';
import { BenchAsk, Drawings } from './FabBench';
import { holdDialog } from './held-dialog';
import { Icon, type IconName } from './icons';
import { usePlay, type Ui } from './play';
import { left, span } from '~/lib/uncharted/readings';
import './prospect-desk.css';
import './engineering.css';

const systemIcons: Record<SystemId, IconName> = { drive: 'drive', reactor: 'reactor', radiators: 'radiators', pumps: 'fuel', arm: 'arm', air: 'water' };
const workIcons: Record<WorkId, IconName> = { collar: 'collar', jigs: 'bench', crawler: 'crawler', trolley: 'arm', loop: 'water', store: 'layers', mounts: 'radar' };
const moveIcons: Partial<Record<EngineKey['move'], IconName>> = { service: 'engine', build: 'bench' };
type Tab = 'systems' | 'build' | 'bench';
const tabs: { id: Tab; name: string }[] = [{ id: 'systems', name: 'Systems' }, { id: 'build', name: 'To build' }, { id: 'bench', name: 'Bench' }];
const some = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');

/**
 * The engine room: her hull as glass with everything the engineer looks after at its own place, and beside it
 * what is worn, what can be built into her and the bench. It lies over the whole deck.
 */
export function EngineeringDesk(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, change, now, last, passTime } = usePlay(() => props.deck, () => props.ui);
  let dialog!: HTMLDialogElement;
  let stage!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  let scroll!: HTMLDivElement;
  const marks = new Map<string, HTMLElement>();
  const [tab, setTab] = createSignal<Tab>('systems');
  const [pick, setPick] = createSignal<EnginePick | undefined>();
  const [look, setLook] = createSignal<object>();
  const [said, setSaid] = createSignal<string>();
  const [failed, setFailed] = createSignal(false);
  const mate = createMemo(() => engineer(game()));
  const own = () => { const p = pick(); return p && (p.kind === 'system') === (tab() === 'systems') ? p : undefined; };
  // While the engineer asks something, that comes first: nothing else is offered until it is chosen.
  const about = createMemo(() => { const at = tab(); return at === 'bench' ? undefined : own() ?? (humCard(game()) ? undefined : firstPick(game(), at)); });
  const hums = () => ['heard', 'opening', 'crack'].includes(game().engineering?.hum?.part ?? '') && !built(game(), 'collar');
  const desk = createMemo(() => engineDesk(game(), about(), now()));
  const s = () => sheet(game());
  const skip = () => props.ui.skip();
  const making = () => game().bench.queue.filter((w) => w.until > now());
  /** What is left of a part before it has to be taken apart, out of a hundred. */
  const sound = (id: SystemId) => 100 - Math.round(Math.min(100, wearOf(game(), id)));
  const isOn = (kind: EnginePick['kind'], id: string) => about()?.kind === kind && about()?.id === id;

  function choose(next?: EnginePick, toTab = true) {
    setSaid(undefined);
    setPick(next);
    setLook({});
    if (next && toTab) setTab(next.kind === 'system' ? 'systems' : 'build');
  }
  function run(move: (game: Game) => Did) {
    const made = act(move, true);
    setSaid(last() || undefined);
    return made;
  }
  function press(key: EngineKey) {
    if (key.move === 'service') return void run((g) => service(g, key.system!));
    if (key.move === 'build') return void run((g) => build(g, key.work!));
    if (key.move === 'down') {
      props.ui.setSkip(undefined);
      return void run(setDown);
    }
    const job = game().engineering?.job;
    if (skip()) props.ui.setSkip(undefined);
    else if (job) passTime(job.until - now() + 1);
  }
  const answer = (choice: HumChoice) => {
    if (run((g) => answerHum(g, choice)) && choice !== 'later') { setPick(undefined); setLook({}); }
  };
  const close = () => { if (props.ui.board() === 'engine') props.ui.leaveDesk(); };
  // What was heard at the desk does not come up again outside. The captain has been aft.
  createEffect(() => !!humNews(game()), (news) => { if (news) change(heardHum); });
  // What was said of the last move goes when the next thing happens.
  createEffect(() => game().engineering?.job?.until, () => { setSaid(undefined); });
  onSettled(() => {
    dialog.showModal();
    change(wentAft);
    const release = modalBack(dialog, () => dialog.close());
    let dead = false, stop: (() => void) | undefined;
    import('~/engine/uncharted/engineering-view').then(({ engineeringView }) => {
      if (dead) return;
      stop = engineeringView(canvas, stage, marks, () => {
        const g = game(), at = pick(), work = at?.kind === 'work' ? works[at.id].at : undefined, place = at?.kind === 'system' ? at.id : work;
        return {
          states: Object.fromEntries(systemIds.map((id) => [id, conditionOf(g, id)])) as Record<SystemId, ReturnType<typeof conditionOf>>,
          chosen: tab() === 'bench' ? 'bench' : place, system: tab() === 'bench' ? undefined : systemIds.find((id) => id === place), look: look(), bench: onBench(g, now()), built: engineOf(g).built, manned: !!engineer(g), job: desk().job?.at,
          hums: hums(), dress: dressOf(g), engine: engineIn(g).id, mark: markOf(g),
        };
      });
    }).catch(() => { if (!dead) setFailed(true); });
    return () => {
      dead = true;
      stop?.();
      props.ui.setSkip(undefined);
      dialog.close();
      release();
    };
  });

  return (
    <dialog ref={dialog} class="uc-desk uc-aft" aria-label="Engine room" onClose={close} onKeyDown={(e) => e.stopPropagation()}>
      <header class="uc-desk-bar">
        <button onClick={() => dialog.close()} title="Close · Esc"><Glyph name="left" size={18} /><span>Back</span></button>
        <div>
          <strong>Engine room</strong>
          <small>{roundsWord(game())}</small>
        </div>
        <p class="uc-aft-stock"><small>In the bunker</small><b>{bunkerWord(game())}</b></p>
      </header>

      <div class="uc-desk-stage" data-bench={tab() === 'bench'} ref={stage} tabindex="0" role="group" aria-label="The ship, seen through her hull. Drag or use the arrow keys to turn her.">
        <canvas ref={canvas} aria-hidden="true" />
        <Show when={failed()}><p class="uc-desk-blank">The picture did not load. Everything on the right still works.</p></Show>
        <For each={systemIds}>{(id) =>
          <button class="uc-sign uc-aft-mark" ref={(el) => { marks.set(id, el); }} data-state={conditionOf(game(), id)} data-picked={isOn('system', id)} data-chosen={pick()?.id === id}
            title={systems[id].name} aria-label={systems[id].name + ', ' + conditionWord(game(), id).toLowerCase()} onClick={() => choose({ kind: 'system', id })}>
            <i><Icon name={systemIcons[id]} size={20} /></i><span>{systems[id].name}</span>
          </button>
        }</For>
        <Show when={hums() && desk().hum}>
          <button class="uc-sign uc-aft-mark uc-aft-hum" ref={(el) => { marks.set('hum', el); }} title={desk().hum!.title} aria-label={desk().hum!.title}
            onClick={() => scroll.scrollTo({ top: 0, behavior: 'smooth' })}><i><Icon name="hum" size={20} /></i></button>
        </Show>
        <Show when={mate() && faces[mate()!.id]}>
          <div class="uc-aft-who" ref={(el) => { marks.set('who', el); }} data-busy={!!desk().job} aria-hidden="true"><img src={faces[mate()!.id]!.round} alt="" width="34" height="34" /></div>
        </Show>
        <Show when={pick() || tab() === 'bench'}><button class="uc-aft-whole" onClick={() => { if (tab() === 'bench') setTab('systems'); choose(undefined); }}><Icon name="expand" size={16} />All of her</button></Show>
      </div>

      <section class="uc-desk-panel" aria-label="What is to be done">
        <div class="uc-desk-scroll" ref={scroll}>
          <Show when={said() ?? (desk().hum ? undefined : desk().says)}>{(line) =>
            <div class="uc-desk-pip">
              <Show when={mate()} fallback={<img src={pipPortrait} alt="" width="46" height="46" />}>{(m) => <Portrait id={m().id} size={46} label={m().name} />}</Show>
              <p aria-live="polite">{line()}</p>
            </div>
          }</Show>
          <Show when={desk().hum}>{(card) =>
            <section class="uc-hum" aria-label={card().title}>
              <h3><img class="uc-hum-face" src={(mate() && faces[mate()!.id]?.round) || pipPortrait} alt="" width="40" height="40" />{card().title}</h3>
              <For each={card().text.split('\n\n')}>{(part) => <p>{part}</p>}</For>
              <Asks card={card()} here answer={answer} />
            </section>
          }</Show>
          <Show when={humState(game())}>{(line) => <p class="uc-aft-sent"><Icon name="deed" size={17} />{line()}</p>}</Show>
          <div class="uc-aft-tabs" role="group" aria-label="Show">
            <For each={tabs}>{({ id, name }) => <button aria-pressed={tab() === id ? 'true' : 'false'} onClick={() => { if (id === 'bench' || tab() === 'bench') setLook({}); setTab(id); }}>{name}</button>}</For>
          </div>

          <Show when={tab() === 'systems'}>
            <ul>
              <For each={readSystems(game())}>{(id) =>
                <li>
                  <button class="uc-part" data-state={conditionOf(game(), id)} data-picked={isOn('system', id)} aria-expanded={isOn('system', id) ? 'true' : 'false'} onClick={() => choose({ kind: 'system', id })}>
                    <i><Icon name={systemIcons[id]} size={21} /></i>
                    <span>
                      <b>{systems[id].name}<em>{conditionWord(game(), id)}</em></b>
                      <Show when={id === 'drive'}><small class="uc-aft-engine">{driveWords(game()).name}</small></Show>
                      <span class="uc-wear" role="img" aria-label={'Sound for ' + sound(id) + ' of 100'}><i style={{ width: Math.max(1.5, sound(id)) + '%' }} /></span>
                      <Show when={isOn('system', id)}><small>{id === 'drive' ? driveWords(game()).does : systems[id].does}</small><small>{id === 'drive' ? driveWords(game()).wears : systems[id].wears}.</small></Show>
                    </span>
                  </button>
                  <Show when={id === 'drive' && torchWord(game())}>{(line) =>
                    <div class="uc-aft-torch">
                      <p>{torchHold(game()) ? line() + ' ' + torchHold(game()) : line()}</p>
                      <button disabled={!!torchHold(game())} onClick={() => run((g) => (g.engines?.plain ? did(setPlain(g, false), 'It takes ' + feedName(g) + ' again, as long as there is some aboard.') : did(setPlain(g, true), 'It runs plain from the next burn. The ' + feedName(g) + ' stays in the hold.')))}>
                        {game().engines?.plain ? 'Feed it ' + feedName(game()) : 'Run it plain'}
                      </button>
                    </div>
                  }</Show>
                </li>
              }</For>
            </ul>
            <p class="uc-aft-note">A worn system fails more often, and never more than that. The rounds mend the most worn one first.</p>
          </Show>

          <Show when={tab() === 'build'}>
            <ul>
              <For each={readList(game())}>{(id) =>
                <li>
                  <button class="uc-part" data-built={built(game(), id)} data-picked={isOn('work', id)} aria-expanded={isOn('work', id) ? 'true' : 'false'} onClick={() => choose({ kind: 'work', id })}>
                    <i><Icon name={built(game(), id) ? 'paid' : workIcons[id]} size={21} /></i>
                    <span>
                      <b>{works[id].name}<em>{built(game(), id) ? 'Built' : workWord(game(), id)}</em></b>
                      <small>{works[id].does}</small>
                      <Show when={!built(game(), id)}><small class="uc-aft-cost">{needs(id)}</small></Show>
                    </span>
                  </button>
                </li>
              }</For>
            </ul>
            <p class="uc-aft-note">It all comes out of the bunker and stays in the ship. A job goes on in flight and in port, one at a time.</p>
          </Show>

          <Show when={tab() === 'bench'}>
            <BenchAsk game={game()} run={run} />
            <p class="uc-aft-note">{some(s().lines, 'line')} · tooling {s().tooling} · {Math.round(stockKg(game()))} of {s().bunkerKg} kg in the bunker.
              Aboard: {some(game().bench.patches, 'patch plate')}, {some(game().bench.decoys, 'decoy')}, {some(game().bench.belts, 'ammo pack')}, {some(game().salvos ?? 0, 'missile salvo')}.</p>
            <div class="uc-aft-feed">
              <For each={[...metals, 'basalt', 'pgm'] as GoodsId[]}>{(goods) =>
                <Show when={ownPods(game(), goods)}><button onClick={() => run((g) => feed(g, goods, 1))}>Strike down a pod of {goodsNames[goods].toLowerCase()}</button></Show>
              }</For>
              <Show when={game().bench.patches > 0 && game().hull < s().hullPoints}><button onClick={() => run(patch)}>Fit a patch plate</button></Show>
            </div>
            <Show when={making().length}>
              <p class="uc-aft-sent"><Icon name="clock" size={17} /><span>On the bench: {making().map((w) => benchItem(game(), w.item) + ', ' + left(w.until - now())).join(' · ')}</span>
                <button onClick={() => { if (skip()) props.ui.setSkip(undefined); else passTime(making()[0].until - now() + 1); }}>{skip() ? 'Pause' : 'Wait for it'}</button></p>
            </Show>
            <ul>
              <For each={knownItems(game())}>{(id) =>
                <li class="uc-part" data-held={!!benchHold(game(), id)}>
                  <i><Icon name="bench" size={21} /></i>
                  <span>
                    <b>{recipes[id].name}</b>
                    <small>{recipes[id].does} · {recipes[id].metal} kg metal{recipes[id].basalt ? ', ' + recipes[id].basalt + ' kg basalt' : ''} · {span(hoursFor(game(), id) * HOUR)}</small>
                    <Show when={benchHold(game(), id)}>{(why) => <small class="uc-aft-cost">{why()}</small>}</Show>
                  </span>
                  <button disabled={!!benchHold(game(), id)} onClick={() => run((g) => make(g, id))}>Make</button>
                </li>
              }</For>
            </ul>
            <Drawings game={game()} run={run} />
          </Show>
        </div>
        <Show when={desk().job || desk().main}>
          <footer>
            <Show when={desk().job}>{(job) =>
              <div class="uc-desk-clock">
                <progress aria-label={job().name} max="1" value={job().share} />
                <small>{job().name} · {job().left} left</small>
              </div>
            }</Show>
            <Show when={desk().main}>{(key) =>
              <>
                <Show when={key().hold}>{(why) => <p class="uc-desk-why">{why()}</p>}</Show>
                <button class="uc-desk-go" disabled={!!key().hold} onClick={() => press(key())}>
                  <Show when={key().move === 'skip'} fallback={<Icon name={moveIcons[key().move] ?? 'engine'} size={19} />}><Glyph name="faster" size={17} /></Show>
                  <span>{key().move === 'skip' && skip() ? 'Pause' : key().label}{key().small && !key().hold ? ' · ' + key().small : ''}</span>
                </button>
              </>
            }</Show>
            <Show when={desk().other}>{(key) => <div class="uc-desk-more"><button onClick={() => press(key())}>{key().label}</button></div>}</Show>
          </footer>
        </Show>
      </section>
    </dialog>
  );
}
/** What a work takes, in a line. */
const needs = (id: WorkId) => {
  const { metal, basalt, pgm, skill } = works[id];
  return [metal + ' kg metal', basalt && basalt + ' kg basalt', pgm && pgm + ' kg platinum group', skill && 'skill ' + skill].filter(Boolean).join(', ');
};

/** The answers to a part of the tale, the first of them lit. At the desk there is no later: it waits here already. */
function Asks(props: { card: Tale; here?: boolean; answer: (choice: HumChoice) => void }) {
  const asks = () => props.card.asks.filter((ask) => !props.here || ask.id !== 'later');
  const why = () => asks().find((ask) => ask.hold)?.hold;
  const label = (ask: HumAsk) => ask.label + (ask.small ? ' · ' + ask.small : '');
  return (
    <div class="uc-hum-asks">
      <Show when={why()}>{(line) => <p>{line()}</p>}</Show>
      <For each={asks()}>{(ask, i) => <button data-first={!i()} disabled={!!ask.hold} onClick={() => props.answer(ask.id)}>{label(ask)}</button>}</For>
    </div>
  );
}

/** A part of the tale, when it is new: the engineer comes to the captain with it, once. What is not answered here waits in Engineering. */
export function HumPage(props: { card: Tale; answer: (choice: HumChoice) => void }) {
  let dialog!: HTMLDialogElement;
  useDeckWord('page');
  onSettled(() => holdDialog(dialog));
  return (
    <dialog ref={dialog} class="uc-veil" aria-label={props.card.title} onCancel={(event) => event.preventDefault()}>
      <article class="uc-card uc-story" data-page tabindex="-1" autofocus>
        <header>
          <Show when={props.card.who} fallback={<img class="uc-hum-face" src={pipPortrait} alt="" width="52" height="52" />}>{(who) => <Portrait id={who().id} size={52} label={who().name} />}</Show>
          <small>Engineering<i> · {props.card.who?.name ?? 'Pip'}</i></small>
        </header>
        <h2>{props.card.title}</h2>
        <For each={props.card.text.split('\n\n')}>{(part) => <p>{part}</p>}</For>
        <footer><Asks card={props.card} answer={(choice) => props.answer(choice)} /></footer>
      </article>
    </dialog>
  );
}
