import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph, PlayIcon, PauseIcon } from '~/components/ui/icons';
import type { DeckStatus } from '~/engine/ship-ports';
import type { ScopeTraffic } from '~/engine/ship-tactical';
import { OrbitInput } from '~/engine/camera';
import { mapHit, type MapHit } from '~/engine/ship-rendezvous';
import { localPicture, relativeFix, initialView, type BattlePicture, type Blip } from '~/engine/battle-map';
import { BattleDrill, drillLimit, type BattleReport } from '~/engine/battle-drill';
import { paintBattle, ink, signed, type ChartLayers } from '~/engine/battle-plot';
import { COMBAT_STEP } from '~/lib/flight/salvo';
import { PD_RANGE } from '~/lib/flight/defense';
import { norm } from '~/lib/flight/navigation';
import { formatNumber } from '~/lib/astro/format';
import { unixMsFromJd } from '~/lib/astro/time';
import type { Vec3 } from '~/lib/astro/kepler';
import { countdown } from './FreightPanel';
import './battle.css';

const km = (n: number) => formatNumber(n) + ' km';
const speed = (n?: number) => (n === undefined ? '—' : n.toFixed(2) + ' km/s');
const angles = ['Oblique', 'Top', 'Side'] as const;
const layerNames = { grid: 'Grid', tracks: 'Tracks', labels: 'IDs', defense: 'PD' };
const types = {
  flag: '▲',
  ship: '△',
  station: '□',
  rescue: '✚',
  freight: '▰',
  enemy: '◇',
  incoming: '↙',
  outgoing: '↗',
};
const isShot = (c: Blip) => c.kind === 'incoming' || c.kind === 'outgoing';

// Smooth the five-second simulation ticks without interpolating across a
// launch or impact. Only the canvas sees this short display delay.
function interpolate(prev: BattlePicture, next: BattlePicture, u: number): BattlePicture {
  return {
    ...next,
    contacts: next.contacts.map((c) => {
      const before = prev.contacts.find((t) => t.id === c.id);
      if (!before) return c;
      const position = c.position.map((v, i) => before.position[i] + (v - before.position[i]) * u) as Vec3;
      return { ...c, position, past: [...before.past, position], future: [position, ...c.future.slice(1)] };
    }),
  };
}

export function BattleMap(props: {
  status: DeckStatus;
  traffic: ScopeTraffic;
  close: () => void;
  inspect: (id: string) => void;
}) {
  let dialog!: HTMLDialogElement, canvas!: HTMLCanvasElement;
  let input: OrbitInput | undefined, ctx: CanvasRenderingContext2D;
  let request = 0,
    last = 0,
    carry = 0,
    dead = false;
  let hits: MapHit[] = [];
  let game: BattleDrill | undefined, previous: BattlePicture | undefined;
  const [exercise, setExercise] = createSignal<BattleDrill>();
  const [report, setReport] = createSignal<BattleReport>();
  const [running, run] = createSignal(false);
  const [rate, setRate] = createSignal(20);
  const [selection, select] = createSignal('aurora');
  const [follow, setFollow] = createSignal(false);
  const [layers, setLayers] = createSignal<ChartLayers>({ grid: true, tracks: true, labels: true, defense: false });
  const [step, setStep] = createSignal(0);
  const [perspective, setPerspective] = createSignal<string>('Oblique');
  const [filter, setFilter] = createSignal<'All' | 'Vessels' | 'Ordnance' | 'Stations'>('All');
  const [log, setLog] = createSignal(false);
  const picture = createMemo(() => report()?.picture ?? localPicture(props.status, props.traffic));
  const contacts = () => picture().contacts;
  const flag = () => contacts()[0];
  const picked = () => contacts().find((c) => c.id === selection()) ?? flag();
  const relative = () => relativeFix(picked(), flag());
  const combat = () => report()!.report;
  const clock = () => new Date(unixMsFromJd(props.status.jd)).toISOString().slice(11, 19);
  const filtered = createMemo(() =>
    contacts().filter((c) => {
      if (filter() === 'All') return true;
      if (filter() === 'Ordnance') return isShot(c);
      const station = c.kind === 'station' || c.kind === 'rescue';
      return filter() === 'Stations' ? station : !isShot(c) && !station;
    }),
  );
  const threats = () => contacts().filter((c) => c.kind === 'incoming').length;
  function wake() {
    if (!dead && !request) request = requestAnimationFrame(draw);
  }
  function resetView() {
    setFollow(false);
    input?.turnTo(initialView.yaw, Math.PI / 2 - initialView.pitch);
    input?.zoomTo(1);
  }
  function pose(angle: (typeof angles)[number]) {
    if (angle === 'Oblique') input?.turnTo(initialView.yaw, Math.PI / 2 - initialView.pitch);
    else input?.turnTo(0, angle === 'Top' ? 0 : Math.PI / 2);
  }
  function choose(id: string) {
    const contact = contacts().find((c) => c.id === id);
    if (!contact) return;
    select(id);
    if (contact.number && game) {
      game.target(contact.number);
      setReport(game.snapshot());
    }
  }
  function mode(drill: boolean, restart = false) {
    run(false);
    last = carry = 0;
    previous = undefined;
    game = drill ? ((restart ? undefined : exercise()) ?? new BattleDrill(props.status.jd)) : undefined;
    if (game) setExercise(game);
    const state = game?.snapshot();
    setReport(state);
    select(state?.lock ? 'H' + state.lock : 'aurora');
    setFilter('All');
    setLog(false);
    setLayers((l) => ({ ...l, defense: drill }));
    resetView();
  }
  function order(which: Parameters<BattleDrill['order']>[0]) {
    if (!game?.order(which)) return;
    setReport(game.snapshot());
    if (which === 'salvo' || which === 'missile' || which === 'battery') run(true);
  }
  function advance() {
    if (!game) return;
    game.step();
    const next = game.snapshot();
    setReport(next);
    if (!next.picture.contacts.some((c) => c.id === selection())) {
      select('aurora');
      setFollow(false);
    }
    if (next.result) run(false);
    return next;
  }
  function draw(time: number) {
    request = 0;
    if (dead || !input) return;
    const dt = last ? Math.min(0.12, (time - last) / 1000) : 1 / 60;
    last = time;
    const moving = input.update(dt);
    let frame = picture();
    if (game && running()) {
      carry += dt * rate();
      while (carry >= COMBAT_STEP) {
        carry -= COMBAT_STEP;
        previous = frame;
        const next = advance()!;
        frame = next.picture;
        if (next.result) {
          previous = undefined;
          break;
        }
      }
      if (previous) frame = interpolate(previous, frame, carry / COMBAT_STEP);
    } else previous = undefined;
    const camera = { yaw: input.azimuth, pitch: Math.PI / 2 - input.polar, zoom: 1 / input.distance };
    const aligned = (angle: number) => Math.cos(camera.yaw - angle) > 0.99999;
    setPerspective(
      aligned(initialView.yaw) && Math.abs(camera.pitch - initialView.pitch) < 0.005
        ? 'Oblique'
        : aligned(0) && camera.pitch < 0.005
          ? 'Side'
          : aligned(0) && input.polar < 0.005
            ? 'Top'
            : '',
    );
    const result = paintBattle(ctx, frame, camera, layers(), picked().id, follow(), report()?.lock ?? null);
    hits = result.hits;
    setStep(result.step);
    if (moving || running()) wake();
    else last = 0;
  }
  createEffect(() => [picture(), selection(), follow(), layers(), running()], wake);
  onSettled(() => {
    dialog.showModal();
    ctx = canvas.getContext('2d')!;
    input = new OrbitInput(canvas, wake);
    input.minPolar = 0;
    input.maxPolar = Math.PI / 2;
    input.minDistance = 0.035;
    input.maxDistance = 5;
    input.setAngles(initialView.yaw, Math.PI / 2 - initialView.pitch);
    input.setDistance(1);
    const observer = new ResizeObserver(wake);
    observer.observe(canvas);
    canvas.focus({ preventScroll: true });
    wake();
    return () => {
      dead = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      input?.dispose();
      dialog.close();
    };
  });
  const layer = (key: keyof ChartLayers) => (
    <button
      aria-pressed={layers()[key] ? 'true' : 'false'}
      title={key === 'defense' ? 'Point defense range' : layerNames[key]}
      onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
    >
      {layerNames[key]}
    </button>
  );
  const reason = () => {
    if (report()?.result) return 'Drill complete';
    if (!report()?.lock) return 'Select a hostile diamond';
    const state = combat();
    if (state.orders.length) return 'Salvo · ' + countdown(state.orders[0].next);
    if (state.reload) return 'Reload · ' + countdown(state.reload);
    return state.blocked;
  };
  const defense = () => {
    const d = combat().defense;
    if (!d.pd) return 'off';
    return d.bursts && d.cooldown ? countdown(d.cooldown) : d.bursts;
  };
  const projection = () => {
    if (!report()) return 'Projection';
    if (picked().kind === 'incoming') return 'Observed only';
    if (picked().kind === 'outgoing') return '2 min coast';
    return picked().kind === 'enemy' ? '10 min estimate' : '10 min orbit';
  };
  return (
    <dialog ref={(el) => (dialog = el)} class="bm" aria-label="Battle Map" onClose={() => props.close()}>
      <header class="bm-head">
        <button aria-label="Return to Tactical" onClick={() => dialog.close()}>
          <Glyph name="left" />
          <span>Tactical</span>
        </button>
        <h2>
          <Glyph name="layers" size={23} />
          Battle Map
        </h2>
        <nav>
          <button aria-pressed={!report() ? 'true' : 'false'} onClick={() => mode(false)}>
            {props.status.preview ? 'Preview' : 'Local'}
          </button>
          <button
            aria-pressed={report() ? 'true' : 'false'}
            onClick={() => {
              if (!report()) mode(true);
            }}
          >
            Engagement drill
          </button>
        </nav>
        <small>
          {report()
            ? 'Defend Aurora until 20:00'
            : picture().host +
              ' · ' +
              (props.status.preview ? 'Course preview' : props.status.paused ? 'Clock held' : 'Live orbit')}
        </small>
      </header>
      <div class="bm-stage">
        <div class="bm-tools">
          <div>
            <For each={angles}>
              {(a) => (
                <button aria-pressed={perspective() === a ? 'true' : 'false'} onClick={() => pose(a)}>
                  {a}
                </button>
              )}
            </For>
          </div>
          <div>
            {layer('grid')}
            {layer('tracks')}
            {layer('labels')}
            {layer('defense')}
          </div>
        </div>
        <div class="bm-space">
          <canvas
            tabindex={0}
            ref={(el) => (canvas = el)}
            aria-label="3D battle grid. Drag to rotate, pinch or scroll to zoom, select a symbol to track it. Arrow keys rotate. Plus and minus zoom."
            onClick={(e) => {
              const box = canvas.getBoundingClientRect();
              const hit = mapHit(hits, e.clientX - box.left, e.clientY - box.top);
              if (hit) choose(hit.id);
            }}
          />
          <div class="bm-scale">
            <b>{picture().host}</b> {layers().grid ? km(step()) + ' / div' : 'Grid off'}
          </div>
          <Show when={report()}>
            <div class="bm-alert" data-danger={(report()?.result ? !combat().hull : threats() > 0) || undefined}>
              {report()?.result || threats() + ' inbound'}
            </div>
          </Show>
          <div class="bm-zoom">
            <button aria-label="Zoom in on grid" onClick={() => input?.zoomBy(0.75)}>
              <Glyph name="plus" />
            </button>
            <button aria-label="Zoom out on grid" onClick={() => input?.zoomBy(1.33)}>
              <Glyph name="minus" />
            </button>
            <button aria-label="Fit battle map" onClick={resetView}>
              <Glyph name="focus" />
            </button>
          </div>
        </div>
        <div class="bm-key">
          <span>━━ Track</span>
          <span>┄┄ {projection()}</span>
          <span>┆ Z height</span>
          <Show when={report()} fallback={<span>□ Station</span>}>
            <span>◇ Hostile</span>
            <span>↙ Inbound</span>
            <span>↗ Friendly</span>
          </Show>
          <Show when={layers().defense}>
            <span>◯ PD {km(PD_RANGE)}</span>
          </Show>
        </div>
      </div>
      <aside>
        <section class="bm-fix" style={{ '--tone': ink[picked().kind] }}>
          <div class="bm-title">
            <h3>
              {types[picked().kind]} {picked().name}
            </h3>
            <button aria-pressed={follow() ? 'true' : 'false'} onClick={() => setFollow((v) => !v)}>
              <Glyph name="focus" size={14} />
              {follow() ? 'Following' : 'Follow'}
            </button>
            <Show when={picked().inspect}>
              <button onClick={() => props.inspect(picked().inspect!)}>
                Open <Glyph name="right" size={14} />
              </button>
            </Show>
          </div>
          <p>
            {picked().role}
            {picked().hull !== undefined ? ' · ' + picked().hull + '% hull' : ''}
          </p>
          <div class="bm-xyz">
            <For each={['X', 'Y', 'Z']}>
              {(axis, i) => (
                <span>
                  {axis} <b>{signed(picked().position[i()])}</b>
                </span>
              )}
            </For>{' '}
            km
          </div>
          <div class="bm-data">
            <Show
              when={picked().kind !== 'flag'}
              fallback={
                <>
                  <span>
                    Altitude<b>{km(norm(picked().position) - picture().radius)}</b>
                  </span>
                  <span>
                    vs {picture().host}
                    <b>{speed(norm(picked().velocity!))}</b>
                  </span>
                </>
              }
            >
              <span>
                To Aurora<b>{km(relative().range)}</b>
              </span>
              <span>
                Relative<b>{speed(relative().speed)}</b>
              </span>
              <span>
                {(relative().closing ?? 0) < 0 ? 'Opening' : 'Closing'}
                <b>{relative().closing === undefined ? '—' : speed(Math.abs(relative().closing!))}</b>
              </span>
            </Show>
          </div>
        </section>
        <div class="bm-index">
          <div class="bm-tabs">
            <button onClick={() => setLog(false)} aria-pressed={!log() ? 'true' : 'false'}>
              Tracks · {contacts().length}
            </button>
            <Show when={report()}>
              <button onClick={() => setLog(true)} aria-pressed={log() ? 'true' : 'false'}>
                Log
              </button>
            </Show>
            <Show when={!log()}>
              <select
                aria-label="Filter tracks"
                value={filter()}
                onChange={(e) => setFilter(e.currentTarget.value as ReturnType<typeof filter>)}
              >
                <option>All</option>
                <option>Vessels</option>
                <Show when={report()} fallback={<option>Stations</option>}>
                  <option>Ordnance</option>
                </Show>
              </select>
            </Show>
          </div>
          <div class="bm-list">
            <Show
              when={log() && report()}
              fallback={
                <For each={filtered()} keyed={(c) => c.id} fallback={<p>No matching tracks</p>}>
                  {(c) => (
                    <button
                      aria-pressed={picked().id === c().id ? 'true' : 'false'}
                      onClick={() => choose(c().id)}
                      style={{ '--tone': ink[c().kind] }}
                    >
                      <i>{types[c().kind]}</i> <strong>{c().name}</strong>{' '}
                      <span>{c().kind === 'flag' ? c().role : km(relativeFix(c(), flag()).range)}</span>
                    </button>
                  )}
                </For>
              }
            >
              {(r) => (
                <For each={r().report.events} keyed={false}>
                  {(e) => (
                    <p data-danger={e().danger || undefined}>
                      <time>{countdown(e().time)}</time> {e().message}
                    </p>
                  )}
                </For>
              )}
            </Show>
          </div>
        </div>
      </aside>
      <footer class="bm-actions">
        <Show
          when={report()}
          fallback={
            <>
              <time>
                {clock()} UTC{props.status.paused ? ' · Held' : ''}
              </time>
              <p>Drag to rotate · Select a ship to inspect its track</p>
              <button class="bm-primary" onClick={() => mode(true)}>
                <Glyph name="shield" /> {exercise() ? 'View drill' : 'Start drill'}
              </button>
            </>
          }
        >
          {(r) => (
            <>
              <div class="bm-play">
                <time>
                  {countdown(r().now)} <span>/ {countdown(drillLimit)}</span>
                </time>
                <button
                  aria-label={running() ? 'Pause drill' : 'Resume drill'}
                  disabled={!!r().result}
                  onClick={() => run((v) => !v)}
                >
                  {running() ? <PauseIcon /> : <PlayIcon />}
                </button>
                <button
                  disabled={!!r().result}
                  onClick={() => {
                    run(false);
                    carry = 0;
                    advance();
                  }}
                >
                  +5s
                </button>
                <select
                  aria-label="Drill speed"
                  value={rate()}
                  onChange={(e) => setRate(Number(e.currentTarget.value))}
                >
                  <For each={[1, 5, 10, 20, 40, 80]}>{(n) => <option value={n}>{n}×</option>}</For>
                </select>
                <button aria-label="Restart drill" onClick={() => mode(true, true)}>
                  <Glyph name="reset" size={16} />
                </button>
              </div>
              <div class="bm-lock">
                <strong>
                  {r().result ||
                    (r().lock ? 'Target H' + r().lock + ' · ' + combat().targetHull + '%' : 'Select hostile')}
                </strong>
                <span>{reason() || 'Weapons ready'}</span>
              </div>
              <div class="bm-fire">
                <button
                  class="bm-primary"
                  title={combat().blocked || 'Launch missile'}
                  disabled={!!combat().blocked || !!r().result}
                  onClick={() => order('missile')}
                >
                  Missile · {combat().rounds}
                </button>
                <button
                  title={r().plan.blocked || 'Synchronized fleet salvo'}
                  disabled={!!r().plan.blocked || !!r().result}
                  onClick={() => order('salvo')}
                >
                  Salvo · {r().plan.count}
                </button>
                <button
                  title={combat().batteryBlock || 'Fire MAC'}
                  disabled={!!combat().batteryBlock || !!r().result}
                  onClick={() => order('battery')}
                >
                  MAC · {combat().stock}
                </button>
                <button
                  disabled={!!r().result}
                  aria-label="Automatic point defense"
                  aria-pressed={combat().defense.pd ? 'true' : 'false'}
                  onClick={() => order('defense')}
                >
                  PD {combat().defense.pd ? 'on' : 'off'}
                </button>
                <button
                  disabled={
                    !!r().result || !combat().nearest || !combat().defense.packs || !!combat().defense.remaining
                  }
                  onClick={() => order('evade')}
                >
                  Evade
                </button>
              </div>
              <div class="bm-feed">
                <b>
                  Aurora {combat().hull}% · PD {defense()}
                  {combat().defense.remaining ? ' · Evading ' + countdown(combat().defense.remaining) : ''}
                </b>{' '}
                <span>{combat().events[0]?.message}</span>
              </div>
            </>
          )}
        </Show>
      </footer>
    </dialog>
  );
}
