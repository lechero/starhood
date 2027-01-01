import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { DeckStatus } from '~/engine/ship-ports';
import {
  comparisonIds,
  explainMotion,
  isPort,
  motionAt,
  referenceName,
  speedBodiesOf,
  speedProfile,
  speedScale,
  speedReading,
} from '~/engine/ship-speed';
import { AU_KM } from '~/lib/astro/constants';
import { formatDistance } from '~/lib/astro/format';
import { playhead } from '~/lib/flight/playback';
import { availableDeltaV, burnDeltaV } from '~/lib/flight/fuel';
import { norm } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';
import type { OrbitTrack } from '~/engine/orbit-track';
import { OrbitDiagram } from './OrbitPlot';
import { VelocityCompass } from './VelocityCompass';
import { VelocityDetails } from './VelocityDetails';

const palette = ['#76edc9', '#77dcff', '#c4aeff', '#ffcf78'];
const percent = (n: number) => n * 100 + '%';
const modes = ['Speed', 'Compare', 'Δv'] as const;

function Speed(props: { value: number }) {
  const reading = () => speedReading(props.value);
  return (
    <>
      {reading().value} <em>{reading().unit}</em>
    </>
  );
}

export function SpeedView(props: {
  live?: { name: string; remaining: number; spent?: number; orbit?: OrbitTrack };
  initialMode?: 'Speed' | 'Δv';
  status: DeckStatus;
  epoch: number;
  reference: string;
  automatic: boolean;
  select: (id: string) => void;
  seek: (fraction: number) => void;
}) {
  const s = () => props.status;
  const course = createMemo(() => s().course);
  const profile = createMemo(() => {
    const c = course();
    return c ? speedProfile(c, props.epoch) : null;
  });
  const ids = createMemo(() => comparisonIds(s(), props.reference), {
    equals: (a, b) => a?.join() === b.join(),
  });
  const name = (id: string) => referenceName(s(), id);
  const selected = createMemo(() => motionAt(s(), props.reference));
  const math = () => (
    <VelocityDetails name={name(props.reference)} ship={s().state.velocity} relative={selected().velocity} />
  );
  const [mode, setMode] = createSignal<(typeof modes)[number]>(() => props.initialMode ?? 'Speed');
  const changes = () => mode() === 'Δv';
  const frame = createMemo(() => props.reference);
  const visible = createMemo(() => (mode() === 'Compare' ? ids() : [frame()]));
  const traces = createMemo(() => (changes() ? ['change', 'spent'] : visible()));
  const scale = createMemo(() => (profile() ? speedScale(profile()!, visible(), changes()) : 1));
  const fraction = () => (course() ? playhead(course()!, s().state.elapsed) : 0);
  const canInspect = () => s().planning && !!course();
  const afterFlight = () => !!course() && s().state.elapsed > course()!.arrival;
  const spent = () => (course() ? burnDeltaV(course()!, s().state.elapsed) : 0);
  const net = () => norm(subtract(selected().velocity, profile()!.initial[props.reference]));
  const range = () =>
    selected().range < 1 ? (selected().range * 1000).toFixed(1) + ' m' : formatDistance(selected().range / AU_KM);
  const trend = () =>
    Math.abs(selected().radial) < 0.000005 ? 'Range steady' : selected().radial < 0 ? 'Closing' : 'Opening';
  const color = (key: string) =>
    key === 'spent' ? '#ffad68' : palette[ids().indexOf(key === 'change' ? props.reference : key)];
  const series = (key: string) => profile()?.series[key === 'change' || key === 'spent' ? frame() : key] ?? [];
  const shaded = createMemo(() => visible().some((key) => series(key).some((p) => p.band)));
  const value = (p: ReturnType<typeof series>[number], key: string) =>
    key === 'spent' ? p.spent : key === 'change' ? p.change : p.speed;
  const marker = (key: string) => {
    const last = afterFlight() && series(key).at(-1);
    if (last) return value(last, key);
    return key === 'spent' ? spent() : key === 'change' ? net() : motionAt(s(), key).speed;
  };
  const paths = (key: string) => {
    const samples = series(key);
    const curve: string[] = [],
      upper: string[] = [],
      lower: string[] = [];
    const y = (n: number) => (100 - (n / scale()) * 100).toFixed(3);
    samples.forEach((p, i) => {
      const x = (p.fraction * 1000).toFixed(2) + ',';
      const bounds = key === 'spent' ? undefined : p.band?.[key === 'change' ? 'change' : 'speed'];
      if (bounds) {
        upper.push(x + y(bounds[1]));
        lower.push(x + y(bounds[0]));
        if (samples[i - 1]?.band && samples[i + 1]?.band) return;
      }
      curve.push((!i || (bounds && samples[i - 1]?.band) ? 'M' : 'L') + x + y(value(p, key)));
    });
    return { curve: curve.join(' '), band: upper.concat(lower.reverse()).join(' ') };
  };
  const inspect = (el: HTMLElement, x: number) => {
    const rect = el.getBoundingClientRect();
    props.seek(Math.max(0, Math.min(1, (x - rect.left) / rect.width)));
  };
  return (
    <section class="sp-view" aria-label="Velocity and engine delta-v">
      <div class="sp-summary">
        <p>
          <Glyph name="info" size={16} />
          {props.live
            ? props.live.name +
              ' · ' +
              (s().burn > 0 ? 'Under thrust' : 'Coasting') +
              ' · ' +
              s().burn.toFixed(2) +
              ' g'
            : explainMotion(s(), props.reference)}
        </p>
      </div>
      <div class="sp-frames" role="group" aria-label="Compare reference frames">
        <For each={ids()}>
          {(id, i) => {
            const motion = createMemo(() => motionAt(s(), id));
            return (
              <button
                aria-pressed={props.reference === id ? 'true' : 'false'}
                onClick={() => props.select(id)}
                style={{ '--line-color': palette[i()] }}
              >
                <span>
                  <Show when={isPort(id)} fallback={<i class="sd-planet" data-id={id} />}>
                    <Glyph name="station" size={22} />
                  </Show>
                  {name(id)}
                </span>
                <strong>
                  <Speed value={motion().speed} />
                </strong>
              </button>
            );
          }}
        </For>
      </div>
      <div class="sp-main">
        <aside class="sp-instrument">
          <div class="sp-now">
            <label>
              <small>Velocity relative to</small>
              <select
                aria-label="Velocity relative to"
                value={props.automatic ? 'auto' : props.reference}
                onChange={(event) => props.select(event.currentTarget.value)}
              >
                <option value="auto">Auto{props.automatic ? ' · ' + name(props.reference) : ''}</option>
                <Show when={s().departure}>
                  <option value="departure">{name('departure')}</option>
                </Show>
                <Show when={s().destination}>
                  <option value="station">{name('station')}</option>
                </Show>
                <For each={speedBodiesOf(props.status)}>{(b) => <option value={b.id}>{b.name}</option>}</For>
              </select>
            </label>
            <strong class="sp-magnitude">
              <Speed value={selected().speed} />
            </strong>
            <span class="sp-range">
              {selected().speed < 1e-6 && selected().range < 1e-5 ? 'Velocity matched' : range() + ' away'}
            </span>
          </div>
          <VelocityCompass status={s()} reference={props.reference} />
          <div class="sp-parts">
            <div>
              <small>{trend()}</small>
              <Speed value={selected().radial} />
            </div>
            <div>
              <small>Sideways</small>
              <Speed value={selected().transverse} />
            </div>
          </div>
        </aside>
        <div class="sp-graph">
          <Show
            when={profile()}
            fallback={
              <div class="sp-empty">
                <Show
                  when={props.live}
                  fallback={
                    <Show
                      when={s().orbit && s().local?.range === 0}
                      fallback={
                        <>
                          <h2>Flight paused</h2>
                          <p>{s().error || 'Checking transfers from Aurora’s current position and velocity.'}</p>
                        </>
                      }
                    >
                      <small>Station keeping</small>
                      <h2>
                        {s().local?.port.name} · {s().orbit?.host.name}
                      </h2>
                      <p>
                        Aurora follows the station. Select a different reference to see how fast they travel together.
                      </p>
                      <span>Orbital period {((s().orbit?.period ?? 0) / 3600).toFixed(2)} h · Engine burn 0 G</span>
                    </Show>
                  }
                >
                  {(unit) => (
                    <div class="sp-live">
                      <Show when={unit().orbit} fallback={<h2>{unit().name} · Free flight</h2>}>
                        {(orbit) => (
                          <>
                            <div class="sp-live-track">
                              <OrbitDiagram track={orbit()} />
                              <div>
                                <small>
                                  {unit().name} · {orbit().name} orbit
                                </small>
                                <h2>{Math.round(orbit().altitude).toLocaleString('en-US')} km</h2>
                                <span>
                                  {orbit().speed.toFixed(3)} km/s · {(orbit().period / 3600).toFixed(2)} h
                                </span>
                              </div>
                            </div>
                            <div class="sp-budget">
                              <div>
                                <small>Periapsis</small>
                                {Math.round(orbit().peri).toLocaleString('en-US')} km
                              </div>
                              <div>
                                <small>Apoapsis</small>
                                {Math.round(orbit().apo).toLocaleString('en-US')} km
                              </div>
                            </div>
                          </>
                        )}
                      </Show>
                      <div class="sp-budget">
                        <Show when={unit().spent !== undefined}>
                          <div>
                            <small>Burn Δv used</small>
                            {(1000 * unit().spent!).toFixed(1)} m/s
                          </div>
                        </Show>
                        <div>
                          <small>Δv left</small>
                          {(1000 * unit().remaining).toLocaleString('en-US', { maximumFractionDigits: 1 })} m/s
                        </div>
                      </div>
                    </div>
                  )}
                </Show>
                {math()}
              </div>
            }
          >
            {(data) => (
              <>
                <div class="sp-chartbar">
                  <div role="group" aria-label="Flight chart">
                    <For each={modes}>
                      {(key) => (
                        <button aria-pressed={mode() === key ? 'true' : 'false'} onClick={() => setMode(key)}>
                          {key}
                        </button>
                      )}
                    </For>
                  </div>
                  {math()}
                  <span class="sp-thrust">Burn {s().burn.toFixed(2)} G</span>
                </div>
                <div class="sp-caption">
                  <span>
                    {changes()
                      ? 'Velocity change vs ' + name(props.reference)
                      : mode() === 'Compare'
                        ? 'Relative speed by frame'
                        : 'Speed vs ' + name(props.reference)}
                  </span>
                  <span>
                    {afterFlight() ? 'At arrival' : canInspect() ? 'Drag to preview' : 'Time scaled by phase'}
                  </span>
                </div>
                <div class="sp-profile">
                  <div class="sp-stage-row">
                    <For each={data().phases}>
                      {(stage) => (
                        <span
                          data-stage={stage.name}
                          title={stage.name}
                          style={{ left: percent(stage.start), width: percent(stage.end - stage.start) }}
                          data-current={fraction() >= stage.start && fraction() < stage.end}
                        >
                          <b>{stage.name === 'Depart' ? 'Burn' : stage.name}</b>
                        </span>
                      )}
                    </For>
                  </div>
                  <div
                    class="sp-traces"
                    role={canInspect() ? 'slider' : 'img'}
                    aria-label={canInspect() ? 'Inspect flight profile' : 'Flight profile and burn by phase'}
                    tabindex={canInspect() ? 0 : undefined}
                    aria-valuemin={canInspect() ? 0 : undefined}
                    aria-valuemax={canInspect() ? 100 : undefined}
                    aria-valuenow={canInspect() ? Math.round(fraction() * 100) : undefined}
                    aria-valuetext={
                      canInspect()
                        ? (changes() ? 'Net change ' : 'Speed ') +
                          marker(changes() ? 'change' : props.reference).toFixed(2) +
                          ' km/s relative to ' +
                          name(props.reference) +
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
                      if (canInspect() && e.currentTarget.hasPointerCapture(e.pointerId))
                        inspect(e.currentTarget, e.clientX);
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
                        <For each={traces()}>
                          {(id) => {
                            const line = createMemo(() => paths(id));
                            return (
                              <>
                                <Show when={line().band}>
                                  <polygon points={line().band} fill={color(id)} fill-opacity=".23" />
                                </Show>
                                <path
                                  d={line().curve}
                                  stroke={color(id)}
                                  data-focus={changes() || props.reference === id}
                                  vector-effect="non-scaling-stroke"
                                  fill="none"
                                />
                              </>
                            );
                          }}
                        </For>
                      </svg>
                      <For each={traces()}>
                        {(id) => (
                          <i
                            class="sp-dot"
                            data-focus={changes() || props.reference === id}
                            style={{
                              left: percent(fraction()),
                              bottom: percent(marker(id) / scale()),
                              color: color(id),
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
                            <Show when={p.g > 0.1}>
                              <span>{Number(p.g.toFixed(2))} G</span>
                            </Show>
                          </div>
                        )}
                      </For>
                    </div>
                    <div class="sp-playhead" style={{ left: percent(fraction()) }} />
                  </div>
                </div>
                <div class="sp-budget" data-legend={changes()}>
                  <div style={{ '--key': color('change') }}>
                    <small>Net change</small>
                    <Speed value={marker('change')} />
                  </div>
                  <div style={{ '--key': color('spent') }}>
                    <small>Burn Δv used</small>
                    <Speed value={spent()} />
                  </div>
                  <div>
                    <small>Trip Δv left</small>
                    <Speed value={Math.max(0, course()!.deltaV - spent())} />
                  </div>
                </div>
              </>
            )}
          </Show>
          <div class="sp-foot">
            <Show
              when={course()}
              fallback={
                <span>
                  {props.live
                    ? 'The orbit shows where the current velocity leads if thrust stops now.'
                    : 'Plot a course to compare the burns.'}
                </span>
              }
            >
              <span>
                {shaded()
                  ? 'Shading spans all station orbital phases. The dot shows the exact value.'
                  : changes()
                    ? 'Net change includes direction and gravity. Burn Δv includes port thrust and both burns.'
                    : isPort(props.reference)
                      ? 'Each ripple tracks one station orbit. The orange strip shows thrust.'
                      : 'Net change compares velocity vectors since the trip began.'}
              </span>
            </Show>
            <Show when={!props.live}>
              <span>Tank Δv {availableDeltaV(s().fuel, course()?.mass ?? s().mass, course()?.drive).toFixed(1)} km/s</span>
            </Show>
          </div>
        </div>
      </div>
    </section>
  );
}
