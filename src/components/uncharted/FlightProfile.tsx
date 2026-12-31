import { For, Show, createMemo, createSignal } from 'solid-js';
import { stageInk } from '~/engine/course-stages';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { DRIVE_SETTINGS, G } from '~/lib/flight/controls';
import { availableDeltaV, burnDeltaV } from '~/lib/flight/fuel';
import { norm } from '~/lib/flight/navigation';
import { terminalTime } from '~/lib/flight/terminal';
import type { EditorProps } from './ManeuverEditor';
import { boundaryLimit, moveBoundary, profileDrag, phaseNames, phaseShare, profileTimes, speedProfile, timeStep,
  type Phase, type Powered } from './burn-profile';
import './flight-profile.css';

const phases = ['brake', 'coast', 'burn'] as const;
const grips = ['brake', 'burn'] as const;
const stamp = (s: number) => duration(s).replace(/ 0[smh]$/, '');

export function FlightProfile(props: EditorProps & { compact: boolean; expand: () => void }) {
  const [selected, select] = createSignal<Phase>('burn');
  const times = createMemo(() => profileTimes(props.course, props.plan, props.timing));
  const graph = createMemo(() => speedProfile(props.course));
  const share = (key: Powered) => phaseShare(props.course, key, times()[key]);
  const top = (key: Phase) => key === 'brake' ? 0 : key === 'burn' ? 1 - share('burn') : share('brake');
  const height = (key: Phase) => key === 'coast' ? 1 - share('burn') - share('brake') : share(key);
  const x = (speed: number) => 78 * speed / graph().peak;
  const line = (key: Phase) => graph().lines[key].map(({ fraction, speed }, i) =>
    (i ? 'L' : 'M') + x(speed).toFixed(2) + ' ' + ((1 - fraction) * 100).toFixed(2)).join('');
  const readout = (phase: Phase) => {
    if (props.blocked) return '—';
    if (phase === 'coast') return graph().peak.toFixed(1) + ' km/s';
    return (norm(phase === 'burn' ? props.course.outbound : props.course.inbound) / G).toFixed(2) + ' G';
  };
  const automatic = () => !props.timing && !props.plan.burn && !props.plan.brake && !props.plan.duration;
  const auto = () => props.tune(props.drive, undefined, { ...props.plan, burn: undefined, brake: undefined, duration: undefined });
  const locked = (phase: Phase) => !!props.plan.assist && phase !== 'brake';
  const minimum = (key: Powered) => terminalTime(props.course.portArcs, key === 'burn') + 1;
  const maximum = (key: Powered) => boundaryLimit(times(), key, !!props.timing);
  function resize(key: Powered, seconds: number) {
    if (locked(key)) return;
    const next = moveBoundary(times(), key, Math.max(minimum(key), seconds), !!props.timing);
    if (times()[key] === next[key]) return;
    if (props.timing) props.tune(props.drive, next, props.plan);
    else props.tune(props.drive, undefined, { ...props.plan, [key]: next[key] });
  }
  function change(direction: number) {
    const key = selected();
    if (locked(key)) return;
    const t = times();
    if (key !== 'coast') return resize(key, Math.round(t[key]) + direction * timeStep(t[key]));
    const total = t.burn + t.coast + t.brake;
    const requested = Math.max(600, Math.round(total * (1 - direction * .05)));
    if (props.timing) props.tune(props.drive, { ...t, coast: requested - t.burn - t.brake }, props.plan);
    else props.tune(props.drive, undefined, { ...props.plan, duration: requested });
  }

  let plot!: HTMLDivElement;
  const drag = profileDrag(select);
  const brakeCost = () => props.course.deltaV - burnDeltaV(props.course, props.course.brake);
  const spare = () => availableDeltaV(props.course.startFuel, props.course.mass) - props.course.deltaV;
  return (
    <div class="uc-profile" data-compact={props.compact}>
      <div class="uc-trace" role="group" aria-label="Speed relative to arrival velocity. Read upwards. Short burns enlarged.">
        <div class="uc-trace-end">
          <i class="sd-planet" data-id={props.course.target} />
          <strong>{props.target ?? props.course.target}</strong><span>{props.station}</span>
          <button aria-label="Auto timing" title="Restore automatic timing" disabled={automatic()} onClick={auto}>
            <Glyph name="reset" size={14} />Auto
          </button>
        </div>
        <div class="uc-trace-plot" ref={plot}>
          <For each={phases}>{key =>
            <button class="uc-trace-phase" data-phase={key} aria-pressed={selected() === key ? 'true' : 'false'}
              aria-label={phaseNames[key] + ' · ' + stamp(times()[key]) + ' · ' + readout(key)}
              style={{ top: top(key) * 100 + '%', height: height(key) * 100 + '%', '--ink': stageInk[key] }}
              onClick={() => { select(key); props.expand(); }}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={line(key) + 'L0 0V100Z'} fill="currentColor" opacity=".14" />
                <path d={line(key)} fill="none" stroke="currentColor" stroke-width="2.2" vector-effect="non-scaling-stroke" />
              </svg>
              <span>
                <strong>{phaseNames[key]}{key === 'coast' && props.course.burns?.length ? ' +' + props.course.burns.length : ''}</strong>
                <b>{stamp(times()[key])}</b>
                <span title={key === 'coast' ? 'Peak speed relative to arrival velocity' : 'Solved main drive acceleration'}>{readout(key)}</span>
              </span>
            </button>
          }</For>
          <div class="uc-trace-axis" aria-hidden="true"><Glyph name="up" size={16} /></div>
          <For each={grips}>{key =>
            <button type="button" class="uc-trace-grip" role="slider" aria-orientation="vertical"
              aria-valuenow={Math.round(times()[key])} aria-valuetext={duration(times()[key])}
              aria-valuemin={minimum(key)} aria-valuemax={maximum(key)} disabled={locked(key)}
              aria-label={phaseNames[key] + ' duration'} title={key === 'burn' ? 'Drag up to burn longer' : 'Drag down to brake earlier'}
              style={{ top: (key === 'burn' ? 1 - share(key) : share(key)) * 100 + '%',
                '--speed': x(graph().lines.coast[key === 'burn' ? 0 : graph().lines.coast.length - 1].speed) / 100,
                '--ink': stageInk[key] }}
              onPointerDown={e => drag.start(e, key, times()[key], plot.clientHeight)} onPointerMove={e => drag.move(e, resize)}
              onPointerUp={drag.release} onPointerCancel={drag.release} onLostPointerCapture={drag.release}
              onFocus={() => select(key)}
              onKeyDown={e => {
                if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                e.preventDefault();
                e.stopPropagation();
                const up = e.key === 'ArrowRight' || e.key === (key === 'burn' ? 'ArrowUp' : 'ArrowDown');
                resize(key, Math.round(times()[key]) + (up ? 1 : -1) * timeStep(times()[key]));
              }}>
              <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 8 4-4 4 4M6 12l4 4 4-4" /></svg></span>
            </button>
          }</For>
        </div>
        <div class="uc-trace-end uc-profile-tools" style={{ '--ink': stageInk[selected()] }}>
          <i class="sd-planet" data-id={props.course.origin} />
          <strong>{props.origin ?? props.course.origin}</strong>
          <Show when={!locked(selected())} fallback={<em>Flyby · Auto timing<br />Choose Direct in Exit to edit</em>}>
            <button aria-label={selected() === 'coast' ? 'Slower flight' : 'Shorten ' + phaseNames[selected()]}
              title={selected() === 'coast' ? 'Slower · 5% more flight time' : 'Shorten ' + phaseNames[selected()]}
              onClick={() => change(-1)}><Glyph name={selected() === 'coast' ? 'slower' : 'minus'} size={17} /></button>
            <em>{selected() === 'coast' ? 'Flight ±5%' : (selected() === 'brake' ? 'Brake' : 'Burn') + ' ±' + stamp(timeStep(times()[selected()]))}</em>
            <button aria-label={selected() === 'coast' ? 'Faster flight' : 'Lengthen ' + phaseNames[selected()]}
              title={selected() === 'coast' ? 'Faster · 5% less flight time' : 'Lengthen ' + phaseNames[selected()]}
              onClick={() => change(1)}><Glyph name={selected() === 'coast' ? 'faster' : 'plus'} size={17} /></button>
          </Show>
        </div>
      </div>
      <Show when={!props.compact}>
        <div class="uc-thrust" role="group" aria-label="Drive limit">
          <For each={DRIVE_SETTINGS}>{g =>
            <button aria-pressed={g === props.drive ? 'true' : 'false'} data-boost={g > props.rating}
              onClick={() => props.tune(g, props.timing, props.plan)}>{g} G</button>
          }</For>
        </div>
        <Show when={selected() === 'brake' && !props.blocked}>
          <div class="uc-trace-reserve">Δv to brake <b>{brakeCost().toFixed(1)} km/s</b> Reserve <b>{spare().toFixed(1)} km/s</b></div>
        </Show>
      </Show>
    </div>
  );
}
