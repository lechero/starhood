import { createSignal, createMemo, For, onSettled, Show } from 'solid-js';
import { type Class, registry } from '~/lib/flight/registry';
import { type Lanes, terminals, locationAt } from '~/lib/economy/traffic';
import { paintHull } from '~/engine/hull-view';
import { HullDrawing } from '../viewer/HullView';
import { Glyph, PlayIcon, PauseIcon } from '../ui/icons';
import { num } from './ShipSpecs';

export function Traffic(props: { lanes: Lanes; onClass: (name: Class, payload: number) => void }) {
  const lanes = createMemo(() => props.lanes);
  let canvas!: HTMLCanvasElement;
  const [clock, setClock] = createSignal(() => lanes().time);
  const [rate, setRate] = createSignal(1);
  const [paused, setPaused] = createSignal(false);
  const [selected, pick] = createSignal(8);
  const [query, search] = createSignal('');
  const ship = () => lanes().ships[selected()];
  const matches = createMemo(() =>
    lanes().ships.filter((s) =>
      (s.name + ' ' + s.hull + ' ' + s.operator).toLowerCase().includes(query().toLowerCase()),
    ),
  );
  const listing = createMemo(() => {
    clock();
    const s = ship();
    return { ...s, port: terminals[s.to], market: { ...lanes().markets[s.to] } };
  });
  const render = () => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      unit = Math.min(w, h) / 100;
    if (!w || !h) return;
    const dpi = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * dpi) || canvas.height !== Math.round(h * dpi)) {
      canvas.width = Math.round(w * dpi);
      canvas.height = Math.round(h * dpi);
    }
    const c = canvas.getContext('2d')!;
    c.setTransform(dpi, 0, 0, dpi, 0, 0);
    c.clearRect(0, 0, w, h);
    const p = (x: number, y: number): [number, number] => [
      w * 0.5 + (x - 50) * unit * 1.1,
      h * 0.5 + (y - 50) * unit * 1.1,
    ];
    const drawPath = (s: ReturnType<typeof ship>, focus: boolean) => {
      c.strokeStyle = focus ? '#95eeff' : '#8fc5ff14';
      c.lineWidth = focus ? 1.6 : 1;
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = locationAt(s, s.start + ((s.end - s.start) * i) / 24);
        c.lineTo(...p(a.x, a.y));
      }
      c.stroke();
    };
    for (const s of lanes().ships) drawPath(s, false);
    drawPath(ship(), true);
    for (const s of [...lanes().ships, ship()]) {
      const active = s === ship(),
        color = registry[s.hull].paint;
      const a = locationAt(s, lanes().time),
        [x, y] = p(a.x, a.y);
      if (active || unit >= 7) {
        if (active) {
          c.beginPath();
          c.arc(x, y, 21, 0, Math.PI * 2);
          c.strokeStyle = '#89e9ff';
          c.lineWidth = 1.5;
          c.stroke();
          c.fillStyle = '#061322ee';
          c.fill();
        }
        paintHull(c, { hull: s.hull, load: s.tonnes }, color, x, y, a.heading, active ? 37 : 16);
      } else {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, unit < 5 ? 1.7 : 2.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (const port of terminals) {
      const [x, y] = p(port.x, port.y);
      c.beginPath();
      c.arc(x, y, unit < 5 ? 4.5 : 7, 0, Math.PI * 2);
      c.fillStyle = '#102842';
      c.strokeStyle = '#91b3da';
      c.lineWidth = 1.3;
      c.fill();
      c.stroke();
      c.textAlign = 'center';
      c.font = '550 ' + (unit < 5 ? 10 : 12) + 'px "Geist Variable",sans-serif';
      c.lineWidth = 4;
      c.strokeStyle = '#020b17';
      c.fillStyle = '#edf5ff';
      c.strokeText(port.body, x, y - 12);
      c.fillText(port.body, x, y - 12);
    }
  };
  onSettled(() => {
    const resize = new ResizeObserver(render);
    resize.observe(canvas);
    let t = performance.now(),
      frame = 0;
    const step = (now: number) => {
      if (now - t > 40) {
        if (!paused()) lanes().advance(Math.min(0.2, (now - t) / 1000) * rate());
        setClock(lanes().time);
        render();
        t = now;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  });
  const choose = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect(),
      unit = Math.min(box.width, box.height) * 0.011;
    let closest = 22;
    for (const s of lanes().ships) {
      const pos = locationAt(s, lanes().time);
      const d = Math.hypot(
        box.left + box.width / 2 + (pos.x - 50) * unit - e.clientX,
        box.top + box.height / 2 + (pos.y - 50) * unit - e.clientY,
      );
      if (d < closest) {
        closest = d;
        pick(s.id - 1);
      }
    }
  };
  return (
    <div class="economy-grid traffic-grid">
      <aside class="ship-list">
        <div class="list-heading">
          <h2>Transponders</h2>
          <b>{matches().length}</b>
        </div>
        <input
          type="search"
          aria-label="Find transponder"
          placeholder="Ship, class or operator"
          value={query()}
          onInput={(e) => search(e.currentTarget.value)}
        />
        <div class="vessel-list" aria-label="Public transponders">
          <For each={matches()} fallback={<p>No matches</p>}>
            {(s) => (
              <button type="button" aria-pressed={ship().id === s.id ? 'true' : 'false'} onClick={() => pick(s.id - 1)}>
                <i style={{ background: registry[s.hull].paint }} />
                <span>
                  {s.name}
                  <small>{s.hull}</small>
                </span>
              </button>
            )}
          </For>
        </div>
      </aside>
      <div class="lane-stage">
        <header>
          <span>Sol lanes · Day {Math.floor(clock()) + 1}</span>
          <button
            type="button"
            aria-label={paused() ? 'Resume traffic' : 'Pause traffic'}
            onClick={() => setPaused(!paused())}
          >
            {paused() ? <PlayIcon /> : <PauseIcon />}
          </button>
          <select aria-label="Days per second" value={rate()} onChange={(e) => setRate(Number(e.currentTarget.value))}>
            <For each={[0.25, 1, 4]}>{(v) => <option value={v}>{v} d/s</option>}</For>
          </select>
        </header>
        <canvas
          ref={(el) => (canvas = el)}
          aria-label="Schematic trade lanes(). Choose a vessel here or from public transponders."
          onPointerUp={choose}
        />
        <p>Lane diagram · Public signals only · Select a ship to inspect</p>
      </div>
      <article class="ship-data">
        <div class="traffic-info">
          <span class="economy-overline">{ship().operator}</span>
          <h2>{ship().name}</h2>
          <HullDrawing design={{ hull: ship().hull, load: listing().tonnes }} accent={registry[ship().hull].paint} />
          <dl class="ship-facts">
            <div>
              <dt>Class</dt>
              <dd>{ship().hull}</dd>
            </div>
            <div>
              <dt>{ship().patrol ? 'Patrol' : 'From'}</dt>
              <dd>{terminals[listing().from].name}</dd>
            </div>
            <Show when={!ship().patrol}>
              <div>
                <dt>Bound for</dt>
                <dd>{listing().port.name}</dd>
              </div>
              <div>
                <dt>Arrival in</dt>
                <dd>{num(Math.max(0, listing().end - clock()))} d</dd>
              </div>
              <div>
                <dt>Manifest</dt>
                <dd>
                  {listing().cargo
                    ? listing().tonnes + ' t · ' + listing().cargo
                    : ship().hull === 'Liner'
                      ? 'Passengers'
                      : 'Empty'}
                </dd>
              </div>
            </Show>
          </dl>
          <h3>{listing().port.name} market</h3>
          <dl class="ship-facts">
            <div>
              <dt>{listing().port.need}</dt>
              <dd>{num(listing().market.price)} cr/t</dd>
            </div>
            <div>
              <dt>Reserve</dt>
              <dd>{num(listing().market.reserve)} t</dd>
            </div>
            <div>
              <dt>Inbound</dt>
              <dd>{num(listing().market.inbound)} t</dd>
            </div>
          </dl>
          <button type="button" class="ship-action" onClick={() => props.onClass(ship().hull, listing().tonnes)}>
            View ship card <Glyph name="right" />
          </button>
        </div>
      </article>
    </div>
  );
}
