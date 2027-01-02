import { For, Show, createMemo, createSignal } from 'solid-js';
import { alerts, type Alert } from '~/engine/cac/alerts';
import { plotFrame } from '~/engine/cac/view';
import type { CacDesk } from './desk';

const most = 3;
type Side = 'left' | 'right';
interface Chip extends Alert {
  /** Where it is from the middle of the plot, in degrees clockwise from the right. */
  turn: number;
  side: Side;
  /** Not among the first two, which is all a phone has room for. */
  late: boolean;
}

/** What the controller must not miss, at the edge of the plot it lies
 * toward. A tap goes there. */
export function CallAlerts(props: { desk: CacDesk }) {
  let root!: HTMLDivElement;
  // A flight that cannot be helped is told of once. A tap puts it away.
  const [seen, setSeen] = createSignal<readonly string[]>([]);
  const sides = new Map<string, Side>();
  const chips = createMemo<Chip[]>(() => {
    const air = props.desk.air();
    if (!air.fighting) return [];
    const away = seen();
    const { clientWidth: width = 1000, clientHeight: height = 600 } = root?.parentElement ?? {};
    const frame = plotFrame(width, height, props.desk.look.goal);
    return alerts(air)
      .filter((a) => !away.includes(a.key))
      .slice(0, 2 * most)
      .map((alert, i) => {
        const { x, y } = frame.project(alert.at);
        const dx = x - width / 2,
          dy = y - height / 2;
        // Something nearly ahead does not jump from one side to the other.
        const old = sides.get(alert.key);
        const side = old && Math.abs(dx) < width * 0.12 ? old : dx < 0 ? 'left' : 'right';
        sides.set(alert.key, side);
        return { ...alert, side, late: i > 1, turn: (Math.atan2(dy, dx) * 180) / Math.PI };
      });
  });
  function go(chip: Chip) {
    const { desk } = props;
    if (chip.flight) desk.choose(chip.flight);
    if (chip.track !== undefined) {
      desk.mark(chip.track);
      desk.look.follow(chip.track);
    }
    if (chip.kind === 'Adrift') setSeen((keys) => [...keys, chip.key]);
  }
  return (
    <div ref={root} class="cac-alerts" role="group" aria-label="Alerts">
      <For each={['left', 'right'] as const}>
        {(side) => (
          <div data-side={side} data-over-plot>
            <For
              each={chips()
                .filter((c) => c.side === side)
                .slice(0, most)}
              keyed={(c) => c.key}
            >
              {(chip) => (
                <button
                  data-kind={chip().kind}
                  data-urgent={chip().urgent ? 'yes' : 'no'}
                  data-late={chip().late ? 'yes' : 'no'}
                  onClick={() => go(chip())}
                >
                  <AlertShape kind={chip().kind} />
                  <span>
                    <strong>{chip().title}</strong>
                    <small>{chip().text}</small>
                  </span>
                  <Show when={Number.isFinite(chip().turn)}>
                    <svg
                      class="cac-way"
                      style={{ rotate: chip().turn + 'deg' }}
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      aria-hidden="true"
                    >
                      <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" />
                    </svg>
                  </Show>
                </button>
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  );
}

/** Each kind has a shape of its own: an open ring for a gap in the cover, a
 * half ring where it is thin, a point for rounds and a broken line for an
 * empty tank. */
function AlertShape(props: { kind: Alert['kind'] }) {
  const path = () =>
    ({
      Open: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5v5.5M12 16.4v.2',
      Thin: 'M12 3a9 9 0 0 1 0 18M12 7.5v5.5M12 16.4v.2',
      Rounds: 'M12 2.5 21.5 20h-19ZM12 9v5.5M12 17v.2',
      Bare: 'M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6ZM12 8v4.5M12 15.8v.2',
      Adrift: 'M6 3h8v18H6ZM6 15h8M17.5 8v3M17.5 14v3M17.5 20v1',
    })[props.kind];
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={path()} />
    </svg>
  );
}
