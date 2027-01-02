import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { RockPicture, RockStage } from '~/engine/uncharted/rock-view';
import { callersOff } from '~/lib/uncharted/company-callers';
import { hasSlip, siteAlt, siteLook, siteShot, siteWords, visitHold, type SiteShot } from '~/lib/uncharted/rock-site';
import { siteOf } from '~/lib/uncharted/claims';
import { isMoonSite } from '~/lib/uncharted/moon-sites';
import { deskRocks } from '~/lib/uncharted/prospect-desk';
import { hasDrill } from '~/lib/uncharted/drill';
import { rooms } from '~/lib/uncharted/rooms';
import type { RoomId } from '~/lib/uncharted/types';
import { openAt } from './company-open';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './rock-visit.css';

/**
 * A rock near the port in the main view: what stands on it, and the work as it is done. The ship's own
 * instruments wait, and Pip, the port clock and the boards stay where they are.
 */
export function RockVisit(props: { deck: DeckFrame; ui: Ui }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  /** The rock, for as long as it can be seen from here. */
  const id = createMemo(() => {
    const site = props.ui.site();
    return site && !isMoonSite(site) && !visitHold(game(), site) ? site : undefined;
  });
  // The ground of a moon has a page of its own (`MoonVisit.tsx`).
  const gone = () => !!props.ui.site() && !isMoonSite(props.ui.site()!) && (!id() || props.ui.ashore() || props.ui.watching() || props.deck.preview() ||
    !!game().meeting || !!props.deck.sheet() || props.deck.status().planning);
  createEffect(() => gone(), (left) => { if (left) props.ui.visit(undefined); });
  return <Show when={!gone() && id()} keyed>{(site) => <Stage id={site} deck={props.deck} ui={props.ui} />}</Show>;
}

function Stage(props: { id: string; deck: DeckFrame; ui: Ui }) {
  const { game, now } = usePlay(() => props.deck, () => props.ui);
  let pane!: HTMLDivElement;
  let panel!: HTMLElement;
  const [stage, setStage] = createSignal<RockStage>();
  const [failed, setFailed] = createSignal(false);
  /** What the captain asked to see, and the work it was asked beside: new work has the camera again. */
  const [asked, setAsked] = createSignal<{ shot: SiteShot; beside: string }>();
  const look = createMemo(() => siteLook(game(), props.id, now())!);
  const work = () => look().cutting?.id ?? (look().craft ? 'craft' : look().rig > 0 && look().rig < 1 ? 'rig' : look().drones ? 'drones' : '');
  /** What is filmed here. Whoever touches the picture has the camera, and the film goes on without it. */
  const day = createMemo(() => (props.ui.day()?.site === props.id ? props.ui.day() : undefined));
  const [taken, setTaken] = createSignal(false);
  const shot = createMemo((): SiteShot => {
    const a = asked(), filmed = day();
    if (filmed && !taken()) return filmed.kind === 'hull' ? 'slip' : 'base';
    return a && a.beside === work() ? a.shot : siteShot(look());
  });
  const shots = createMemo((): { key: SiteShot; name: string }[] => [
    { key: 'rock', name: 'Rock' },
    ...(look().base ? [{ key: 'base' as const, name: look().base!.town ? 'Town' : 'Base' }] : []),
    ...(hasSlip(look()) ? [{ key: 'slip' as const, name: 'Slip' }] : []),
    ...(look().base?.order ? [{ key: 'cradle' as const, name: 'Order' }] : []),
    { key: 'scouts', name: 'Scouts' },
    ...(look().drones ? [{ key: 'drones' as const, name: 'Drones' }] : []),
    ...(look().rig > 0 || look().craft ? [{ key: 'works' as const, name: look().rig > 0 ? 'Rig' : look().craft!.name }] : []),
    ...[...look().open, ...(look().cutting ? [look().cutting!.id] : [])].map((room: RoomId) => ({ key: room, name: rooms[room].name.replace(' room', '') })),
  ]);
  // Her other rocks round this world, in the order she came by them.
  const mine = createMemo(() => game().deeds.map((deed) => deed.site).filter((site) => !visitHold(game(), site)));
  const after = createMemo(() => {
    const at = mine().indexOf(props.id);
    return mine().length > 1 || (mine().length && at < 0) ? mine()[(at + 1) % mine().length] : undefined;
  });
  const leave = () => props.ui.visit(undefined);
  /** A rock nobody has filed has more to tell. */
  const open = createMemo(() => deskRocks(game()).some((find) => find.id === props.id));
  /** And one with a drill on it has a crew to talk to. */
  const drills = createMemo(() => hasDrill(game(), game().deeds.find((deed) => deed.site === props.id)));
  const see = (key: SiteShot) => { setAsked({ shot: key, beside: work() }); };
  // A room that opens is looked at until there is other work, or the captain looks elsewhere: its lights come on.
  let lit: number | undefined;
  createEffect(() => look().open, (open) => {
    if (lit !== undefined && open.length > lit) setAsked({ shot: open[open.length - 1], beside: '' });
    lit = open.length;
  });
  createEffect(() => [shot(), look()] as const, () => { props.deck.wake(); });
  // On a phone the row of rooms is wider than the screen.
  createEffect(() => [shot(), shots().length] as const, () => {
    requestAnimationFrame(() => panel?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }));
  });

  // What covers the picture, measured now and then: the work is shown in what is left.
  let clear = { top: 0, bottom: 0 }, measured = -1;
  function room(time: number) {
    if (time - measured < 250) return clear;
    measured = time;
    const all = pane.getBoundingClientRect();
    const top = Math.max(0, panel.getBoundingClientRect().bottom - all.top);
    // Beside Pip’s card there is room enough, and on a big screen above it too.
    if (all.width > 760) return (clear = { top: all.height < 520 ? top : 0, bottom: 0 });
    const card = document.querySelector('.uc-bubble')?.getBoundingClientRect();
    return (clear = { top, bottom: card?.height ? Math.max(0, all.bottom - card.top) : 90 });
  }
  onSettled(() => {
    let dead = false, view: RockStage | undefined, shown: RockPicture['day'], of: ReturnType<typeof day>;
    const filmed = () => {
      const now = day();
      if (now !== of) {
        of = now;
        shown = now && { kind: now.kind, name: now.name, hull: now.hull, over: () => {
          if (day() !== now) return;
          props.ui.setDay(undefined);
          // Back to where the captain was, unless they have begun to look round.
          if (now.brought && !taken()) leave();
          setTaken(false);
        } };
      }
      return shown;
    };
    let took = false;
    const take = () => {
      took = !!day() && !taken();
      if (!took) return;
      see(shot());
      setTaken(true);
    };
    import('~/engine/uncharted/rock-view').then(({ rockView }) => {
      if (dead) return;
      view = rockView(pane, () => {
        const clock = props.deck.session().ship.clock.elapsed;
        const skip = props.ui.skip();
        const seen = siteLook(game(), props.id, clock);
        return seen && {
          look: seen, shot: shot(), day: filmed(), steers: !taken(), clear: room(performance.now()), ships: callersOff(game(), props.id), now: clock,
          skip: skip && { share: (clock - skip.from) / Math.max(1, skip.until - skip.from), hours: (skip.until - skip.from) / 3600 },
        };
      }, () => props.deck.wake());
      const frame: InteriorFrame = (renderer, dt, reduced) => view!.render(renderer, dt, reduced);
      props.deck.visit(frame);
      setStage(view);
    }).catch(() => { if (!dead) setFailed(true); });
    // A tap on a ship of ours opens her card, and one on the works the page of the base.
    const tap = (event: MouseEvent) => {
      // The tap that ends the film does nothing else.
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
      // One thing at a time: a board in front has closed on this key already.
      if (event.defaultPrevented) return;
      if (document.querySelector('.uc-veil, dialog[open]') || (event.target as Element | null)?.closest?.('input,select,textarea')) return;
      if (event.key === 'Escape') {
        leave();
      } else if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey && after() && !props.ui.board()) {
        props.ui.visit(after());
      } else if (/^[1-8]$/.test(event.key) && shots()[Number(event.key) - 1] && !props.ui.board()) see(shots()[Number(event.key) - 1].key);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', keys, true);
    // The key that brought us here is gone with its board: the arrows turn the rock at once.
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
      <div class="uc-visit" ref={pane} tabindex="0" role="img" aria-label={siteAlt(look())} data-ready={!!stage()} />
      <section class="uc-visit-panel" ref={panel} aria-label={look().rock.name}>
        <header>
          <button class="uc-visit-back" onClick={leave} title="Back to the ship · Esc"><Icon name="wren" size={20} /><span>Ship</span></button>
          <div>
            <strong>{look().base?.name ?? look().rock.name}</strong>
            <small aria-live="polite">{failed() ? 'The picture did not load. The work goes on.' : siteWords(game(), look(), now())}</small>
          </div>
          <button class="uc-visit-board" aria-expanded={props.ui.board() === 'belt' ? 'true' : 'false'} onClick={() => {
            if (props.ui.board() === 'belt') return void props.ui.setBoard(undefined);
            props.ui.setAim(props.id);
            props.ui.setBoard('belt');
          }}>Belt</button>
        </header>
        <Show when={shots().length > 1 || after() || open() || drills()}>
          <div class="uc-visit-row">
            <Show when={open()}>
              <button class="uc-visit-desk" onClick={() => props.ui.setProspect(props.id)}><Icon name="lander" size={18} />Prospect</button>
            </Show>
            <Show when={drills()}>
              <button class="uc-visit-desk" onClick={() => props.ui.setDrill(props.id)}><Icon name="drill" size={18} />Drill</button>
            </Show>
            <Show when={after()}>{(site) =>
              <button class="uc-visit-next" title={'To ' + siteOf(site())!.name + ' · N'} aria-label={'Next rock: ' + siteOf(site())!.name} onClick={() => props.ui.visit(site())}>
                {mine().indexOf(props.id) + 1 || '–'} / {mine().length}<span aria-hidden="true">›</span>
              </button>
            }</Show>
            <nav aria-label="Look at">
              <For each={shots()} keyed={(s) => s.key}>{(s) =>
                <button aria-pressed={shot() === s().key ? 'true' : 'false'} onClick={() => see(s().key)}>{s().name}</button>
              }</For>
            </nav>
          </div>
        </Show>
      </section>
    </>
  );
}
