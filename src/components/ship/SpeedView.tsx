import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { DeckStatus } from '~/engine/ship-ports';
import {
  comparisonIds,
  explainMotion,
  motionAt,
  speedBodies,
  speedBodyName,
  speedProfile,
  speedScale,
} from '~/engine/ship-speed';
import { AU_KM } from '~/lib/astro/constants';
import { formatDistance } from '~/lib/astro/format';
import { playhead } from '~/lib/flight/playback';

const palette = ['#68e3ff', '#c6abff', '#ffdb83', '#71e2b4'];
const percent = (n: number) => n * 100 + '%';

export function SpeedView(props: {
  status: DeckStatus;
  epoch: number;
  reference: string;
  select: (id: string) => void;
  seek: (fraction: number) => void;
}) {
  const course = createMemo(() => props.status.course);
  const profile = createMemo(() => {
    const c = course();
    return c ? speedProfile(c, props.epoch) : null;
  });
  const ids = createMemo(() => comparisonIds(props.status, props.reference), {
    equals: (a, b) => a?.join() === b.join(),
  });
  const selected = createMemo(() => motionAt(props.status, props.reference));
  const [solo, setSolo] = createSignal(false);
  const visible = createMemo(() => (solo() ? [props.reference] : ids()));
  const steady = () => Math.abs(selected().radial) < 0.005;
  const comparisonScale = createMemo(() => {
    const data = profile();
    return data ? speedScale(data, ids()) : Math.max(1, ...ids().map((id) => motionAt(props.status, id).speed));
  });
  const scale = createMemo(() => (solo() && profile() ? speedScale(profile()!, visible()) : comparisonScale()));
  const fraction = () => (course() ? playhead(course()!, props.status.state.elapsed) : 0);
  const canInspect = () => props.status.planning && !!course();
  const heading = () => (steady() ? 'Range steady' : selected().radial < 0 ? 'Closing' : 'Moving away');
  // Match Tactical's compass, with +Y at 000° and +X at 090°.
  const bearing = () => 90 - (props.status.heading * 180) / Math.PI;
  const bow = () => String((Math.round(bearing()) + 360) % 360).padStart(3, '0') + '°';
  const inspect = (el: HTMLElement, x: number) => {
    const rect = el.getBoundingClientRect();
    props.seek(Math.max(0, Math.min(1, (x - rect.left) / rect.width)));
  };
  return (
    <section class="sp-view" aria-label="Relative speed and engine burn">
      <div class="sp-summary">
        <p>
          <Glyph name="info" size={16} />
          {explainMotion(props.status, props.reference)}
        </p>
        <Show when={course()}>
          <button
            aria-pressed={solo() ? 'true' : 'false'}
            onClick={() => setSolo(!solo())}
            title="Rescale the chart to the selected body only"
          >
            <Glyph name="focus" size={14} />
            Focus curve
          </button>
        </Show>
      </div>
      <div class="sp-readings">
        <label>
          <small>Relative to</small>
          <select
            aria-label="Speed relative to"
            value={props.reference}
            onChange={(event) => props.select(event.currentTarget.value)}
          >
            <For each={speedBodies}>{(b) => <option value={b.id}>{b.name}</option>}</For>
          </select>
        </label>
        <div>
          <small>{heading()}</small>
          {Math.abs(selected().radial).toFixed(2)} <em>km/s</em>
        </div>
        <div>
          <small>Sideways</small>
          {selected().transverse.toFixed(2)} <em>km/s</em>
        </div>
        <div class="sp-bearing" title={`Bow heading on the tactical compass · ${bow()}`}>
          <small>Bow</small>
          <span>
            <svg viewBox="-12 -12 24 24" width="1.25em" height="1.25em" role="img" aria-label={bow()}>
              <circle r="11" fill="none" stroke="#54819d" />
              <path d="M0 -8L5 6 0 4 -5 6Z" fill="#8feaff" transform={`rotate(${bearing()})`} />
            </svg>
            <b aria-hidden="true">{bow()}</b>
          </span>
        </div>
        <div class="sp-thrust">
          <small>Engine burn</small>
          {props.status.burn.toFixed(2)} <em>G</em>
        </div>
      </div>
      <div class="sp-frames" role="group" aria-label="Compare reference bodies">
        <For each={ids()}>
          {(id, i) => {
            const motion = createMemo(() => motionAt(props.status, id));
            return (
              <button
                aria-pressed={props.reference === id ? 'true' : 'false'}
                onClick={() => props.select(id)}
                style={{ '--line-color': palette[i()] }}
              >
                <span>
                  <i class="sd-planet" data-id={id} />
                  {speedBodyName(id)}
                </span>
                <strong>
                  {motion().speed.toFixed(2)} <em>km/s</em>
                </strong>
                <div class="sp-bar">
                  <i style={{ width: percent(motion().speed / comparisonScale()) }} />
                </div>
              </button>
            );
          }}
        </For>
      </div>
      <Show
        when={profile()}
        fallback={<p class="sp-empty">Select a solved course to see its speed and burn profile.</p>}
      >
        {(data) => (
          <div class="sp-profile">
            <div class="sp-stage-row">
              <For each={data().phases}>
                {(stage) => (
                  <span
                    data-stage={stage.name}
                    style={{ left: percent(stage.start), width: percent(stage.end - stage.start) }}
                    data-current={fraction() >= stage.start && fraction() < stage.end}
                  >
                    {stage.name}
                  </span>
                )}
              </For>
            </div>
            <div
              class="sp-traces"
              role={canInspect() ? 'slider' : 'img'}
              aria-label={
                canInspect() ? 'Inspect speed and burn during the flight' : 'Relative speed and burn by flight phase'
              }
              tabindex={canInspect() ? 0 : undefined}
              aria-valuemin={canInspect() ? 0 : undefined}
              aria-valuemax={canInspect() ? 100 : undefined}
              aria-valuenow={canInspect() ? Math.round(fraction() * 100) : undefined}
              aria-valuetext={
                canInspect()
                  ? selected().speed.toFixed(2) +
                    ' km/s relative to ' +
                    speedBodyName(props.reference, true) +
                    ', burn ' +
                    props.status.burn.toFixed(2) +
                    ' G'
                  : undefined
              }
              onPointerDown={(e) => {
                if (!canInspect() || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                inspect(e.currentTarget, e.clientX);
              }}
              onPointerMove={(e) => {
                if (canInspect() && e.currentTarget.hasPointerCapture(e.pointerId)) inspect(e.currentTarget, e.clientX);
              }}
              onKeyDown={(e) => {
                if (!canInspect()) return;
                const delta = e.shiftKey ? 0.1 : 0.01;
                const pos = (
                  {
                    ArrowLeft: fraction() - delta,
                    ArrowDown: fraction() - delta,
                    ArrowRight: fraction() + delta,
                    ArrowUp: fraction() + delta,
                    Home: 0,
                    End: 1,
                  } as Record<string, number>
                )[e.key];
                if (typeof pos !== 'number') return;
                e.preventDefault();
                props.seek(Math.max(0, Math.min(1, pos)));
              }}
            >
              <For each={data().phases}>
                {(p) => (
                  <div
                    class="sp-band"
                    data-powered={p.g > 0}
                    style={{ left: percent(p.start), width: percent(p.end - p.start) }}
                  />
                )}
              </For>
              <div class="sp-lines">
                <For each={[1, 0.75, 0.5, 0.25, 0]}>
                  {(mark) => (
                    <div class="sp-tick" style={{ bottom: percent(mark) }}>
                      <span>{Number((mark * scale()).toFixed(2))}</span>
                    </div>
                  )}
                </For>
                <span class="sp-unit">km/s</span>
                <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                  <For each={visible()}>
                    {(id) => {
                      const points = createMemo(() =>
                        data()
                          .series[id].map(
                            (p) => (p.fraction * 1000).toFixed(2) + ',' + (100 - (p.speed / scale()) * 100).toFixed(3),
                          )
                          .join(' '),
                      );
                      return (
                        <polyline
                          points={points()}
                          stroke={palette[ids().indexOf(id)]}
                          data-focus={props.reference === id}
                          vector-effect="non-scaling-stroke"
                          fill="none"
                        />
                      );
                    }}
                  </For>
                </svg>
                <For each={visible()}>
                  {(id) => (
                    <i
                      class="sp-dot"
                      data-focus={props.reference === id}
                      style={{
                        left: percent(fraction()),
                        bottom: percent(motionAt(props.status, id).speed / scale()),
                        color: palette[ids().indexOf(id)],
                      }}
                    />
                  )}
                </For>
              </div>
              <div class="sp-burns">
                <span class="sp-unit">Burn</span>
                <For each={data().phases.filter((p) => p.g > 0)}>
                  {(p) => (
                    <div
                      style={{
                        left: percent(p.start),
                        width: percent(p.end - p.start),
                        height: percent(p.g / data().peakG),
                      }}
                    >
                      <span>{p.g.toFixed(2)} G</span>
                    </div>
                  )}
                </For>
              </div>
              <div class="sp-playhead" style={{ left: percent(fraction()) }} />
            </div>
          </div>
        )}
      </Show>
      <div class="sp-foot">
        <span>
          {formatDistance(selected().range / AU_KM)} from {speedBodyName(props.reference, true)}’s center
          {props.status.destination && (props.status.preview || !props.status.planning)
            ? ' · ' +
              props.status.destination.port.name +
              ' ' +
              props.status.destination.speed.toFixed(2) +
              ' km/s relative'
            : ''}
        </span>
        <span>
          <Glyph name="trends" size={14} />
          {canInspect() ? 'Drag to preview · ' : ''}Time scaled by phase
        </span>
      </div>
    </section>
  );
}
