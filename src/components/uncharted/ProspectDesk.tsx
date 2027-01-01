import { For, Repeat, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph } from '~/components/ui/icons';
import { doStep } from '~/lib/uncharted/belt-advice';
import { pipPortrait } from '~/lib/uncharted/faces';
import { goodsNames } from '~/lib/uncharted/goods';
import { remaining } from '~/lib/uncharted/port-clock';
import { deskOf, deskRocks, deskSteps, landing, pickSign, readSigns, type DeskKey } from '~/lib/uncharted/prospect-desk';
import { seenWords } from '~/lib/uncharted/prospecting';
import { oreInk } from '~/lib/uncharted/rock-look';
import { signs, strengths } from '~/lib/uncharted/rock-veins';
import { classes } from '~/lib/uncharted/rocks';
import { DRONES, dronesOut, recallDrones, sound, type HeardVein, type Spot } from '~/lib/uncharted/soundings';
import type { Did, Game } from '~/lib/uncharted/types';
import { Icon, type IconName } from './icons';
import { usePlay, type Ui } from './play';
import { RockFace } from './RockDrawing';
import './prospect-desk.css';

const stepIcons: IconName[] = ['echo', 'lander', 'bench', 'deed'];
/** Never more veins than this in one rock. */
const VEINS = 4;

/**
 * The prospecting desk: one rock in the round with the signs the scouts marked on it, the drones that
 * land on them, and the veins they hear. It lies over the whole deck and has a clock of its own.
 */
export function ProspectDesk(props: { deck: DeckFrame; ui: Ui; id: string; office: boolean; onFile: (rock: string) => void }) {
  const { game, act, workOn, now, last, listen } = usePlay(() => props.deck, () => props.ui);
  let dialog!: HTMLDialogElement;
  let stage!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  const marks = new Map<string, HTMLElement>();
  const [picks, setPicks] = createSignal<{ rock: string; spots: number[] }>();
  const [look, setLook] = createSignal<{ rock: string; n: number }>();
  const [failed, setFailed] = createSignal(false);
  const [said, setSaid] = createSignal<{ rock: string; text: string }>();
  const picked = createMemo(() => {
    const own = picks();
    return landing(game(), props.id, own?.rock === props.id ? own.spots : undefined);
  });
  const desk = createMemo((was?: ReturnType<typeof deskOf>) => deskOf(game(), props.id, picked(), props.office, now()) ?? was);
  const map = () => desk()!.map;
  const rock = () => map().rock;
  const drones = createMemo(() => {
    const out = dronesOut(game());
    return out?.rock === props.id ? out : undefined;
  });
  const share = () => {
    const out = drones();
    return out ? Math.max(0, Math.min(1, (now() - out.since) / (out.until - out.since))) : 0;
  };
  // Through the ground as soon as there is something to see there. What the captain asks for holds until the next step.
  const phase = () => props.id + ' ' + map().heard + (drones() ? (share() > 0.45 ? ' deep' : ' down') : '');
  const [asked, setAsked] = createSignal<{ phase: string; inside: boolean }>();
  const inside = createMemo(() => {
    const own = asked();
    return own?.phase === phase() ? own.inside : map().heard > 0 || share() > 0.45;
  });
  const others = createMemo(() => deskRocks(game()));
  const skip = () => props.ui.skip();
  const vein = (id: number) => map().veins.find((v) => v.id === id);
  const deep = createMemo(() => map().veins.filter((v) => v.sign === undefined));
  /** There is no vein to drill yet, or the captain wants to hear more. */
  const eager = () => desk()!.picking && (picked().length > 0 || !(map().veins.length || desk()!.find.cored));
  const dismiss = () => dialog.close();

  /** What the desk leads to lies under it: close it first, and let the browser’s trail catch up. */
  function leaveFor(next: () => void) {
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      window.removeEventListener('popstate', go);
      setTimeout(next, 0);
    };
    window.addEventListener('popstate', go);
    setTimeout(go, 400);
    props.ui.setProspect(undefined);
  }
  function run(move: (game: Game) => Did) {
    const rock = props.id, made = act(move, true);
    setSaid(made ? undefined : { rock, text: last() });
    return made;
  }
  function press(key: DeskKey) {
    const id = props.id, ui = props.ui;
    if (key.move === 'sound') return void (run((g) => sound(g, id, key.spots ?? [])) && setPicks(undefined));
    if (key.move === 'skip') return void (skip() ? ui.setSkip(undefined) : listen());
    if (key.move === 'next') {
      const next = others().find((find) => find.id !== id);
      return void ui.setProspect(next?.id);
    }
    if (key.move === 'file') {
      const file = props.onFile;
      return leaveFor(() => file(id));
    }
    if (key.move === 'watch') {
      ui.setProspect(undefined);
      ui.setBoard(undefined);
      return void ui.visit(id);
    }
    if (workOn(id, (g) => doStep(g, { at: 'aboard', move: 'core', pick: id, text: '', lead: '' }))) ui.setProspect(undefined);
    else setSaid({ rock: id, text: last() });
  }
  function touch(n: number) {
    const spots = picked(), rock = props.id, spot = map().spots[n];
    setLook({ rock, n });
    if (desk()!.picking && spot?.state === 'sign') setPicks({ rock, spots: pickSign(spots, n) });
  }
  // A phone shows a few of the rocks at a time.
  createEffect(() => props.id, () => {
    requestAnimationFrame(() => dialog?.querySelector('.uc-desk-rocks [aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  });
  onSettled(() => {
    dialog.showModal();
    const release = modalBack(dialog, dismiss);
    let dead = false, stop: (() => void) | undefined;
    import('~/engine/uncharted/prospect-view').then(({ prospectView }) => {
      if (dead) return;
      stop = prospectView(canvas, stage, marks, () => {
        const at = look(), out = drones();
        return { map: map(), inside: inside(), look: at?.rock === props.id ? at : undefined, drones: out && { spots: out.spots, share: share() } };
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
    <dialog ref={dialog} class="uc-desk" aria-label={'Prospecting ' + rock().name} onClose={() => props.ui.setProspect(undefined)} onKeyDown={(e) => e.stopPropagation()}>
      <header class="uc-desk-bar">
        <button onClick={dismiss} title="Close · Esc"><Glyph name="left" size={18} /><span>Back</span></button>
        <div>
          <strong>{rock().name}</strong>
          <small>{classes[rock().cls].name} · {seenWords(rock())} · {desk()!.find.region.name}</small>
        </div>
        <ol aria-label="How far we are">
          <For each={deskSteps}>{(name, i) =>
            <li data-state={i() < desk()!.step ? 'done' : i() === desk()!.step ? 'now' : 'later'} aria-current={i() === desk()!.step ? 'step' : undefined}>
              <Icon name={stepIcons[i()]} size={17} /><span>{name}</span>
            </li>
          }</For>
        </ol>
      </header>

      <div class="uc-desk-stage" ref={stage} tabindex="0" data-inside={inside()} role="group" aria-label={'The rock in the round. Drag or use the arrow keys to turn it.'}>
        <canvas ref={canvas} aria-hidden="true" />
        <Show when={failed()}><p class="uc-desk-blank">The picture did not load. Everything on the right still works.</p></Show>
        <Repeat count={map().spots.length}>{(n) =>
          <Show when={map().spots[n]}>{(spot) =>
            <button class="uc-sign" ref={(el) => { marks.set('s' + n, el); }} data-state={spot().state} data-strength={spot().strength} data-picked={picked().includes(n) && desk()!.picking}
              style={{ '--ore': spot().vein && oreInk(spot().vein!.ore) }} title={signs[spot().kind].name} aria-label={signs[spot().kind].name + ', ' + strengths[spot().strength].toLowerCase() + '. ' + spotWord(spot())}
              aria-pressed={desk()!.picking && spot().state === 'sign' ? (picked().includes(n) ? 'true' : 'false') : undefined} onClick={() => touch(n)}>
              <i><Icon name={spot().state === 'out' ? 'echo' : spot().kind} size={20} /></i>
            </button>
          }</Show>
        }</Repeat>
        <Repeat count={VEINS}>{(id) =>
          <Show when={vein(id)}>{(v) =>
            <div class="uc-vein-name" ref={(el) => { marks.set('v' + id, el); }} style={{ '--ore': oreInk(v().ore) }} aria-hidden="true">
              <span><b>{v().pods.join('–')} pods</b><small>{v().depth} m down</small></span>
            </div>
          }</Show>
        }</Repeat>
        <div class="uc-desk-view" role="group" aria-label="Look">
          <button aria-pressed={inside() ? 'false' : 'true'} onClick={() => setAsked({ phase: phase(), inside: false })}>Surface</button>
          <button aria-pressed={inside() ? 'true' : 'false'} onClick={() => setAsked({ phase: phase(), inside: true })}>Inside</button>
        </div>
        <Show when={others().length > 1}>
          <nav class="uc-desk-rocks" aria-label="Rocks on the plot">
            <For each={others()} keyed={(find) => find.id}>{(find) =>
              <button aria-current={find().id === props.id ? 'true' : undefined} onClick={() => props.ui.setProspect(find().id)}>
                <RockFace rock={find().rock} size={34} /><span>{find().rock.name}</span>
              </button>
            }</For>
          </nav>
        </Show>
      </div>

      <section class="uc-desk-panel" aria-label="What we know">
        <div class="uc-desk-scroll">
          <div class="uc-desk-pip">
            <img src={pipPortrait} alt="" width="46" height="46" />
            <p aria-live="polite">{said()?.rock === props.id ? said()!.text : desk()!.says}</p>
          </div>
          <Show when={map().pods}>{(pods) =>
            <div class="uc-desk-sum" style={{ '--ore': oreInk(map().veins[0].ore) }}>
              <div><small>{goodsNames[map().veins[0].ore]}</small><b>{pods().join(' to ')} <i>pods</i></b></div>
              <div><small>The ground</small><b>{map().body === 'solid' ? 'Solid' : 'Rubble'} <i>{map().body === 'solid' ? 'rooms can be cut' : 'no rooms'}</i></b></div>
              <div><small>Tried</small><b>{map().heard} <i>of {map().spots.length} signs</i></b></div>
            </div>
          }</Show>
          <h3>{eager() ? 'Where do they land?' : 'Signs'}<Show when={desk()!.picking}><em>{eager() ? picked().length + ' of ' + DRONES + ' drones' : map().spots.length - map().heard + ' not tried yet'}</em></Show></h3>
          <ul>
            <For each={deep()} keyed={(v) => v.id}>{(v) =>
              <li>
                <div class="uc-desk-sign" data-state="vein" style={{ '--ore': oreInk(v().ore) }}>
                  <i><Icon name="echo" size={21} /></i>
                  <span><b>Deep vein</b><small>{goodsNames[v().ore]}, {v().depth} m down, with no sign over it</small></span>
                  <Pods vein={v()} />
                </div>
              </li>
            }</For>
            <For each={readSigns(map())} keyed={(spot) => spot.n}>{(spot) =>
              <li>
                <button class="uc-desk-sign" data-state={spot().state} data-strength={spot().strength} data-looked={look()?.rock === props.id && look()?.n === spot().n} data-picked={desk()!.picking && picked().includes(spot().n)}
                  aria-pressed={desk()!.picking && spot().state === 'sign' ? (picked().includes(spot().n) ? 'true' : 'false') : undefined}
                  style={{ '--ore': spot().vein && oreInk(spot().vein!.ore) }} onClick={() => touch(spot().n)}>
                  <i><Icon name={spot().kind} size={21} /></i>
                  <span>
                    <b>{signs[spot().kind].name}<Strength of={spot()} /></b>
                    <small>{spotWord(spot())}</small>
                  </span>
                  <Show when={spot().state === 'sign' && desk()!.picking}><em><Icon name="lander" size={19} /></em></Show>
                  <Show when={spot().vein}>{(v) => <Pods vein={v()} />}</Show>
                </button>
              </li>
            }</For>
          </ul>
        </div>
        <footer>
          <Show when={drones()}>{(out) =>
            <div class="uc-desk-clock">
              <progress aria-label="The drones listen" max="1" value={share()} />
              <small>{share() < 0.03 ? 'They are on their way down' : 'Listening'} · {remaining(out().until - now())} left</small>
            </div>
          }</Show>
          <Show when={desk()!.main}>{(key) =>
            <>
              <Show when={key().hold}><p class="uc-desk-why">{key().hold}</p></Show>
              <button class="uc-desk-go" disabled={!!key().hold} onClick={() => press(key())}>
                <Show when={key().move === 'skip'} fallback={<><Icon name={keyIcons[key().move]} size={19} />{key().label}</>}>
                  <Glyph name="faster" size={17} />{skip() ? 'Pause' : key().label}
                </Show>
              </button>
            </>
          }</Show>
          <div class="uc-desk-more">
            <Show when={drones()}><button onClick={() => { props.ui.setSkip(undefined); run(recallDrones); }}>Call them in</button></Show>
            <Show when={desk()!.other}>{(key) =>
              <button disabled={!!key().hold} title={key().hold} onClick={() => press(key())}>{key().label}</button>
            }</Show>
            <button onClick={() => press({ move: 'watch', label: '' })}>See it outside</button>
          </div>
        </footer>
      </section>
    </dialog>
  );
}

const keyIcons: Record<DeskKey['move'], IconName> = { sound: 'lander', core: 'bench', file: 'deed', next: 'claim', skip: 'clock', watch: 'wren' };
const spotWord = (spot: Spot) =>
  spot.state === 'vein' ? goodsNames[spot.vein!.ore] + ', ' + spot.vein!.depth + ' m down'
    : spot.state === 'nothing' ? signs[spot.kind].nothing
      : spot.state === 'out' ? 'A drone listens here' : signs[spot.kind].maybe;

/** How strong a sign is, as one to three bars. */
function Strength(props: { of: Spot }) {
  return (
    <span class="uc-strength" role="img" aria-label={strengths[props.of.strength]} title={strengths[props.of.strength]}>
      <For each={[1, 2, 3]}>{(n) => <i data-on={n <= props.of.strength} />}</For>
    </span>
  );
}
const Pods = (props: { vein: HeardVein }) => <strong>{props.vein.pods.join('–')}<small>pods</small></strong>;
