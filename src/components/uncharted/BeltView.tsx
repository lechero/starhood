import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame, VisitCamera } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import type { RailStop } from '~/engine/admiral-zoom';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { BeltStage } from '~/engine/uncharted/belt-view';
import { AU_KM } from '~/lib/astro/constants';
import { beltReach, beltReaches, inRing } from '~/lib/flight/belt-reaches';
import { cometOf } from '~/lib/flight/comets';
import { farReaches } from '~/lib/flight/far-reaches';
import { spotName, stopAt } from '~/lib/uncharted/anchorages';
import { clusterMarks, farPorts, farWorlds, isBeltPlace, isFarPort, levelsFor, partOf, reachSpan, seenKm, standAt, surveyed, type BeltLevel } from '~/lib/uncharted/belt-chart';
import { beltPlan } from '~/lib/uncharted/belt-plan';
import { clustersAt, covered, looking } from '~/lib/uncharted/belt-scout';
import { cometLog, parts, skyParts } from '~/lib/uncharted/comet-watch';
import { cometMarks, farRound, farShown } from '~/lib/uncharted/far-ground';
import { hunted } from '~/lib/uncharted/hunt';
import { placeAu } from '~/lib/uncharted/legs';
import { farStops } from '~/lib/uncharted/star-cards';
import { dateOf, townOn, towns, USUAL_JD } from '~/lib/uncharted/towns';
import type { FarTownId } from '~/lib/uncharted/types';
import { BeltDial, beltRound } from './BeltDial';
import { CometCard } from './Comets';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import { Cover, PlanCard, ReachCard, TwoWays } from './Scouting';
import './belt-view.css';

type V3 = [number, number, number];
const levels: { key: BeltLevel; name: RailStop['name']; title: string }[] = [
  { key: 'reach', name: 'Reach', title: 'The rocks beside the buoys' },
  { key: 'arm', name: 'Arm', title: 'One way round from Ceres' },
  { key: 'belt', name: 'Belt', title: 'The whole belt' },
  { key: 'far', name: 'Far', title: 'The far ports, the Kuiper belt and the comets' },
];

/** The long belt in the main view: where the known stretches are, what was found, and where she can go and still get away. */
export function BeltView(props: { deck: DeckFrame; ui: Ui }) {
  const { game } = usePlay(() => props.deck, () => props.ui);
  const gone = () => !!props.ui.belt() && (props.ui.ashore() || props.ui.watching() || props.deck.preview() || !!props.ui.site() || !!game().meeting || !!hunted(game()) || !!props.deck.sheet() || props.deck.status().planning);
  createEffect(() => gone(), (left) => { if (left) props.ui.showBelt(undefined); });
  return <Show when={!gone() && !!props.ui.belt()}><Stage deck={props.deck} ui={props.ui} /></Show>;
}

function Stage(props: { deck: DeckFrame; ui: Ui }) {
  const { game, fuel } = usePlay(() => props.deck, () => props.ui);
  let pane!: HTMLDivElement, panel!: HTMLElement;
  const marks = new Map<string, HTMLElement>();
  const [stage, setStage] = createSignal<BeltStage>();
  const [failed, setFailed] = createSignal(false);
  const pick = () => props.ui.belt() ?? 'ceres';
  const reach = createMemo(() => beltReach(pick()));
  const lies = () => (game().inPort ? game().world : undefined);
  const [want, setWant] = createSignal<{ level: BeltLevel; asked: number }>({ level: 'belt', asked: 0 });
  /** What the wheel made of it, for the key that is lit. */
  const [level, setLevel] = createSignal<BeltLevel>('belt');
  const [km, setKm] = createSignal(seenKm(standAt('belt', [])));
  const [above, setAbove] = createSignal(false);
  const [drift, setDrift] = createSignal(false);
  const [folded, setFolded] = createSignal(false);
  /** The View menu of the deck says what is drawn here too. */
  const tools = () => props.deck.view.tools();
  const show = (next: BeltLevel) => { setWant((now) => ({ level: next, asked: now.asked + 1 })); };
  const far = createMemo(() => farShown(game()));
  const comets = createMemo(() => cometMarks(game(), props.deck.status().state.elapsed));
  const open = createMemo(() => levelsFor(partOf(pick()), far()));
  /** The level to look at a place from, when one comes to it from another. */
  const levelFor = (id: string, now: BeltLevel): BeltLevel => {
    const part = partOf(id), has = levelsFor(part, far());
    return has.includes(now) ? now : part === 'kuiper' ? 'far' : part === 'port' ? 'belt' : 'arm';
  };
  const choose = (id: string) => {
    if (id === pick() && beltReach(id)) return show(level() === open()[0] ? open()[1] : open()[0]);
    setFolded(false);
    // A comet is worth seeing from close by, and a place of the ring is not in the picture from out there.
    const at = beltReach(id);
    if (at?.arm === 'comet') show('arm');
    else if (want().level === 'far' && !isFarPort(id) && (!at || inRing(at))) show('belt');
    props.ui.showBelt(id, want().level === 'reach' && open().includes('reach') && levelsFor(partOf(id), far()).includes('reach'));
  };
  const stepBy = (n: number) => {
    const round = [...beltRound, ...farRound(game())], at = round.indexOf(pick());
    choose(round[((at < 0 ? 0 : at) + n + round.length) % round.length]);
  };
  const leave = () => props.ui.showBelt(undefined);
  const plan = createMemo(() => (pick() !== lies() && game().inPort ? beltPlan(game(), pick(), fuel()) : undefined));
  const jd = () => dateOf(game(), props.deck.status().state.elapsed) ?? USUAL_JD;
  const cover = createMemo(() => surveyed(game()));
  const clusters = createMemo(() => (reach() && reach()!.arm !== 'comet' ? clusterMarks(game(), reach()!.id, Math.floor(jd())) : []));
  const route = createMemo(() => {
    const p = plan();
    return p && { to: placeAu(p.to, p.there), on: p.on && placeAu(p.on.to, p.there + p.on.days), safe: !p.hold };
  });
  /** Where the place that is picked belongs, and how far from the Sun it is. */
  const spot = () => ({ arm: partOf(pick()), au: reach()?.arm === 'comet' ? Math.hypot(...placeAu(reach()!.id, jd())) : 0 });
  const wide = (id: string | undefined) => beltReach(id)?.arm === 'kuiper';
  /** The course she is on, thinned out. */
  const path = createMemo((): V3[] | undefined => {
    const { course } = props.deck.status();
    if (!course || course.passage || course.arrival <= props.deck.status().state.elapsed) return;
    const thin = Math.max(1, Math.floor(course.samples.length / 90));
    return course.samples.filter((_, i) => i % thin === 0 || i === course.samples.length - 1).map((s) => s.position.map((km) => km / AU_KM) as V3);
  });
  // A world has no buoys to come down to, and what lies past Neptune is not in the picture of the belt.
  createEffect(() => { const id = pick(), now = want().level; return levelFor(id, now) === now ? undefined : levelFor(id, now); }, (to) => { if (to) show(to); });
  // A port out there is looked at from out there.
  createEffect(() => isFarPort(pick()) && far(), (port) => { if (port) show('far'); });
  // She has come in: down to the buoys.
  createEffect(() => props.ui.beltClose() && !!reach(), (close) => { if (close && open().includes('reach')) show('reach'); });
  createEffect(() => [pick(), want(), cover(), clusters(), route(), path(), drift(), tools(), comets()] as const, () => { props.deck.wake(); });

  // What covers the picture, measured now and then. The belt is drawn in what is left.
  let clear = { top: 0, right: 0, bottom: 0, left: 0 }, measured = -1;
  function room(time: number) {
    if (time - measured < 250) return clear;
    measured = time;
    const all = pane.getBoundingClientRect(), box = panel.getBoundingClientRect(), rail = document.querySelector('.am-zoom')?.getBoundingClientRect();
    const card = document.querySelector('.uc-bubble')?.getBoundingClientRect(), pip = document.querySelector('.uc-pip-toggle')?.getBoundingClientRect();
    const narrow = all.width <= 760;
    const low = card?.height ? Math.max(0, all.bottom - card.top) : 0, strip = document.querySelector('.am-leg')?.getBoundingClientRect();
    // Pip stands under the panel, and taller while he speaks.
    panel.style.setProperty('--under', Math.max(84, (pip?.height ? all.bottom - pip.top : 0) + 10, low + 10) + 'px');
    // The names of the stops stand beside the rail, and the key that leads back.
    const back = narrow ? undefined : document.querySelector('.am-zoom .ad-back')?.getBoundingClientRect();
    const right = Math.max(rail?.height ? all.right - rail.left + (narrow ? 0 : 68) : 0, back?.width ? all.right - back.left + 6 : 0);
    return (clear = narrow
      ? { top: 64, right, bottom: box.height ? Math.max(0, all.bottom - box.top) : 0, left: 0 }
      : { top: 62, right, bottom: all.height < 560 ? 0 : Math.max(Math.min(low, 110), strip?.height ? all.bottom - strip.top : 0), left: Math.max(0, box.right - all.left) });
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
          layers: { rocks: tools().belt.on, orbits: tools().orbits.on, ways: tools().paths.on }, drift: drift(),
          clear: room(performance.now()), far: far(), comets: comets(), posts: cometLog(g).posts.filter((post) => post.from <= clock).map((post) => post.part),
        };
      }, marks, () => props.deck.wake(), () => {
        // Closer than the buoys there is only herself.
        if (pick() === lies()) leave();
      }, () => {
        // Farther out than this is the chart’s, which goes on to the stars.
        const km = view!.reachKm()[1] * 1.15;
        leave();
        props.deck.lookOut(km);
      });
      let told = 0, high = false;
      const frame: InteriorFrame = (renderer, dt, reduced) => {
        const more = view!.render(renderer, dt, reduced);
        if (view!.level() !== lit) {
          lit = view!.level();
          const now = lit;
          queueMicrotask(() => { if (!dead) setLevel(now); });
        }
        const far = view!.km(), up = view!.above();
        if (Math.abs(Math.log(far / told)) > 0.01 || !more && far !== told || up !== high) {
          [told, high] = [far, up];
          queueMicrotask(() => {
            if (dead) return;
            setKm(far);
            setAbove(up);
          });
        }
        return more;
      };
      const stage = view, seen = (key: BeltLevel) => seenKm(standAt(key, clusters(), spot()));
      const alongCourse = () => show(far() && (wide(props.deck.status().course?.target) || wide(pick())) ? 'far' : open().includes('belt') ? 'belt' : 'arm');
      const camera: VisitCamera = {
        stops: () => [
          ...levels.filter(({ key }) => open().includes(key)).map(({ key, name, title }) => ({ name, title, km: seen(key), press: () => show(key) })),
          // And on past it, where the chart takes over.
          ...farStops(game(), true).map(({ name, title, au }) => ({ name, title, km: au * AU_KM, press: () => {
            leave();
            props.deck.lookOut(au * AU_KM);
          } })),
        ],
        km, above, leave,
        reach: () => stage.reachKm(),
        seek: (to) => { stage.seek(to); },
        step: (way) => { stage.zoom(way === 'in' ? 1 / 1.35 : 1.35); },
        lie(on) {
          stage.lie(on);
          setAbove(on);
        },
        drifting: drift,
        drift: (on) => { setDrift(on); },
        get course() { return path() || route() ? alongCourse : undefined; },
      };
      props.deck.visit(frame, camera);
      setStage(view);
    }).catch(() => { if (!dead) setFailed(true); });
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('.uc-veil, dialog[open]') || (event.target as Element | null)?.closest?.('input,select,textarea')) return;
      if (event.key === 'Escape') {
        if (props.ui.board()) return;
        // The fan over the picture folds first.
        if (props.deck.full.on()) props.deck.full.toggle();
        else if (props.deck.camera.open()) props.deck.camera.toggle();
        else if (props.deck.fan.open()) props.deck.fan.toggle();
        else leave();
      } else if (props.ui.board()) return;
      else if (event.key === 'Backspace') leave();
      else if (event.key === 'f' || event.key === 'F') props.deck.full.toggle();
      else if (event.key === '+' || event.key === '=') stage()?.zoom(1 / 1.35);
      else if (event.key === '-') stage()?.zoom(1.35);
      else if (event.key === ',' || event.key === '[') stepBy(-1);
      else if (event.key === '.' || event.key === ']') stepBy(1);
      else if (/^[1-4]$/.test(event.key)) {
        const { key } = levels[Number(event.key) - 1];
        if (open().includes(key)) show(key);
      }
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
  const bound = () => {
    const { course } = props.deck.status();
    return course && course.arrival > props.deck.status().state.elapsed ? course.target : undefined;
  };
  return (
    <>
      <div class="uc-bv" ref={pane} tabindex="0" role="group" aria-label="The belt. Drag to turn it, and pick a place to read about it." data-ready={!!stage()}
        onClick={(event) => {
          if (event.target !== pane && !(event.target as Element).matches('.uc-bv-marks')) return;
          const id = stage()?.under(event.clientX, event.clientY);
          if (id && id !== pick()) choose(id);
        }}>
        <div class="uc-bv-marks" data-plain={!tools().names.on}>
          <For each={worlds.filter((id) => id !== 'jupiter' || !far())}>{(id) =>
            <Show when={isBeltPlace(id)} fallback={<span class="uc-bv-mark" data-kind="far" data-rank="9" data-long={id.length} ref={(el) => { marks.set(id, el); }}><b>{spotName(id)}</b></span>}>
              <button class="uc-bv-mark" data-kind="world" data-rank={id === 'ceres' ? 2 : 6} data-long={id.length} data-picked={pick() === id} ref={(el) => { marks.set(id, el); }} onClick={() => choose(id)}><b>{spotName(id)}</b></button>
            </Show>
          }</For>
          <For each={beltReaches}>{(place) => {
            const state = createMemo(() => ({ share: covered(game(), place.id), found: clustersAt(game(), place.id).filter((c) => c.own).length, fuel: !!stopAt(game(), place.id) }));
            return (
              <button class="uc-bv-mark" data-kind={state().fuel ? 'camp' : 'dark'} data-rank={state().fuel ? 3 : 4} data-long={place.name.length + (state().found ? 3 : 0) + (state().fuel ? 3 : 0)} style={{ '--ink': place.color }}
                data-picked={pick() === place.id} title={place.name + ' · ' + place.designation} ref={(el) => { marks.set(place.id, el); }} onClick={() => choose(place.id)}>
                <b><Show when={state().fuel}><Icon name="fuel" size={13} /></Show>{place.name}<Show when={state().found}><i>{state().found}</i></Show></b>
              </button>
            );
          }}</For>
          <Show when={far()}>
            <For each={Object.keys(farPorts) as FarTownId[]}>{(id) => {
              const at = spotName(farPorts[id]), name = spotName(id), says = at === name ? name : at + ' · ' + name;
              return (
                <button class="uc-bv-mark" data-kind="world" data-rank="2.5" data-long={says.length + 3} data-picked={pick() === id} title={says + ' · ' + towns[id].name} ref={(el) => { marks.set(id, el); }} onClick={() => choose(id)}>
                  <b><Icon name="harbour" size={13} />{says}</b>
                </button>
              );
            }}</For>
            <For each={farWorlds.filter((id) => !(Object.values(farPorts) as string[]).includes(id))}>{(id) => <span class="uc-bv-mark" data-kind="far" data-rank="8" data-long={id.length} ref={(el) => { marks.set(id, el); }}><b>{id[0].toUpperCase() + id.slice(1)}</b></span>}</For>
            <For each={farReaches}>{(place) => {
              const state = createMemo(() => ({ found: clustersAt(game(), place.id).filter((c) => c.own).length, fuel: !!stopAt(game(), place.id) }));
              return (
                <button class="uc-bv-mark" data-kind={state().fuel ? 'camp' : 'dark'} data-rank="3" data-long={place.name.length + (state().found ? 3 : 0) + (state().fuel ? 3 : 0)} style={{ '--ink': place.color }}
                  data-picked={pick() === place.id} title={place.name + ' · ' + place.designation} ref={(el) => { marks.set(place.id, el); }} onClick={() => choose(place.id)}>
                  <b><Show when={state().fuel}><Icon name="fuel" size={13} /></Show>{place.name}<Show when={state().found}><i>{state().found}</i></Show></b>
                </button>
              );
            }}</For>
            <For each={skyParts}>{(part) => <span class="uc-bv-mark" data-kind="far" data-rank="5" data-long={parts[part].name.length + 7} ref={(el) => { marks.set('post/' + part, el); }}><b>Post · {parts[part].name}</b></span>}</For>
          </Show>
          <For each={comets()} keyed={(c) => c.id}>{(c) =>
            <button class="uc-bv-mark" data-kind="comet" data-rank="3" data-ours={c().ours} data-long={c().name.length} data-picked={pick() === c().id} title={c().name} onClick={() => choose(c().id)} ref={(el) => {
              const { id } = c();
              marks.set(id, el);
            }}><b>{c().name}</b></button>
          }</For>
          <For each={clusters()} keyed={(c) => c.id}>{(c) =>
            <span class="uc-bv-mark" data-kind={c().state} data-long={c().state === 'chart' ? c().name.length : 12} ref={(el) => {
              const { id } = c();
              marks.set(id, el);
            }}><b>{c().state === 'chart' ? c().name : 'Contact ' + Math.round(c().sure * 100) + '%'}</b></span>
          }</For>
          <Show when={reach() && open().includes('reach')}>
            <For each={[0.5, 1]}>{(share) =>
              <span class="uc-bv-mark" data-kind="ring" data-long="8" ref={(el) => { marks.set('ring/' + share, el); }}><b>{(Math.round((share * 1.06 * reachSpan(clusters()) * AU_KM) / 100) * 100).toLocaleString('en-US')} km</b></span>
            }</For>
          </Show>
          <span class="uc-bv-mark" data-kind="ship" data-long={game().name.length} data-off={lies() !== undefined && level() !== 'reach'} ref={(el) => { marks.set('ship', el); }}><b>{game().name}</b></span>
        </div>
      </div>
      <section class="uc-bv-panel" ref={panel} data-part={partOf(pick())} aria-label={title()} data-folded={folded()} data-under={!!props.ui.board()}>
        <header class="uc-head">
          <i aria-hidden="true"><Icon name={reach()?.arm === 'comet' ? 'comet' : 'belt'} size={20} /></i>
          <div>
            <h2>{title()}</h2>
            <p>{failed() ? 'The picture did not load. The chart still works.' : reach() ? reach()!.designation : townOn(pick())?.name ?? 'In the belt'}<Show when={lies() === pick()}> · She is here</Show></p>
          </div>
          <button class="uc-bv-fold" aria-expanded={folded() ? 'false' : 'true'} aria-label={folded() ? 'Show what is known' : 'Fold away'} onClick={() => setFolded((on) => !on)}><Glyph name={folded() ? 'up' : 'down'} size={18} /></button>
          <button onClick={leave} title="Back to the ship · Esc" aria-label="Back to the ship"><Glyph name="close" size={16} /></button>
        </header>
        <div class="uc-bv-body">
          <div class="uc-bv-round">
            <button onClick={() => stepBy(-1)} title="The next place astern · ," aria-label="The next place astern"><Glyph name="left" size={18} /></button>
            <BeltDial game={game()} pick={pick()} here={lies()} bound={bound()} onPick={choose} />
            <button onClick={() => stepBy(1)} title="The next place ahead · ." aria-label="The next place ahead"><Glyph name="right" size={18} /></button>
          </div>
          <Show when={reach()} fallback={<>
            <Show when={pick() === 'ceres'} fallback={<p class="sc-note">{isFarPort(pick()) ? townOn(pick())!.line + ' Fuel, stores and a market.' : (townOn(pick())?.name ?? 'Nobody lives here') + '. Fuel, stores and a market, at a world that keeps its own time round the Sun.'}</p>}>
              <p class="sc-note">The long belt goes both ways from here, and the two meet on the far side of the Sun. What lies out there is dark and flat in the plane of the planets. Somebody has to fly to it and look.</p>
              <TwoWays deck={props.deck} ui={props.ui} pick={(id) => { choose(id); show('arm'); }} />
              <p class="sc-where"><b>The belt is known for</b><Cover share={cover().reduce((a, b) => a + b, 0) / 12} /></p>
            </Show>
            <Show when={plan()}>{(p) => <PlanCard plan={p()} onCourse={() => { const to = pick(), { drive } = p(); leave(); props.deck.course(townOn(to)?.world ?? to, undefined, drive); }} />}</Show>
          </>} keyed>{(at) => <Show when={cometOf(at.id)} fallback={<ReachCard deck={props.deck} ui={props.ui} reach={at} />} keyed>{(comet) => <CometCard deck={props.deck} ui={props.ui} comet={comet} />}</Show>}</Show>
        </div>
      </section>
    </>
  );
}
