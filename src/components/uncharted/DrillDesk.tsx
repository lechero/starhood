import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import { siteOf } from '~/lib/uncharted/claims';
import {
  answerDrill, caseHold, caseHole, CASING, drillAdvice, drillCall, drillDesk, fitHead, hasDrill, headHold, headsFrom, orderAll, orderRig, pocketWords, rateWords, rigHold, rigPrice, rigSense,
  setOrder, stockHeads, turnHold, turnTo,
} from '~/lib/uncharted/drill';
import { layerWords } from '~/lib/uncharted/drill-ground';
import { drillPicture, headLeft, headNote, orderNote, readout, seamLeft, sideWords, waits } from '~/lib/uncharted/drill-look';
import { heads, orders, rigOf, rigs } from '~/lib/uncharted/drill-run';
import { headIds, rigIds, type DrillPlace } from '~/lib/uncharted/drill-types';
import { pipPortrait } from '~/lib/uncharted/faces';
import { goodsNames } from '~/lib/uncharted/goods';
import { collect, collectHold } from '~/lib/uncharted/outposts';
import { visitHold } from '~/lib/uncharted/rock-site';
import { spoken } from '~/lib/uncharted/readings';
import { oreInk } from '~/lib/uncharted/rock-look';
import { cr, DAY, type Did, type Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './prospect-desk.css';
import './drill-desk.css';

/**
 * The drill desk: the ground of one claim cut open with the string in it, and everything a captain can
 * tell the crew. It lies over the whole deck, and the drill goes on while somebody looks.
 */
export function DrillDesk(props: { deck: DeckFrame; ui: Ui; id: string }) {
  const { game, act, now, last } = usePlay(() => props.deck, () => props.ui);
  let dialog!: HTMLDialogElement;
  let stage!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  const marks = new Map<string, HTMLElement>();
  const [failed, setFailed] = createSignal(false);
  const [said, setSaid] = createSignal<{ site: string; text: string }>();
  const desk = createMemo((was?: NonNullable<ReturnType<typeof drillDesk>>) => drillDesk(game(), props.id) ?? was!);
  const mine = createMemo(() => game().deeds.filter((deed) => hasDrill(game(), deed)).map((deed) => ({ id: deed.site, name: siteOf(deed.site)!.name, calls: !!drillCall(game(), deed) })));
  const layers = createMemo(() => desk().column.layers.flatMap((layer, n) => (layer.from < desk().known && layer.to <= desk().column.bed[1] + 0.01 || layer.from < desk().known && desk().drill.place === 'under' ? [{ ...layer, n }] : [])));
  const up = () => collectHold(game(), props.id);
  const dismiss = () => dialog.close();

  function run(move: (game: Game) => Did) {
    const site = props.id;
    act(move, true);
    setSaid({ site, text: last() });
  }
  const places = createMemo((): { id: DrillPlace; name: string; note: string; ink: string; key: string }[] => {
    const { column, pockets, drill, site } = desk();
    return [
      { id: 'seam', name: 'The seam', note: goodsNames[site.ore] + '. ' + seamLeft(game(), desk()), ink: oreInk(site.ore), key: 'Back to it' },
      ...pockets.filter((p) => p.left > 0).map((p) => ({ id: p.n, name: 'Pocket at ' + Math.round(p.depth) + ' m', note: goodsNames[p.ore] + ', ' + pocketWords(p) + '. One head, and ' + rigOf(drill).change + ' hours.', ink: oreInk(p.ore), key: 'Turn off' })),
      { id: 'under' as const, name: 'Under the bed', note: goodsNames[column.under.ore] + ', from ' + Math.round(column.under.from) + ' m down. It comes up slowly, and does not run out.', ink: oreInk(column.under.ore), key: 'Go down' },
    ];
  });
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, dismiss);
    let dead = false, stop: (() => void) | undefined;
    import('~/engine/uncharted/drill-view').then(({ drillView }) => {
      if (dead) return;
      stop = drillView(canvas, stage, marks, () => drillPicture(desk(), now(), !!props.ui.skip()));
    }).catch(() => { if (!dead) setFailed(true); });
    return () => {
      dead = true;
      stop?.();
      dialog.close();
      release();
    };
  });

  return (
    <dialog ref={dialog} class="uc-desk uc-drill" aria-label={'The drill on ' + desk().site.name} onClose={() => props.ui.setDrill(undefined)} onKeyDown={(e) => e.stopPropagation()}>
      <header class="uc-desk-bar">
        <button onClick={dismiss} title="Close · Esc"><Glyph name="left" size={18} /><span>Back</span></button>
        <div>
          <strong>{desk().site.name}</strong>
          <small>{rigOf(desk().drill).name} · {goodsNames[desk().site.ore]}</small>
        </div>
        <dl>
          <For each={readout(desk())} keyed={(row) => row.name}>{(row) => <div data-row={row().name}><dt>{row().name}</dt><dd>{row().text}<small>{row().note}</small></dd></div>}</For>
        </dl>
      </header>

      <div class="uc-desk-stage" ref={stage} tabindex="0" role="group" aria-label="The ground cut open. Drag or use the arrow keys to turn it, and come closer to see the head.">
        <canvas ref={canvas} aria-hidden="true" />
        <Show when={failed()}><p class="uc-desk-blank">The picture did not load. Everything on the right still works.</p></Show>
        <For each={layers()} keyed={(layer) => layer.n}>{(layer) =>
          <div class="uc-layer" ref={(el) => { marks.set('l' + layer().n, el); }} data-hide="true" data-now={desk().depth >= layer().from && desk().depth < layer().to} aria-hidden="true">
            <span><b>{layerWords[layer().kind].name}</b><small>{Math.round(layer().from)} to {Math.round(layer().to)} m</small></span>
          </div>
        }</For>
        <For each={desk().pockets} keyed={(p) => p.n}>{(p) =>
          <div class="uc-pocket" ref={(el) => { marks.set('p' + p().n, el); }} style={{ '--ore': oreInk(p().ore) }} aria-hidden="true">
            <span><b>{goodsNames[p().ore]}</b><small>{p().left ? 'pocket' : 'empty'}</small></span>
          </div>
        }</For>
        <div class="uc-head-mark" ref={(el) => { marks.set('head', el); }} data-stuck={!!desk().drill.stuck} aria-hidden="true"><span>{Math.round(desk().depth)} m</span></div>
        <Show when={mine().length > 1}>
          <nav class="uc-desk-rocks" aria-label="Our drills">
            <For each={mine()} keyed={(row) => row.id}>{(row) =>
              <button aria-current={row().id === props.id ? 'true' : undefined} onClick={() => props.ui.setDrill(row().id)}>
                <i data-calls={row().calls}><Icon name="drill" size={19} /></i><span>{row().name}</span>
              </button>
            }</For>
          </nav>
        </Show>
      </div>

      <section class="uc-desk-panel" aria-label="What the crew is told">
        <div class="uc-desk-scroll">
          <div class="uc-desk-pip">
            <img src={pipPortrait} alt="" width="46" height="46" />
            <p aria-live="polite">{said()?.site === props.id ? said()!.text : drillAdvice(game(), desk())}</p>
          </div>

          <Show when={desk().call}>{(call) =>
            <section class="uc-drill-ask" data-kind={call().kind} aria-label={call().title}>
              <b>{call().title}</b>
              <p>{call().text}</p>
              <div>
                <For each={[0, 1] as const}>{(pick) =>
                  <button disabled={!!call().ways[pick].hold} onClick={() => { const id = props.id; run((g) => answerDrill(g, id, pick)); }}>
                    <b>{call().ways[pick].label}</b><small>{call().ways[pick].hold ?? call().ways[pick].note}</small>
                  </button>
                }</For>
              </div>
              <Show when={call().until}>{(until) => <small>{waits((until() - now()) / DAY)} {call().kind === 'stuck' ? '' : call().else}</small>}</Show>
            </section>
          }</Show>

          <h3>How hard<Show when={desk().pace?.from === 'seam' && desk().next}>{(next) => <em>{layerWords[next().kind].name.toLowerCase()} at {Math.round(next().from)} m</em>}</Show></h3>
          <div class="uc-drill-pace" role="radiogroup" aria-label="How hard">
            <For each={desk().orders} keyed={(row) => row.id}>{(row) =>
              <button role="radio" aria-checked={row().on ? 'true' : 'false'} onClick={() => { const id = props.id, order = row().id; if (!row().on) run((g) => setOrder(g, id, order)); }}>
                <b>{row().name}</b><small>{rateWords(row().rate)}</small>
              </button>
            }</For>
          </div>
          <p class="uc-drill-note">{orderNote(desk(), desk().drill.order)}</p>

          <h3>The head<em>{desk().drill.rack} in the rack</em></h3>
          <div class="uc-drill-heads" role="radiogroup" aria-label="The head">
            <For each={headIds}>{(head) => {
              const on = () => desk().drill.head === head, hold = () => headHold(game(), desk().deed, head);
              return (
                <button role="radio" aria-checked={on() ? 'true' : 'false'} disabled={!on() && !!hold()} title={heads[head].does} onClick={() => { const id = props.id; if (!on()) run((g) => fitHead(g, id, head)); }}>
                  <b>{heads[head].name}</b><small>{headNote(desk(), head)}</small>
                  <Show when={on() && headLeft(desk()) !== undefined}><progress aria-label="What is left of it" max="1" value={headLeft(desk())} /></Show>
                </button>
              );
            }}</For>
          </div>
          <Supply game={game()} desk={desk()} onTake={() => { const id = props.id; run((g) => stockHeads(g, id)); }} />

          <h3>Where it digs</h3>
          <ul>
            <For each={places()} keyed={(place) => place.id}>{(place) => {
              const on = () => desk().drill.place === place().id, hold = () => (on() ? undefined : turnHold(game(), desk().deed, place().id));
              return (
                <li class="uc-drill-row" data-on={on()} style={{ '--ore': place().ink }}>
                  <span><b>{place().name}</b><small>{place().note}</small><Show when={hold()}>{(why) => <small class="uc-drill-why">{why()}</small>}</Show></span>
                  <Show when={!on()} fallback={<em>Here</em>}>
                    <button disabled={!!hold()} onClick={() => { const id = props.id, to = place().id; run((g) => turnTo(g, id, to)); }}>{place().key}</button>
                  </Show>
                </li>
              );
            }}</For>
          </ul>

          <h3>The hole and the rig</h3>
          <ul>
            <li class="uc-drill-row" data-on={desk().drill.cased}>
              <span><b>Casing</b><small>Steel pipe down the whole hole. The walls stay up, and gas comes up where we want it.</small>
                <Show when={!desk().drill.cased && caseHold(game(), desk().deed)}>{(why) => <small class="uc-drill-why">{why()}</small>}</Show></span>
              <Show when={!desk().drill.cased} fallback={<em>Set</em>}>
                <button disabled={!!caseHold(game(), desk().deed)} onClick={() => { const id = props.id; run((g) => caseHole(g, id)); }}>{cr(CASING)}</button>
              </Show>
            </li>
            <For each={rigIds.filter((rig) => !(rig === 'hammer' && desk().drill.rig === 'coil'))}>{(rig) => {
              const on = () => desk().drill.rig === rig, coming = () => desk().drill.comes?.rig === rig, hold = () => rigHold(game(), desk().deed, rig);
              return (
                <li class="uc-drill-row" data-on={on()}>
                  <span><b>{rigs[rig].name}</b><small>{rigs[rig].does}</small>
                    <Show when={!on()}><small class="uc-drill-why">{coming() ? 'It takes over in ' + spoken(desk().drill.comes!.ready - now()) + '.' : hold() ?? rigSense(game(), desk().deed, rig)}</small></Show></span>
                  <Show when={!on() && !coming()} fallback={<em>{on() ? 'Stands' : 'Coming'}</em>}>
                    <button disabled={!!hold()} onClick={() => { const id = props.id; run((g) => orderRig(g, id, rig)); }}>{cr(rigPrice(desk().deed, rig))}</button>
                  </Show>
                </li>
              );
            }}</For>
          </ul>

          <Show when={desk().drill.news.length}>
            <h3>From the hole</h3>
            <ol class="uc-drill-news">
              <For each={[...desk().drill.news].reverse().slice(0, 6)}>{(row) => <li><small>{now() - row.at < 3600 ? 'Just now' : spoken(now() - row.at) + ' ago'}</small>{row.text}</li>}</For>
            </ol>
          </Show>
        </div>
        <footer>
          <Show when={!up() && (desk().pods >= 1 || sideWords(desk().deed))}>
            <button class="uc-desk-go" onClick={() => { const id = props.id; run((g) => collect(g, id)); }}>
              <Icon name="pod" size={19} />Bring up {Math.floor(desk().pods)} pods{sideWords(desk().deed) ? ' and ' + sideWords(desk().deed) : ''}
            </button>
          </Show>
          <div class="uc-desk-more">
            <Show when={mine().length > 1}>
              <button onClick={() => { const { order } = desk().drill; run((g) => orderAll(g, order)); }}>Every drill: {orders[desk().drill.order].name.toLowerCase()}</button>
            </Show>
            <Show when={!visitHold(game(), props.id)}>
              <button onClick={() => { const { ui, id } = props; ui.setDrill(undefined); ui.setBoard(undefined); ui.visit(id); }}>See it outside</button>
            </Show>
          </div>
        </footer>
      </section>
    </dialog>
  );
}

/** More heads for the rack, from wherever they are nearest. */
function Supply(props: { game: Game; desk: NonNullable<ReturnType<typeof drillDesk>>; onTake: () => void }) {
  const from = createMemo(() => headsFrom(props.game, props.desk.deed));
  const way = () => { const f = from(); return 'hold' in f ? undefined : f; };
  return (
    <Show when={way()} fallback={<p class="uc-drill-note">{(from() as { hold: string }).hold}</p>}>{(f) =>
      <div class="uc-drill-supply"><small>Any kind, as they are needed. Each cuts sixty pods.</small><button onClick={() => props.onTake()}>{f().label}</button></div>
    }</Show>
  );
}
