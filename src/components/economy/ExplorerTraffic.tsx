import { freightOverlay } from '~/engine/freight-overlay';
import { For, Show, createSignal, onSettled } from 'solid-js';
import type { Engine } from '~/engine';
import { formatJd } from '~/lib/astro/format';
import type { TradeSession } from '~/lib/economy/session';
import { terminals } from '~/lib/economy/traffic';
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
    let known = session.revision;
    let ships = session.ships.filter((s) => s.course);
    engine.setTraffic({
      ...freightOverlay(canvas, session, (id) => {
        if (session.selected === id) props.inspect();
        else session.selected = id;
      }),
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
