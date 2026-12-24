import { DispatchPanel, PetrelTabs } from './DispatchPanel';
import type { ShuttleControls } from './FreightPanel';
import { callSign } from '~/lib/flight/ship-dispatch';
import { away, isTransfer, rowLength, handlingSeconds } from '~/lib/flight/ship-freight';
import { routePose, stopName, stopSite } from '~/engine/outposts/route';
import { For, Show, createSignal, onSettled } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { cycle, inOrbit, sites, type Site } from '~/engine/outposts/catalog';
import type { outpostView } from '~/engine/outposts/view';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { DeckStatus } from '~/engine/ship-ports';

const accent = (site: Site) => '#' + site.color.toString(16).padStart(6, '0');
const host = (site: Site) => site.world[0].toUpperCase() + site.world.slice(1);
export function OutpostExplorer(props: {
  initial: Site;
  shuttle: ShuttleControls;
  status: DeckStatus;
  back: string;
  exit: () => void;
  mount: (frame?: InteriorFrame) => void;
  wake: () => void;
}) {
  let canvas!: HTMLCanvasElement;
  let list!: HTMLDivElement;
  let view: ReturnType<typeof outpostView> | undefined;
  const [site, setSite] = createSignal<Site>(() => props.initial);
  const [cameras, setCameras] = createSignal<string[]>([]);
  const [shot, setShot] = createSignal(0);
  const [time, seek] = createSignal(4);
  const [playing, setPlaying] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const pilot = () => props.shuttle.piloting;
  const flight = () => props.shuttle.state;
  const pose = () => routePose(flight(), props.shuttle.id);
  const hoist = () => {
    const job = flight().job;
    if (!job || !isTransfer(job.order)) return;
    const i = Math.max(0, Math.min(job.order.pods - 1, Math.floor((job.time - 0.5) / handlingSeconds)));
    const slot = job.order.slots[i];
    return (
      'F' +
      (1 + Math.floor(slot / rowLength)) +
      ' · ' +
      (job.order.kind === 'stow' ? 'STOW' : 'LOAD') +
      ' ' +
      (i + 1) +
      ' / ' +
      job.order.pods
    );
  };
  const hold = () => pilot() && (!props.shuttle.secured || props.shuttle.holdView || isTransfer(flight().job?.order));
  const target = () => {
    const order = flight().job?.order;
    return order?.kind === 'fly' ? order.to : undefined;
  };
  function switchView(live: boolean) {
    if (!live) setSite(stopSite(flight().at) ?? site());
    props.shuttle.show(live);
    setShot(0);
    view?.reset();
  }
  function launch() {
    if (away(flight())) switchView(true);
    else {
      props.shuttle.order({ kind: 'fly', to: site().id });
      setShot(0);
      view?.reset();
    }
  }
  function select(next: Site) {
    if (!pilot()) setSite(next);
    setShot(0);
    view?.reset();
    props.wake();
  }
  function toggle() {
    if (pilot()) {
      props.shuttle.playback('toggle');
      return;
    }
    setPlaying(!playing());
    props.wake();
  }
  onSettled(() => {
    let dead = false;
    setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('dialog')) return;
      if (e.key === 'Escape') props.exit();
      if (e.target !== canvas) return;
      if (e.key === 'Home') select(site());
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
    };
    window.addEventListener('keydown', key);
    canvas.focus({ preventScroll: true });
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    import('~/engine/outposts/view')
      .then(({ outpostView }) => {
        if (dead) return;
        view = outpostView(
          canvas,
          () => ({
            site: site(),
            shot: shot(),
            time: time(),
            status: props.status,
            flight: pilot()
              ? { fleet: props.shuttle.fleet, id: props.shuttle.id, hold: hold(), secured: props.shuttle.secured }
              : undefined,
          }),
          setCameras,
          props.wake,
        );
        const render = view.render;
        const frame: InteriorFrame = (renderer, dt, reduced) => {
          const moving = render(renderer, dt, reduced);
          if (!playing() || hold() || (pilot() && flight().job?.paused)) return moving;
          seek((time() + dt) % cycle);
          return true;
        };
        props.mount(frame);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      window.removeEventListener('keydown', key);
      props.mount();
      view?.dispose();
    };
  });
  return (
    <section
      class="ai-shell ai-facility ai-outposts"
      aria-label="Bases and ports"
      data-pilot={pilot()}
      style={{ '--deck-accent': pilot() ? '#73e8ff' : accent(site()) }}
    >
      <header class="ai-header">
        <nav aria-label="Outpost directory">
          <button onClick={() => props.exit()}>
            <Glyph name="left" />
            {props.back}
          </button>
          <strong>{hold() ? 'Aurora · F deck' : pilot() ? callSign(props.shuttle.id) : 'Bases & ports'}</strong>
        </nav>
        <span class="ai-clock">
          {pilot() ? 'Freight operations · Compressed time' : 'Remote view · ' + sites.length + ' sites'}
        </span>
        <button class="pf-switch" onClick={() => switchView(!pilot())}>
          {pilot() ? 'Site tour' : 'Cargo shuttle'}
        </button>
        <button class="ai-exit" aria-label="Exit outposts" onClick={() => props.exit()}>
          <Glyph name="close" />
          <span>Exit</span>
        </button>
      </header>
      <div class="ai-scene">
        <canvas
          ref={canvas}
          tabindex={0}
          aria-label="Outpost model. Drag to rotate, scroll to zoom, space to pause or play and Home for the overview."
        />
        <div class="ai-stamp">
          <i />
          {hold()
            ? 'Cargo hold'
            : pilot()
              ? pose().phase
              : host(site()) + ' · ' + (inOrbit(site()) ? 'Orbit' : 'Surface')}{' '}
          · {cameras()[shot()]}
        </div>
        <Show when={hold() && hoist()}>
          <div class="pf-telemetry">
            <span>PT–0{1 + props.shuttle.id}</span>
            {hoist()}
          </div>
        </Show>
        <Show when={pilot() && !hold()}>
          <div class="pf-telemetry">
            <span>PT–0{1 + props.shuttle.id}</span>{' '}
            {flight().haul
              ? 'AWAY'
              : pose().cruise
                ? 'IN TRANSFER'
                : pose().altitude > 0
                  ? Math.round(pose().altitude) + ' M AGL'
                  : flight().at === 'aurora' && !target()
                    ? 'ON DECK'
                    : 'CONTACT'}{' '}
            <Show when={!flight().haul}>
              <span>{pose().gear > 0.99 ? 'GEAR DOWN' : pose().gear < 0.01 ? 'GEAR UP' : 'GEAR MOVING'}</span>
            </Show>
          </div>
        </Show>
        <Show when={failed()}>
          <p role="alert">Couldn’t load the model. Reopen Bases &amp; ports to retry.</p>
        </Show>
        <div class="ai-tools">
          <button aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
            <Glyph name="minus" />
          </button>
          <button aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
            <Glyph name="plus" />
          </button>
          <button aria-label="Fit site" onClick={() => select(site())}>
            <Glyph name="focus" />
          </button>
        </div>
      </div>
      <aside class="ai-index">
        <div class="ai-info">
          <Show
            when={pilot()}
            fallback={
              <>
                <small>{site().type}</small>
                <h2>{site().name}</h2>
                <button class="jb-link" onClick={() => props.shuttle.jobs(site())}>
                  <Glyph name="jobs" /> Station job board <Glyph name="right" />
                </button>
                <p>{site().story}</p>
              </>
            }
          >
            <small>
              {hold()
                ? 'F deck · cargo spine'
                : target()
                  ? stopName(flight().at) + ' →'
                  : (stopSite(flight().at)?.type ?? 'UES Aurora · CV-01')}
            </small>
            <h2>{hold() ? 'Cargo hold' : stopName(target() ?? flight().at)}</h2>
          </Show>
          <div class="ai-strip" role="group" aria-label="Site cameras">
            <For each={cameras()}>
              {(name, i) => (
                <button
                  aria-pressed={shot() === i() ? 'true' : 'false'}
                  onClick={() => {
                    if (shot() === i()) view?.reset();
                    setShot(i());
                    props.wake();
                  }}
                >
                  {name}
                </button>
              )}
            </For>
          </div>
          <Show when={!pilot()}>
            <div class="ai-playback">
              <button aria-label={playing() ? 'Pause scene' : 'Play scene'} onClick={toggle}>
                {playing() ? <PauseIcon /> : <PlayIcon />}
              </button>
              <input
                type="range"
                min="0"
                max={cycle}
                step=".01"
                value={time()}
                aria-label="Site time"
                onInput={(e) => {
                  setPlaying(false);
                  seek(e.currentTarget.valueAsNumber);
                  props.wake();
                }}
              />
              <time>
                {time().toFixed(1)} / {cycle}s
              </time>
            </div>
            <PetrelTabs shuttle={props.shuttle} select={props.shuttle.select} />
            <button class="pf-action" disabled={!away(flight()) && !!props.shuttle.hold} onClick={launch}>
              {(away(flight()) ? 'Track ' : 'Launch ') + callSign(props.shuttle.id)} <Glyph name="rocket" size={16} />
            </button>
            <Show when={props.shuttle.hold}>
              <div class="pf-goods">{props.shuttle.hold}</div>
            </Show>
          </Show>
        </div>
        <Show when={pilot()}>
          <DispatchPanel
            startHold={props.shuttle.holdView}
            shuttle={props.shuttle}
            elapsed={props.status.state.elapsed}
            initial={site().id}
          />
        </Show>
        <div class="ai-list" ref={list} aria-label="Sites">
          <For each={sites}>
            {(s) => (
              <button
                aria-current={site() === s ? 'true' : undefined}
                style={{ '--row-accent': accent(s) }}
                onClick={() => select(s)}
              >
                <b>
                  <Glyph name={inOrbit(s) ? 'ship' : s.world === 'moon' ? 'radar' : 'layers'} size={17} />
                </b>
                <span>
                  {s.name}
                  <small>
                    {host(s)} · {s.type}
                  </small>
                </span>
              </button>
            )}
          </For>
        </div>
      </aside>
    </section>
  );
}
