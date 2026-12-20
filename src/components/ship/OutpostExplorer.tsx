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
  function select(next: Site) {
    setSite(next);
    setShot(0);
    view?.reset();
    props.wake();
  }
  function toggle() {
    setPlaying(!playing());
    props.wake();
  }
  onSettled(() => {
    let dead = false;
    setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    const key = (e: KeyboardEvent) => {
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
          () => ({ site: site(), shot: shot(), time: time(), status: props.status }),
          setCameras,
          props.wake,
        );
        const render = view.render;
        const frame: InteriorFrame = (renderer, dt, reduced) => {
          const moving = render(renderer, dt, reduced);
          if (!playing()) return moving;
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
      style={{ '--deck-accent': accent(site()) }}
    >
      <header class="ai-header">
        <nav aria-label="Outpost directory">
          <button onClick={() => props.exit()}>
            <Glyph name="left" />
            {props.back}
          </button>
          <strong>Bases &amp; ports</strong>
        </nav>
        <span class="ai-clock">Remote view · {sites.length} sites</span>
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
          {host(site())} · {inOrbit(site()) ? 'Orbit' : 'Surface'} · {cameras()[shot()]}
        </div>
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
          <small>{site().type}</small>
          <h2>{site().name}</h2>
          <p>{site().story}</p>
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
        </div>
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
