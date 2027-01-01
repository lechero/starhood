import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { stageInk } from '~/engine/course-stages';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { DriveLever } from './DriveLever';
import { G } from '~/lib/flight/controls';
import { availableDeltaV, burnDeltaV } from '~/lib/flight/fuel';
import { earthFrame, norm, type Course } from '~/lib/flight/navigation';
import { terminalTime } from '~/lib/flight/terminal';
import type { EditorProps } from './ManeuverEditor';
import { BurnShares } from './BurnShares';
import { automatic, boundaryLimit, byHand, moveBoundary, profileDrag, phaseNames, phaseShare, profileTimes, speedProfile, timeStep,
  type Phase, type Powered } from './burn-profile';
import { profileClock } from './profile-clock';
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
  const clock = createMemo(() => profileClock(props.course, share('burn'), share('brake')));
  const [cursor, setCursor] = createSignal<{ course: Course; time: number }>();
  const instant = createMemo(() => {
    const inspected = cursor();
    if (!inspected || props.blocked || inspected.course !== props.course) return;
    const { events, position, start } = clock();
    const t = inspected.time;
    const i = events.findLastIndex(event => event.time <= t + 1e-5);
    return { ...inspected, stage: events[i].name, percent: position(t) * 100, since: stamp(t - start),
      previous: events[t > events[i].time + .001 ? i : i - 1], next: events[i + 1] };
  });
  const seek = (time: number) => setCursor({ course: props.course, time });
  createEffect(instant, frame => frame && props.inspect(frame.course, frame.time));
  const edit = (phase: Phase) => { setCursor(undefined); select(phase); };
  const x = (speed: number) => 78 * speed / graph().peak;
  // Boost and correction arcs occupy the middle interval, but the ship
  // is under power then. Keep their times out of the free-coast readout.
  const arcs = () => props.course.burns ?? [];
  const powered = () => arcs().reduce((s, b) => s + (b.end - b.start), 0);
  const phaseTime = (key: Phase) => stamp(key === 'coast' ? Math.max(0, times().coast - powered()) : times()[key]);
  const powerLabel = () => props.course.flyby && arcs().length === 1 ? 'Boost' : arcs().length === 1 ? 'Burn' : 'Burns';
  const line = (key: Phase, arc?: { start: number; end: number }) => {
    const c = props.course;
    const from = key === 'burn' ? c.departure : key === 'brake' ? c.brake : c.cutoff;
    const to = key === 'burn' ? c.cutoff : key === 'brake' ? c.arrival : c.brake;
    const fixes = graph().lines[key];
    const section = arc ? fixes.filter(p => p.fraction >= (arc.start - from) / (to - from)
      && p.fraction <= (arc.end - from) / (to - from)) : fixes;
    return section.map(({ fraction, speed }, i) => {
      const along = clock().position(from + fraction * (to - from));
      const y = (1 - along - top(key)) / height(key);
      return (i ? 'L' : 'M') + x(speed).toFixed(2) + ' ' + (y * 100).toFixed(2);
    }).join('');
  };
  const readout = (phase: Phase) => {
    if (props.blocked) return '—';
    if (phase === 'coast') return powered() ? powerLabel() + ' ' + stamp(powered()) : graph().peak.toFixed(1) + ' km/s';
    return (norm(phase === 'burn' ? props.course.outbound : props.course.inbound) / G).toFixed(2) + ' G';
  };
  const timed = () => !automatic(props.plan, props.timing);
  const auto = () => props.tune(props.drive, undefined,
    { ...props.plan, burn: undefined, brake: undefined, duration: undefined, share: undefined });
  const locked = (phase: Phase) => !!props.plan.assist && phase !== 'brake';
  const minimum = (key: Powered) => terminalTime(props.course.portArcs, key === 'burn') + 1;
  const maximum = (key: Powered) => boundaryLimit(times(), key, !!props.timing, props.drive);
  function resize(key: Powered, seconds: number) {
    if (locked(key)) return;
    const next = moveBoundary(times(), key, Math.max(minimum(key), seconds), !!props.timing, props.drive);
    if (times()[key] === next[key]) return;
    if (props.timing) props.tune(props.drive, next, props.plan);
    else props.tune(props.drive, undefined, { ...byHand(props.plan, props.course), [key]: next[key] });
  }
  function change(direction: number) {
    const key = selected();
    if (locked(key)) return;
    const t = times();
    if (key !== 'coast') return resize(key, Math.round(t[key]) + direction * timeStep(t[key]));
    const total = t.burn + t.coast + t.brake;
    const requested = Math.max(600, Math.round(total * (1 - direction * .05)));
    if (props.timing) props.tune(props.drive, { ...t, coast: requested - t.burn - t.brake }, props.plan);
    else props.tune(props.drive, undefined, { ...byHand(props.plan, props.course), duration: requested });
  }

  let plot!: HTMLDivElement;
  const drag = profileDrag(edit);
  const brakeCost = () => props.course.deltaV - burnDeltaV(props.course, props.course.brake);
  const spare = () => availableDeltaV(props.course.startFuel, props.course.mass, props.course.drive) - props.course.deltaV;
  return (
    <div class="uc-profile" data-compact={props.compact}>
      {/* Between planets no tank holds enough to keep the engine on for a quarter of the way. */}
      <Show when={!props.compact && earthFrame(props.course)}><BurnShares {...props} /></Show>
      <div class="uc-trace" role="group" aria-label="Speed relative to arrival velocity. Read upwards. Short burns enlarged.">
        <div class="uc-trace-end">
          <i class="sd-planet" data-id={props.course.target} />
          <strong>{props.target ?? props.course.target}</strong><span>{props.station}</span>
          <Show when={instant()} fallback={
            <button aria-label="Auto timing" title="Restore automatic timing" disabled={!timed()} onClick={auto}>
              <Glyph name="reset" size={14} />Auto
            </button>}>
            <button class="uc-end-look" aria-label="Return to course overview" onClick={() => setCursor(undefined)}>
              <Glyph name="reset" size={14} />Overview
            </button>
          </Show>
        </div>
        <div class="uc-trace-plot" ref={plot}>
          <For each={phases}>{key =>
            <button class="uc-trace-phase" data-phase={key} aria-pressed={selected() === key ? 'true' : 'false'}
              data-thin={height(key) < .17}
              aria-label={phaseNames[key] + ' · ' + phaseTime(key) + ' · ' + readout(key)}
              style={{ top: top(key) * 100 + '%', height: height(key) * 100 + '%', '--ink': stageInk[key] }}
              onClick={() => { edit(key); props.expand(); }}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={line(key) + 'L0 0V100Z'} fill="currentColor" opacity=".14" />
                <path d={line(key)} fill="none" stroke="currentColor" stroke-width="2.2" vector-effect="non-scaling-stroke" />
                <Show when={key === 'coast'}>
                  <For each={arcs()}>{arc =>
                    <path d={line('coast', arc)} fill="none" stroke={stageInk.burn} stroke-width="2.6" vector-effect="non-scaling-stroke" />
                  }</For>
                </Show>
              </svg>
              <span>
                <strong>{phaseNames[key]}</strong>
                <b>{phaseTime(key)}</b>
                <span style={{ color: key === 'coast' && powered() ? stageInk.burn : undefined }}
                  title={key !== 'coast' ? 'Solved main drive acceleration' : powered()
                    ? 'Powered time between launch and braking' : 'Peak speed relative to arrival velocity'}>{readout(key)}</span>
              </span>
            </button>
          }</For>
          <div class="uc-journey" data-inspect={!!instant()} style={{ '--travel': (instant()?.percent ?? 0) + '%' }}>
            <span>100%</span>
            <div class="uc-journey-line" aria-hidden="true">
              <For each={clock().events}>{event =>
                <i style={{ bottom: clock().position(event.time) * 100 + '%' }} />
              }</For>
              <b><Glyph name="up" size={14} /></b>
            </div>
            <span>0%</span>
            <input type="range" min="0" max="100" step="0.1" value={instant()?.percent ?? 0}
              aria-label="Journey preview" aria-orientation="vertical" disabled={props.blocked}
              aria-valuetext={instant() ? Math.round(instant()!.percent) + '% · ' + instant()!.stage + ' · ' + instant()!.since : '0% · Departure'}
              title="Drag up to preview the flight" onInput={e => seek(clock().elapsed(e.currentTarget.valueAsNumber / 100))}
              onPointerDown={() => { if (!instant() && !props.blocked) seek(clock().start); }}
              onKeyDown={e => {
                if (e.key === 'Escape') { e.stopPropagation(); setCursor(undefined); }
                if (['Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.stopPropagation();
              }} />
          </div>
          <Show when={instant()}>{frame =>
            <div class="uc-journey-cursor" style={{ bottom: frame().percent + '%' }} />
          }</Show>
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
              onFocus={() => edit(key)}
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
          <Show when={instant()} fallback={
            <Show when={!locked(selected())} fallback={
              <button class="uc-pass-jump" disabled={props.blocked || !props.course.flyby} aria-label="Preview gravity assist"
                onClick={() => seek(props.course.flyby!.closest)}><Glyph name="orbit" size={15} />Preview pass</button>
            }>
              <button aria-label={selected() === 'coast' ? 'Slower flight' : 'Shorten ' + phaseNames[selected()]}
                title={selected() === 'coast' ? 'Slower · 5% more flight time' : 'Shorten ' + phaseNames[selected()]}
                onClick={() => change(-1)}><Glyph name={selected() === 'coast' ? 'slower' : 'minus'} size={17} /></button>
              <em>{selected() === 'coast' ? 'Flight ±5%' : (selected() === 'brake' ? 'Brake' : 'Burn') + ' ±' + stamp(timeStep(times()[selected()]))}</em>
              <button aria-label={selected() === 'coast' ? 'Faster flight' : 'Lengthen ' + phaseNames[selected()]}
                title={selected() === 'coast' ? 'Faster · 5% less flight time' : 'Lengthen ' + phaseNames[selected()]}
                onClick={() => change(1)}><Glyph name={selected() === 'coast' ? 'faster' : 'plus'} size={17} /></button>
            </Show>
          }>{frame => <>
            <button aria-label="Previous flight stage" disabled={!frame().previous} onClick={() => seek(frame().previous.time)}>
              <Glyph name="left" size={16} />
            </button>
            <em class="uc-peek-time">{Math.round(frame().percent)}% · {frame().stage}<br />T+{frame().since}</em>
            <button aria-label="Next flight stage" disabled={!frame().next} onClick={() => seek(frame().next.time)}>
              <Glyph name="right" size={16} />
            </button>
          </>}</Show>
        </div>
      </div>
      <Show when={!props.compact}>
        <DriveLever drive={props.drive} rating={props.rating} limited={timed() && props.plan.share === undefined}
          change={g => props.tune(g, props.timing, props.plan)} />
        <Show when={selected() === 'brake' && !props.blocked}>
          <div class="uc-trace-reserve">Δv to brake <b>{brakeCost().toFixed(1)} km/s</b> Reserve <b>{spare().toFixed(1)} km/s</b></div>
        </Show>
      </Show>
    </div>
  );
}
