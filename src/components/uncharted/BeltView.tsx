import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { BeltLevel, BeltStage } from '~/engine/uncharted/belt-view';
import { AU_KM } from '~/lib/astro/constants';
import { beltReach, beltReaches } from '~/lib/flight/belt-reaches';
import { spotName, stopAt } from '~/lib/uncharted/anchorages';
import { clusterMarks, isBeltPlace, surveyed } from '~/lib/uncharted/belt-chart';
import { beltPlan } from '~/lib/uncharted/belt-plan';
import { clustersAt, covered, looking } from '~/lib/uncharted/belt-scout';
import { placeAu } from '~/lib/uncharted/legs';
import { dateOf, townOn, USUAL_JD } from '~/lib/uncharted/towns';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { Cover, PlanCard, ReachCard, TwoWays } from './Scouting';
import './belt-view.css';

type V3 = [number, number, number];
/** The places one steps through, from Ceres all the way round. */
const round = ['ceres', ...[...beltReaches].sort((a, b) => ((a.turn + 360) % 360) - ((b.turn + 360) % 360)).map((r) => r.id)];
const levels: { key: BeltLevel; name: string; title: string }[] = [
  { key: 'reach', name: 'Reach', title: 'The rocks beside the buoys' },
  { key: 'arm', name: 'Arm', title: 'One way round from Ceres' },
  { key: 'belt', name: 'Belt', title: 'The whole belt' },
];

/** The long belt in the main view: where the known stretches are, what was found, and where she can go and still get away. */
export function BeltView(props: { deck: DeckFrame; ui: Ui }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const gone = () => !!props.ui.belt() && (props.ui.ashore() || props.ui.watching() || props.deck.preview() || !!props.ui.site() || !!game().meeting || !!props.deck.sheet() || props.deck.status().planning);
  createEffect(() => gone(), (left) => { if (left) props.ui.showBelt(undefined); });
  return <Show when={!gone() && !!props.ui.belt()}><Stage deck={props.deck} ui={props.ui} /></Show>;
}

function Stage(props: { deck: DeckFrame; ui: Ui }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  let pane!: HTMLDivElement, panel!: HTMLElement, rail!: HTMLElement;
  const marks = new Map<string, HTMLElement>();
  const [stage, setStage] = createSignal<BeltStage>();
  const [failed, setFailed] = createSignal(false);
  const pick = () => props.ui.belt() ?? 'ceres';
  const reach = createMemo(() => beltReach(pick()));
  const lies = () => (game().inPort ? game().world : undefined);
  const [want, setWant] = createSignal<{ level: BeltLevel; asked: number }>({ level: 'belt', asked: 0 });
  /** What the wheel made of it, for the key that is lit. */
  const [level, setLevel] = createSignal<BeltLevel>('belt');
  const [folded, setFolded] = createSignal(false);
  const show = (next: BeltLevel) => { setWant((now) => ({ level: next, asked: now.asked + 1 })); };
  const choose = (id: string) => {
    if (id === pick() && beltReach(id)) return show(level() === 'reach' ? 'arm' : 'reach');
    setFolded(false);
    props.ui.showBelt(id, want().level === 'reach' && !!beltReach(id));
    // A world has no buoys to come down to.
    if (!beltReach(id) && want().level === 'reach') show('arm');
  };
  const stepBy = (n: number) => {
    const at = round.indexOf(pick());
    choose(round[((at < 0 ? 0 : at) + n + round.length) % round.length]);
  };
  const leave = () => props.ui.showBelt(undefined);
  const plan = createMemo(() => (pick() !== lies() && game().inPort ? beltPlan(game(), pick(), fuel()) : undefined));
  const jd = () => dateOf(game(), props.deck.status().state.elapsed) ?? USUAL_JD;
  const cover = createMemo(() => surveyed(game()));
  const clusters = createMemo(() => (reach() ? clusterMarks(game(), reach()!.id, Math.floor(jd())) : []));
  const route = createMemo(() => {
    const p = plan();
    return p && { to: placeAu(p.to, p.there), on: p.on && placeAu(p.on.to, p.there + p.on.days), safe: !p.hold };
  });
  /** The course she is on, thinned out. */
  const path = createMemo((): V3[] | undefined => {
    const { course } = props.deck.status();
    if (!course || course.passage || course.arrival <= props.deck.status().state.elapsed) return;
    const thin = Math.max(1, Math.floor(course.samples.length / 90));
    return course.samples.filter((_, i) => i % thin === 0 || i === course.samples.length - 1).map((s) => s.position.map((km) => km / AU_KM) as V3);
  });
  // She has come in: down to the buoys.
  createEffect(() => props.ui.beltClose() && !!reach(), (close) => { if (close) show('reach'); });
  createEffect(() => [pick(), want(), cover(), clusters(), route(), path()] as const, () => { props.deck.wake(); });

  // What covers the picture, measured now and then. The belt is drawn in what is left.
  let clear = { top: 0, right: 0, bottom: 0, left: 0 }, measured = -1;
  function room(time: number) {
    if (time - measured < 250) return clear;
    measured = time;
    const all = pane.getBoundingClientRect(), box = panel.getBoundingClientRect(), side = rail.getBoundingClientRect();
    const card = document.querySelector('.uc-bubble')?.getBoundingClientRect(), pip = document.querySelector('.uc-pip-toggle')?.getBoundingClientRect();
    const narrow = all.width <= 760;
    const low = card?.height ? Math.max(0, all.bottom - card.top) : 0, strip = document.querySelector('.am-leg')?.getBoundingClientRect();
    // Pip stands under the panel, and taller while he speaks.
    panel.style.setProperty('--under', Math.max(84, (pip?.height ? all.bottom - pip.top : 0) + 10, low + 10) + 'px');
    return (clear = narrow
      ? { top: Math.max(0, side.height && side.width > side.height ? side.bottom - all.top : 0), right: 0, bottom: Math.max(0, all.bottom - box.top), left: 0 }
      : { top: 0, right: 0, bottom: all.height < 560 ? 0 : Math.max(Math.min(low, 110), strip?.height ? all.bottom - strip.top : 0), left: Math.max(0, box.right - all.left) });
  }
  onSettled(() => {
    const desk = pane.closest('.sd'), measuring = setInterval(() => room(performance.now()), 400);
    desk?.setAttribute('data-belt', '');
    let dead = false, view: BeltStage | undefined, lit: BeltLevel | undefined;
    import('~/engine/uncharted/belt-view').then(({ beltView }) => {
      if (dead) return;
      view = beltView(pane, () => {
        const clock = props.deck.session().ship.clock.elapsed, g = game(), look = looking(g);
        const day = dateOf(g, clock) ?? USUAL_JD, here = g.inPort ? g.world : undefined;
        const at = here ? placeAu(here, day) : (props.deck.status().voyage.position.map((km) => km / AU_KM) as V3);
        const now = want();
        return {
          jd: day, cover: cover(), pick: pick(), level: now.level, asked: now.asked, ship: at, path: path(), route: route(), clusters: clusters(),
          look: look && look.reach === pick() ? { kind: look.kind, share: Math.min(1, (clock - look.since) / (look.until - look.since)) } : undefined,
          clear: room(performance.now()),
        };
      }, marks, () => props.deck.wake());
      const frame: InteriorFrame = (renderer, dt, reduced) => {
        const more = view!.render(renderer, dt, reduced);
        if (view!.level() !== lit) {
          lit = view!.level();
          const now = lit;
          queueMicrotask(() => { if (!dead) setLevel(now); });
        }
        return more;
      };
      props.deck.visit(frame);
      setStage(view);
    }).catch(() => { if (!dead) setFailed(true); });
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('.uc-veil, dialog[open]') || (event.target as Element | null)?.closest?.('input,select,textarea')) return;
      if (event.key === 'Escape') {
        if (props.ui.board()) return;
        leave();
      } else if (props.ui.board()) return;
      else if (event.key === ',' || event.key === '[') stepBy(-1);
      else if (event.key === '.' || event.key === ']') stepBy(1);
      else if (/^[1-3]$/.test(event.key)) show(levels[Number(event.key) - 1].key);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', keys, true);
    pane.focus({ preventScroll: true });
    return () => {
      dead = true;
      clearInterval(measuring);
      desk?.removeAttribute('data-belt');
      const held = document.activeElement;
      if (!held || held === document.body || pane.contains(held) || panel.contains(held)) document.querySelector<HTMLElement>('.sd-space')?.focus({ preventScroll: true });
      window.removeEventListener('keydown', keys, true);
      props.deck.visit();
      view?.dispose();
    };
  });
  const worlds = ['ceres', 'vesta', 'pallas', 'psyche', 'earth', 'mars', 'jupiter'] as const;
  const title = () => reach()?.name ?? spotName(pick());
  return (
    <>
      <div class="uc-bv" ref={pane} tabindex="0" role="group" aria-label="The belt. Drag to turn it, and pick a place to read about it." data-ready={!!stage()}
        onClick={(event) => {
          if (event.target !== pane && !(event.target as Element).matches('.uc-bv-marks')) return;
          const id = stage()?.under(event.clientX, event.clientY);
          if (id && id !== pick()) choose(id);
        }}>
        <div class="uc-bv-marks">
          <For each={worlds}>{(id) =>
            <Show when={isBeltPlace(id)} fallback={<span class="uc-bv-mark" data-kind="far" data-rank="9" data-long={id.length} ref={(el) => { marks.set(id, el); }}><b>{spotName(id)}</b></span>}>
              <button class="uc-bv-mark" data-kind="world" data-rank={id === 'ceres' ? 2 : 6} data-long={id.length} data-picked={pick() === id} ref={(el) => { marks.set(id, el); }} onClick={() => choose(id)}><b>{spotName(id)}</b></button>
            </Show>
          }</For>
          <For each={beltReaches}>{(place) => {
            const state = createMemo(() => ({ share: covered(game(), place.id), found: clustersAt(game(), place.id).filter((c) => c.own).length, fuel: !!stopAt(game(), place.id) }));
            return (
              <button class="uc-bv-mark" data-kind={state().fuel ? 'camp' : 'dark'} data-rank={state().fuel ? 3 : 4} data-long={place.name.length + (state().found ? 3 : 0)} style={{ '--ink': place.color }}
                data-picked={pick() === place.id} title={place.name + ' · ' + place.designation} ref={(el) => { marks.set(place.id, el); }} onClick={() => choose(place.id)}>
                <b>{place.name}<Show when={state().found}><i>{state().found}</i></Show></b>
              </button>
            );
          }}</For>
          <For each={clusters()} keyed={(c) => c.id}>{(c) =>
            <span class="uc-bv-mark" data-kind={c().state} data-long={c().state === 'chart' ? c().name.length : 12} ref={(el) => {
              const { id } = c();
              marks.set(id, el);
            }}><b>{c().state === 'chart' ? c().name : 'Contact ' + Math.round(c().sure * 100) + '%'}</b></span>
          }</For>
          <span class="uc-bv-mark" data-kind="ship" data-long={game().name.length} data-off={lies() !== undefined && level() !== 'reach'} ref={(el) => { marks.set('ship', el); }}><b>{game().name}</b></span>
        </div>
      </div>
      <nav class="uc-bv-rail" ref={rail} aria-label="Zoom">
        <button onClick={leave} title="Back to the ship · Esc"><Icon name="hull" size={19} /><span>Ship</span></button>
        <For each={levels}>{(l, i) =>
          <button aria-pressed={level() === l.key ? 'true' : 'false'} title={l.title + ' · ' + (i() + 1)} disabled={l.key === 'reach' && !reach()} onClick={() => show(l.key)}><span>{l.name}</span></button>
        }</For>
        <button onClick={() => { leave(); props.deck.fitBand(30 * AU_KM); }} title="The whole solar system"><Glyph name="stars" size={17} /><span>Sol</span></button>
      </nav>
      <section class="uc-bv-panel" ref={panel} aria-label={title()} data-folded={folded()} data-under={!!props.ui.board()}>
        <header>
          <button onClick={() => stepBy(-1)} title="The next place astern · ," aria-label="The next place astern"><Glyph name="left" size={18} /></button>
          <div>
            <strong>{title()}</strong>
            <small>{failed() ? 'The picture did not load. The chart still works.' : reach() ? reach()!.designation : townOn(pick())?.name ?? 'In the belt'}<Show when={lies() === pick()}> · here now</Show></small>
          </div>
          <button onClick={() => stepBy(1)} title="The next place ahead · ." aria-label="The next place ahead"><Glyph name="right" size={18} /></button>
          <button class="uc-bv-fold" aria-expanded={folded() ? 'false' : 'true'} aria-label={folded() ? 'Show what is known' : 'Fold away'} onClick={() => setFolded((on) => !on)}><Glyph name={folded() ? 'up' : 'down'} size={18} /></button>
        </header>
        <div class="uc-bv-body">
          <Show when={reach()} fallback={<>
            <Show when={pick() === 'ceres'} fallback={<p class="sc-note">{townOn(pick())?.name ?? 'Nobody lives here'}. Fuel, stores and a market, at a world that keeps its own time round the Sun.</p>}>
              <p class="sc-note">The long belt goes both ways from here, and the two meet on the far side of the Sun. What lies out there is dark and flat in the plane of the planets. Somebody has to fly to it and look.</p>
              <TwoWays deck={props.deck} ui={props.ui} pick={(id) => { choose(id); show('arm'); }} />
              <p class="sc-where"><b>The belt is known for</b><Cover share={cover().reduce((a, b) => a + b, 0) / 12} /></p>
            </Show>
            <Show when={plan()}>{(p) => <PlanCard plan={p()} onCourse={() => { const to = pick(); leave(); props.deck.course(townOn(to)?.world ?? to); }} />}</Show>
          </>} keyed>{(at) => <ReachCard deck={props.deck} ui={props.ui} reach={at} />}</Show>
        </div>
      </section>
    </>
  );
}
