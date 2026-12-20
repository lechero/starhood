import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import { designFor, designs, facilitiesFor, supportRadius } from '~/engine/facilities';
import { details, fleetFor, type OrbitalContact, type Detail } from '~/engine/capitals';
import type { DeckStatus } from '~/engine/ship-ports';
import type { stationView } from '~/engine/station-view';

export function StationInspector(props: {
  port: OrbitalContact;
  status: DeckStatus;
  choose: (port?: OrbitalContact) => void;
  mount: (frame?: InteriorFrame) => void;
  wake: () => void;
}) {
  let canvas!: HTMLCanvasElement;
  let list!: HTMLDivElement;
  let view: ReturnType<typeof stationView> | undefined;
  const [failed, setFailed] = createSignal(false);
  const [detail, setDetail] = createSignal<Detail>('Hull');
  const [spin, setSpin] = createSignal(false);
  const capital = () => ('hull' in props.port ? props.port : undefined);
  const choose = (port: OrbitalContact) => {
    setDetail('Hull');
    setSpin(false);
    props.choose(port);
  };
  function focus(value: Detail) {
    setDetail(value);
    setSpin(false);
    props.wake();
  }
  const host = createMemo(() => props.port.id);
  const sites = createMemo(() => facilitiesFor(host()));
  const fleet = createMemo(() => fleetFor(host()));
  const slot = () => ('slot' in props.port ? props.port.slot : undefined);
  const outer = () => (slot() ?? 0) >= 8;
  const body = () => props.status.bodies.find((site) => site.body.id === host())!.body;
  const altitude = () =>
    Math.round(
      props.status.orbitFor(host()).radius * (capital()?.orbit ?? (outer() ? supportRadius : 1)) - body().radiusKm,
    );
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
        view = stationView(
          canvas,
          () => ({ port: props.port, status: props.status, detail: detail(), spin: spin() }),
          props.wake,
        );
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
    <section
      class="ai-shell ai-facility"
      aria-label="Orbital facilities"
      style={{ '--deck-accent': capital()?.hull === 'ton-emora' ? '#ff9b72' : '#80e7ff' }}
    >
      <header class="ai-header">
        <nav aria-label="Orbital network">
          <button onClick={exit}>
            <Glyph name="left" /> {capital() ? 'Fleet' : 'Facilities'}
          </button>
          <strong>{props.port.name}</strong>
        </nav>
        <select
          aria-label="Facility orbit"
          value={host()}
          onChange={(e) => {
            list.scrollTop = 0;
            choose(facilitiesFor(e.currentTarget.value)[0]);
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
        <canvas
          tabindex={0}
          aria-label="Orbital model. Drag to rotate and scroll to zoom."
          ref={canvas}
          onPointerDown={() => setSpin(false)}
        />
        <div class="ai-stamp">
          <i />
          {body().name} · {altitude().toLocaleString('en-US')} km altitude
        </div>
        <Show when={failed()}>
          <p role="alert">Couldn’t load the orbital model. Reopen facilities to retry.</p>
        </Show>
        <div class="ai-tools">
          <button aria-label="Zoom out" onClick={() => view?.zoom(1.23)}>
            <Glyph name="minus" />
          </button>
          <button aria-label="Zoom in" onClick={() => view?.zoom(0.815)}>
            <Glyph name="plus" />
          </button>
          <button
            aria-label={capital() ? 'Fit ship' : 'Fit station'}
            onClick={() => {
              focus('Hull');
              view?.reset();
            }}
          >
            <Glyph name="focus" />
          </button>
        </div>
        <Show when={!capital()}>
          <button
            class="ai-bridge"
            aria-pressed={detail() === 'Scale' ? 'true' : 'false'}
            onClick={() => {
              view?.reset();
              focus(detail() === 'Scale' ? 'Hull' : 'Scale');
            }}
          >
            <Glyph name="ship" size={16} />
            {detail() === 'Scale' ? 'Hide Aurora' : 'Show Aurora'}
          </button>
        </Show>
        <Show when={capital() && detail() === 'Hull'}>
          <button
            class="ai-bridge"
            aria-pressed={spin() ? 'true' : 'false'}
            onClick={() => {
              setSpin(!spin());
              props.wake();
            }}
          >
            <Glyph name="orbit" size={16} />
            {spin() ? 'Stop orbit' : 'Orbit camera'}
          </button>
        </Show>
      </div>
      <aside class="ai-index">
        <div class="ai-info">
          <small>
            {capital()?.faction ?? (slot() === null ? 'Launch yard' : outer() ? 'Support orbit' : 'Transfer berth')}
          </small>
          <h2>{props.port.name}</h2>
          <p>{'hull' in props.port ? props.port.role : designs[designFor(props.port)].role}</p>
          <Show when={!capital() && detail() === 'Scale'}>
            <p class="ai-scale">Aurora · 1,477 m at station scale</p>
          </Show>
          <Show when={capital()}>
            {(ship) => (
              <>
                <div class="ai-dimensions">
                  <span>Model {ship().hull === 'avendahl' ? 'length' : 'diameter'}</span>
                  <b>
                    {ship().span / 1000} km · {(ship().span / 1477).toFixed(1)}× Aurora
                  </b>
                </div>
                <div class="ai-strip" role="group" aria-label="Ship views">
                  <For each={details}>
                    {(value) => (
                      <button aria-pressed={detail() === value ? 'true' : 'false'} onClick={() => focus(value)}>
                        {value}
                      </button>
                    )}
                  </For>
                </div>
                <Show when={detail() === 'Scale'}>
                  <p class="ai-scale">Aurora is below at the same scale.</p>
                </Show>
              </>
            )}
          </Show>
        </div>
        <div class="ai-list" ref={list} aria-label="Ships and stations">
          <For each={fleet()}>
            {(ship) => (
              <button
                aria-current={capital()?.hull === ship.hull ? 'true' : undefined}
                style={{ '--row-accent': '#' + ship.color.toString(16) }}
                onClick={() => choose(ship)}
              >
                <b>
                  <Glyph name={ship.hull === 'avendahl' ? 'ship' : 'radar'} size={17} />
                </b>
                <span>
                  {ship.name}
                  <small>
                    {ship.faction} · {ship.kind}
                  </small>
                </span>
                <Glyph name="right" size={14} />
              </button>
            )}
          </For>
          <For each={sites()}>
            {(port) => (
              <button
                aria-current={port.slot === slot() ? 'true' : undefined}
                style={{ '--row-accent': '#' + port.color.toString(16).padStart(6, '0') }}
                onClick={() => choose(port)}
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
