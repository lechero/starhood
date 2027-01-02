import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { MoonPicture } from '~/engine/uncharted/moon-view';
import type { RockStage } from '~/engine/uncharted/rock-view';
import { siteOf } from '~/lib/uncharted/claims';
import { callersOff } from '~/lib/uncharted/company-callers';
import { moonAlt, moonLook, moonShot, moonWords, skyAt, type MoonShot } from '~/lib/uncharted/moon-site-look';
import { isMoonSite } from '~/lib/uncharted/moon-sites';
import { hasSlip, visitHold } from '~/lib/uncharted/rock-site';
import { rooms } from '~/lib/uncharted/rooms';
import type { RoomId } from '~/lib/uncharted/types';
import { openAt } from './company-open';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './rock-visit.css';

/** A claim on a moon in the main view, from its own ground. It is the page of a rock (`RockVisit.tsx`) with another picture in it, and other things to look at. */
export function MoonVisit(props: { deck: DeckFrame; ui: Ui }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const site = () => { const id = props.ui.site(); return id && isMoonSite(id) ? id : undefined; };
  const gone = () => !!site() && (!!visitHold(game(), site()!) || props.ui.ashore() || props.ui.watching() || props.deck.preview() || !!game().meeting || !!props.deck.sheet() || props.deck.status().planning);
  createEffect(() => gone(), (left) => { if (left) props.ui.visit(undefined); });
  return <Show when={!gone() && site()} keyed>{(id) => <Ground id={id} deck={props.deck} ui={props.ui} />}</Show>;
}

function Ground(props: { id: string; deck: DeckFrame; ui: Ui }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  let pane!: HTMLDivElement;
  let panel!: HTMLElement;
  const [stage, setStage] = createSignal<RockStage>();
  const [failed, setFailed] = createSignal(false);
  /** What the captain asked to see, and the work it was asked beside: new work has the camera again. */
  const [asked, setAsked] = createSignal<{ shot: MoonShot; beside: string }>();
  const look = createMemo(() => moonLook(game(), props.id, now())!);
  const work = () => look().cutting?.id ?? (look().craft ? 'craft' : look().rig > 0 && look().rig < 1 ? 'rig' : '');
  const day = createMemo(() => (props.ui.day()?.site === props.id ? props.ui.day() : undefined));
  const [taken, setTaken] = createSignal(false);
  const shot = createMemo((): MoonShot => {
    const a = asked(), filmed = day();
    if (filmed && !taken()) return filmed.kind === 'hull' ? 'slip' : 'base';
    return a && a.beside === work() ? a.shot : moonShot(look());
  });
  const shots = createMemo((): { key: MoonShot; name: string }[] => [
    { key: 'plain', name: 'Ground' },
    { key: 'sky', name: 'Sky' },
    ...(look().base ? [{ key: 'base' as const, name: look().base!.town ? 'Town' : 'Base' }] : []),
    ...(look().driver ? [{ key: 'driver' as const, name: 'Mass driver' }] : []),
    ...(hasSlip(look()) ? [{ key: 'slip' as const, name: 'Slip' }] : []),
    ...(look().base?.order ? [{ key: 'cradle' as const, name: 'Order' }] : []),
    ...(look().rig > 0 || look().craft ? [{ key: 'works' as const, name: look().rig > 0 ? 'Rig' : look().craft!.name }] : []),
    ...[...look().open, ...(look().cutting ? [look().cutting!.id] : [])].map((room: RoomId) => ({ key: room, name: rooms[room].name.replace(' room', '') })),
  ]);
  const mine = createMemo(() => game().deeds.map((deed) => deed.site).filter((site) => !visitHold(game(), site)));
  const after = createMemo(() => {
    const at = mine().indexOf(props.id);
    return mine().length > 1 || (mine().length && at < 0) ? mine()[(at + 1) % mine().length] : undefined;
  });
  const leave = () => props.ui.visit(undefined);
  const see = (key: MoonShot) => { setAsked({ shot: key, beside: work() }); };
  // A room that opens is looked at until there is other work, or the captain looks elsewhere: its lights come on.
  let lit: number | undefined;
  createEffect(() => look().open, (open) => {
    if (lit !== undefined && open.length > lit) setAsked({ shot: open[open.length - 1], beside: '' });
    lit = open.length;
  });
  createEffect(() => [shot(), look()] as const, () => { props.deck.wake(); });
  createEffect(() => [shot(), shots().length] as const, () => {
    requestAnimationFrame(() => panel?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  });

  // What covers the picture, measured now and then: the ground is shown in what is left.
  let clear = { top: 0, bottom: 0 }, measured = -1;
  function room(time: number) {
    if (time - measured < 250) return clear;
    measured = time;
    const all = pane.getBoundingClientRect(), top = Math.max(0, panel.getBoundingClientRect().bottom - all.top);
    if (all.width > 760) return (clear = { top: all.height < 520 ? top : 0, bottom: 0 });
    const card = document.querySelector('.uc-bubble')?.getBoundingClientRect();
    return (clear = { top, bottom: card?.height ? Math.max(0, all.bottom - card.top) : 90 });
  }
  onSettled(() => {
    let dead = false, view: RockStage | undefined, shown: MoonPicture['day'], of: ReturnType<typeof day>, took = false;
    const filmed = () => {
      const now = day();
      if (now !== of) {
        of = now;
        shown = now && { kind: now.kind, name: now.name, hull: now.hull, over: () => {
          if (day() !== now) return;
          props.ui.setDay(undefined);
          if (now.brought && !taken()) leave();
          setTaken(false);
        } };
      }
      return shown;
    };
    const take = () => {
      took = !!day() && !taken();
      if (!took) return;
      see(shot());
      setTaken(true);
    };
    import('~/engine/uncharted/moon-view').then(({ moonView }) => {
      if (dead) return;
      view = moonView(pane, () => {
        const clock = props.deck.session().ship.clock.elapsed, skip = props.ui.skip(), seen = moonLook(game(), props.id, clock);
        return seen && {
          look: seen, shot: shot(), ...skyAt(seen.site, game(), clock, skip), day: filmed(), steers: !taken(), clear: room(performance.now()), ships: callersOff(game(), props.id), now: clock,
          skip: skip && { share: (clock - skip.from) / Math.max(1, skip.until - skip.from), hours: (skip.until - skip.from) / 3600 },
        };
      }, () => props.deck.wake());
      const frame: InteriorFrame = (renderer, dt, reduced) => view!.render(renderer, dt, reduced);
      props.deck.visit(frame);
      setStage(view);
    }).catch(() => { if (!dead) setFailed(true); });
    const tap = (event: MouseEvent) => {
      if (took) return void (took = false);
      const on = view?.at(event.clientX, event.clientY);
      if (on) openAt(props.ui, on === 'base' ? 'bases' : 'lines', on === 'base' ? props.id : on.ship);
    };
    const point = (event: PointerEvent) => { pane.style.cursor = !event.buttons && view?.at(event.clientX, event.clientY) ? 'pointer' : ''; };
    pane.addEventListener('click', tap);
    pane.addEventListener('pointermove', point);
    pane.addEventListener('pointerdown', take);
    pane.addEventListener('wheel', take, { passive: true });
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('.uc-veil, dialog[open]') || (event.target as Element | null)?.closest?.('input,select,textarea')) return;
      if (event.key === 'Escape') leave();
      else if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey && after() && !props.ui.board()) props.ui.visit(after());
      else if (/^[1-9]$/.test(event.key) && shots()[Number(event.key) - 1] && !props.ui.board()) see(shots()[Number(event.key) - 1].key);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', keys, true);
    pane.focus({ preventScroll: true });
    return () => {
      dead = true;
      const held = document.activeElement;
      if (!held || held === document.body || pane.contains(held) || panel.contains(held)) document.querySelector<HTMLElement>('.sd-space')?.focus({ preventScroll: true });
      window.removeEventListener('keydown', keys, true);
      props.deck.visit();
      view?.dispose();
      if (day()) props.ui.setDay(undefined);
    };
  });
  return (
    <>
      <div class="uc-visit" ref={pane} tabindex="0" role="img" aria-label={moonAlt(game(), look(), now())} data-ready={!!stage()} />
      <section class="uc-visit-panel" ref={panel} aria-label={look().rock.name}>
        <header>
          <button class="uc-visit-back" onClick={leave} title="Back to the ship · Esc"><Icon name="wren" size={20} /><span>Ship</span></button>
          <div>
            <strong>{look().base?.name ?? look().rock.name}</strong>
            <small aria-live="polite">{failed() ? 'The picture did not load. The work goes on.' : moonWords(game(), look(), now())}</small>
          </div>
          <button class="uc-visit-board" aria-expanded={props.ui.board() === 'belt' ? 'true' : 'false'} onClick={() => {
            if (props.ui.board() === 'belt') return void props.ui.setBoard(undefined);
            props.ui.setAim(props.id);
            props.ui.setBoard('belt');
          }}>Belt</button>
        </header>
        <div class="uc-visit-row">
          <Show when={after()}>{(site) =>
            <button class="uc-visit-next" title={'To ' + siteOf(site())!.name + ' · N'} aria-label={'Next claim: ' + siteOf(site())!.name} onClick={() => props.ui.visit(site())}>
              {mine().indexOf(props.id) + 1 || '–'} / {mine().length}<span aria-hidden="true">›</span>
            </button>
          }</Show>
          <nav aria-label="Look at">
            <For each={shots()} keyed={(s) => s.key}>{(s) =>
              <button aria-pressed={shot() === s().key ? 'true' : 'false'} onClick={() => see(s().key)}>{s().name}</button>
            }</For>
          </nav>
        </div>
      </section>
    </>
  );
}
