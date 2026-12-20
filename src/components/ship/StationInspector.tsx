import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import { designFor, designs, facilitiesFor, supportRadius } from '~/engine/facilities';
import type { DeckStatus, Port } from '~/engine/ship-ports';
import type { stationView } from '~/engine/station-view';

export function StationInspector(props: {
  port: Port;
  status: DeckStatus;
  choose: (port?: Port) => void;
  mount: (frame?: InteriorFrame) => void;
  wake: () => void;
}) {
  let canvas!: HTMLCanvasElement;
  let list!: HTMLDivElement;
  let view: ReturnType<typeof stationView> | undefined;
  const [failed, setFailed] = createSignal(false);
  const design = () => designs[designFor(props.port)];
  const host = createMemo(() => props.port.id);
  const sites = createMemo(() => facilitiesFor(host()));
  const outer = () => (props.port.slot ?? 0) >= 8;
  const body = () => props.status.bodies.find((site) => site.body.id === host())!.body;
  const altitude = () =>
    Math.round(props.status.orbitFor(host()).radius * (outer() ? supportRadius : 1) - body().radiusKm);
  const exit = () => props.choose();
  onSettled(() => {
    let dead = false;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
      if (e.key === 'Home' && e.target === canvas) view?.reset();
    };
    window.addEventListener('keydown', key);
    canvas.focus({ preventScroll: true });
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    import('~/engine/station-view')
      .then(({ stationView }) => {
        if (dead) return;
        view = stationView(canvas, () => ({ port: props.port, status: props.status }), props.wake);
        props.mount(view.render);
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
    <section class="ai-shell ai-facility" aria-label="Orbital facilities" style={{ '--deck-accent': '#80e7ff' }}>
      <header class="ai-header">
        <nav aria-label="Orbital network">
          <button onClick={exit}>
            <Glyph name="left" /> Facilities
          </button>
          <strong>{props.port.name}</strong>
        </nav>
        <select
          aria-label="Facility orbit"
          value={host()}
          onChange={(e) => {
            list.scrollTop = 0;
            props.choose(facilitiesFor(e.currentTarget.value)[0]);
          }}
        >
          <For each={props.status.bodies.map((s) => s.body)}>{(b) => <option value={b.id}>{b.name}</option>}</For>
        </select>
        <button class="ai-exit" aria-label="Exit facilities" onClick={exit}>
          <Glyph name="close" />
          <span>Exit</span>
        </button>
      </header>
      <div class="ai-scene">
        <canvas tabindex={0} aria-label="Station model. Drag to rotate and scroll to zoom." ref={canvas} />
        <div class="ai-stamp">
          <i />
          {body().name} · {altitude().toLocaleString('en-US')} km altitude
        </div>
        <Show when={failed()}>
          <p role="alert">Couldn’t load the station model. Reopen facilities to retry.</p>
        </Show>
        <div class="ai-tools">
          <button aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
            <Glyph name="minus" />
          </button>
          <button aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
            <Glyph name="plus" />
          </button>
          <button aria-label="Fit station" onClick={() => view?.reset()}>
            <Glyph name="focus" />
          </button>
        </div>
      </div>
      <aside class="ai-index">
        <div class="ai-info">
          <small>{props.port.slot === null ? 'Launch yard' : outer() ? 'Support orbit' : 'Transfer berth'}</small>
          <h2>{props.port.name}</h2>
          <p>{design().role}</p>
        </div>
        <div class="ai-list" ref={list} aria-label="Stations">
          <For each={sites()}>
            {(port) => (
              <button
                aria-current={port.slot === props.port.slot ? 'true' : undefined}
                style={{ '--row-accent': '#' + port.color.toString(16).padStart(6, '0') }}
                onClick={() => props.choose(port)}
              >
                <b>
                  <Glyph name={port.slot === null || (port.slot ?? 0) >= 8 ? 'layers' : 'orbit'} size={17} />
                </b>
                <span>
                  {port.name}
                  <small>{designs[designFor(port)].name}</small>
                </span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
        </div>
      </aside>
    </section>
  );
}
