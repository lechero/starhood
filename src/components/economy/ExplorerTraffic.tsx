import { For, Show, createSignal, onSettled } from 'solid-js';
import type { Engine } from '~/engine';
import { paintHull } from '~/engine/hull-view';
import { formatJd } from '~/lib/astro/format';
import type { TradeSession } from '~/lib/economy/session';
import { terminals } from '~/lib/economy/traffic';
import { sampleCourse } from '~/lib/flight/navigation';
import { Propagator } from '~/lib/flight/propagator';
import { registry } from '~/lib/flight/registry';
import { livingSol } from '~/lib/world/system';
import { Glyph, PauseIcon, PlayIcon } from '../ui/icons';

// Chart and explorer share one queue. Only the visible view owns playback.
export function ExplorerTraffic(props: {
  engine: Engine;
  session: TradeSession;
  inspect: () => void;
  exit: () => void;
}) {
  let canvas!: HTMLCanvasElement;
  const [paused, pause] = createSignal(() => props.session.paused);
  const [rate, speed] = createSignal(() => props.session.rate);
  const [date, setDate] = createSignal('');
  const [count, report] = createSignal('Plotting…');
  const [manifest, show] = createSignal('');
  onSettled(() => {
    const session = props.session,
      engine = props.engine;
    const c = canvas.getContext('2d')!;
    const gravity = new Propagator(livingSol, session.epoch);
    const hits: { id: number; x: number; y: number }[] = [];
    let known = session.revision;
    let ships = session.ships.filter((s) => s.course);
    engine.setTraffic({
      pick(x, y) {
        let distance = 18,
          id = 0;
        for (const hit of hits) {
          const d = Math.hypot(hit.x - x, hit.y - y);
          if (d < distance) {
            distance = d;
            id = hit.id;
          }
        }
        if (!id) return false;
        if (session.selected === id) props.inspect();
        else session.selected = id;
        return true;
      },
      advance(dt) {
        const previous = session.time;
        const jd = session.tick(dt);
        const changed = session.revision !== known;
        if (changed) {
          known = session.revision;
          ships = session.ships.filter((s) => s.course);
        }
        const chosen = ships.find((s) => s.id === session.selected);
        show(
          chosen ? chosen.name + ' · ' + chosen.tonnes + ' t ' + chosen.cargo + ' → ' + terminals[chosen.to].name : '',
        );
        report(session.failed ? 'Planner offline' : session.horizon < 0 ? 'Plotting…' : ships.length + ' in transit');
        setDate(formatJd(jd).slice(0, 10));
        return previous === session.time && !changed ? null : jd;
      },
      draw(w, h, project, visible) {
        const d = Math.min(devicePixelRatio, 2);
        if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
          canvas.width = Math.round(w * d);
          canvas.height = Math.round(h * d);
        }
        c.setTransform(d, 0, 0, d, 0, 0);
        c.clearRect(0, 0, w, h);
        hits.length = 0;
        if (!visible) return;
        gravity.seek(session.time);
        // Outer docks can be on bodies absent from the explorer catalog.
        for (const p of terminals.slice(5)) {
          const point = project(gravity.position(3 * gravity.layout.indexOf(p.body)));
          if (!point) continue;
          c.strokeStyle = '#8cbed7';
          c.lineWidth = 1;
          c.strokeRect(point[0] - 3, point[1] - 3, 6, 6);
          c.fillStyle = '#badbf2';
          c.font = '11px "Geist Variable",sans-serif';
          c.fillText(p.name, point[0] + 7, point[1] + 4);
        }
        for (const s of ships) {
          const course = s.course!;
          const selected = s.id === session.selected;
          c.beginPath();
          let pen = false;
          for (let i = 0; i < course.samples.length; i += 6) {
            const p = project(course.samples[i].position);
            if (!p) {
              pen = false;
              continue;
            }
            if (pen) c.lineTo(...p);
            else c.moveTo(...p);
            pen = true;
          }
          c.strokeStyle = selected ? '#7deaff' : '#80caff73';
          c.lineWidth = selected ? 1.7 : 1;
          c.stroke();
        }
        for (const s of ships) {
          const course = s.course!;
          const p = project(sampleCourse(course, session.time).position);
          const ahead = project(sampleCourse(course, Math.min(session.time + 300, course.arrival)).position);
          if (!p || !ahead) continue;
          const [x, y] = p;
          hits.push({ x, y, id: s.id });
          const active = s.id === session.selected;
          const color = registry[s.hull].paint;
          c.fillStyle = '#061322ec';
          c.strokeStyle = active ? '#87eaff' : color;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(x, y, active ? 17 : 11, 0, 2 * Math.PI);
          c.fill();
          c.stroke();
          paintHull(
            c,
            { hull: s.hull, load: s.tonnes },
            color,
            x,
            y,
            Math.atan2(ahead[1] - y, ahead[0] - x),
            active ? 30 : 19,
          );
        }
      },
    });
    return () => engine.setTraffic(null);
  });
  return (
    <>
      <canvas class="trade-overlay" ref={(el) => (canvas = el)} aria-hidden="true" />
      <div class="panel sh-time trade-time">
        <Show when={manifest()}>
          <button type="button" class="trade-manifest" onClick={() => props.inspect()}>
            {manifest()}
          </button>
        </Show>
        <span class="sh-date tabular">{date()}</span>
        <button
          type="button"
          class="sh-play"
          aria-label={paused() ? 'Resume traffic' : 'Pause traffic'}
          onClick={() => pause((props.session.paused = !paused()))}
        >
          <Show when={paused()} fallback={<PauseIcon />}>
            <PlayIcon />
          </Show>
        </button>
        <label class="sh-select">
          <span>{rate()} d/s</span>
          <Glyph name="down" size={15} />
          <select
            aria-label="Days per second"
            value={rate()}
            onChange={(e) => speed((props.session.rate = Number(e.currentTarget.value)))}
          >
            <For each={[0.05, 0.25, 1, 4]}>{(v) => <option value={v}>{v} d/s</option>}</For>
          </select>
        </label>
        <span class="trade-count">{count()}</span>
        <button type="button" class="sh-now" onClick={() => props.inspect()}>
          Markets
        </button>
        <button class="sh-icon" type="button" aria-label="Close trade traffic" onClick={() => props.exit()}>
          <Glyph name="close" />
        </button>
      </div>
    </>
  );
}
