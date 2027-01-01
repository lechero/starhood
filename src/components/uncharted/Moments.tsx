import { For, Show, createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { orderArm } from '~/engine/uncharted/windfall-look';
import { pipPortrait } from '~/lib/uncharted/faces';
import { landfall, led, type PaySlip } from '~/lib/uncharted/moments';
import { shots } from '~/lib/uncharted/shots';
import { towns } from '~/lib/uncharted/towns';
import { cr, type Game } from '~/lib/uncharted/types';
import { usePlay, type Ui } from './play';
import './moments.css';

/** Seconds from the last pod in its place to the end of the picture. */
const AFTER = 1.1;
/** How long the name of a new port stands over the picture. */
const TITLE = 4600;
/** Seconds the arm gets for what a delivery takes out of the hold. */
const UNLOAD = 8;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What her first voyages show: the arm at work, the way out and in, a port she has never seen, and what a delivery paid.
 * `page`: a page of the story is open. */
export function Moments(props: { deck: DeckFrame; ui: Ui; page: boolean }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const scene = createMemo((): keyof typeof shots | undefined => {
    if (props.ui.skip()?.scene) return 'cargo';
    // A page that follows on the pay is read over the same picture.
    if (props.ui.paid() || (props.page && props.ui.ashore())) return 'payday';
    const g = game(), status = props.deck.status();
    if (!led(g) || g.meeting || status.planning || status.passage || props.deck.preview() || props.ui.board() || props.ui.ashore()) return;
    // From the word of command, clamps and all.
    if (status.course && (status.phase === 'waiting' || (status.phase === 'accelerating' && status.motion.jets))) return 'depart';
    return status.phase === 'braking' && status.motion.jets ? 'dock' : undefined;
  });
  createEffect(
    () => ({ now: scene(), near: props.deck.onShip() }),
    ({ now, near }, last) => {
      const before = last?.now;
      if (now === before) return;
      if (now) props.deck.film(shots[now]);
      // The way out and the way in run on to their own end.
      else if (before && 'hold' in shots[before]) props.deck.film();
      // She is seen off and in from close by, whatever chart was open. The shot waits for the view to get there.
      if ((now === 'depart' || now === 'dock') && !near) queueMicrotask(() => props.deck.watchShip());
    },
  );
  // In a town nobody sees her, so the arm waits until somebody does. Filmed, it keeps step with the clock.
  createEffect(
    () => ({ skip: props.ui.skip(), paid: props.ui.paid(), waits: props.ui.ashore() && !props.page }),
    ({ skip, paid, waits }) => {
      if (skip?.scene) orderArm({ within: (skip.until - skip.from) / skip.speed - AFTER });
      else if (paid) orderArm({ within: UNLOAD });
      else orderArm({ waits });
      props.deck.wake();
    },
  );
  onCleanup(() => orderArm({}));

  const [port, setPort] = createSignal<ReturnType<typeof landfall>>();
  let gone: ReturnType<typeof setTimeout> | undefined;
  createEffect(
    () => game(),
    (now, before) => {
      const found = landfall(before, now);
      if (!found || before?.seed !== now.seed) return;
      clearTimeout(gone);
      setPort(found);
      gone = setTimeout(() => { setPort(undefined); }, TITLE);
    },
  );
  onCleanup(() => clearTimeout(gone));

  return (
    <>
      <Show when={port()} keyed>
        {found => (
          <p class="uc-landfall" role="status"><small>{found.world}</small><b>{found.name}</b></p>
        )}
      </Show>
      <Show when={props.ui.paid()} keyed>
        {slip => <Payday slip={slip} game={game()} close={() => {
          props.ui.setPaid(undefined);
          props.ui.holdPage(0);
        }} />}
      </Show>
    </>
  );
}

const COUNT = 1500;

/** What a delivery paid, with the arm at work behind it. */
function Payday(props: { slip: PaySlip; game: Game; close: () => void }) {
  const [share, setShare] = createSignal(0);
  useDeckWord('filmed');
  const open = (dialog: HTMLDialogElement) => {
    queueMicrotask(() => { if (dialog.isConnected && !dialog.open) dialog.showModal(); });
  };
  let frame = 0;
  createEffect(
    () => props.slip.total,
    () => {
      if (still()) return void setShare(1);
      const start = performance.now() + 500;
      const count = (at: number) => {
        const t = Math.min(1, Math.max(0, at - start) / COUNT);
        setShare(1 - (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(count);
      };
      frame = requestAnimationFrame(count);
      return () => cancelAnimationFrame(frame);
    },
  );
  return (
    <dialog class="uc-filmed uc-payday" ref={open} aria-label="Paid" onCancel={() => props.close()} onClose={() => props.close()}
      onKeyDown={event => event.stopPropagation()}>
      <article class="uc-slip">
        <header><small>Paid at {towns[props.slip.town].name}</small></header>
        <ul>
          <For each={props.slip.rows}>
            {row => (
              <li>
                <span>{row.title}<Show when={row.late > 0}><i>late</i></Show></span><b>{cr(row.base)}</b>
                <Show when={row.tip}><span class="uc-slip-tip">Tip</span><b class="uc-slip-tip">{cr(row.tip)}</b></Show>
              </li>
            )}
          </For>
        </ul>
        <p class="uc-slip-sum"><span>Into the purse</span><b aria-label={cr(props.slip.total)}>+{cr(Math.round(props.slip.total * share()))}</b></p>
        <footer>
          <img src={pipPortrait} alt="" width="56" height="56" />
          <p>{props.slip.line}</p>
          <button class="uc-go" autofocus onClick={() => props.close()}>Carry on <span aria-hidden="true">→</span></button>
        </footer>
      </article>
    </dialog>
  );
}
