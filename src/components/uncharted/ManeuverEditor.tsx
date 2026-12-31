import { For, Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { DRIVE_SETTINGS, G } from '~/lib/flight/controls';
import { availableDeltaV, burnDeltaV } from '~/lib/flight/fuel';
import { companion, MAX_NODES, type BurnPlan, type Maneuver } from '~/lib/flight/maneuvers';
import { norm, type Course, type TransferTimes } from '~/lib/flight/navigation';
import './maneuvers.css';

interface EditorProps {
  course: Course;
  plan: BurnPlan;
  drive: number;
  timing?: TransferTimes;
  blocked: boolean;
  tune: (drive: number, timing?: TransferTimes, plan?: BurnPlan) => void;
}

const points = Array.from({ length: 8 }, (_, i) => i);
const rotation = (index: number) => index * Math.PI / 4;
const label = (body: string) => body === 'earth' ? 'Earth' : 'Moon';

function Departure(props: EditorProps) {
  const orbit = () => props.course.ports?.release;
  const wait = () => props.course.departure - props.course.samples[0].elapsed;
  const window = () => props.plan.window ?? props.course.window ?? 0;
  const via = () => companion(props.course.origin, props.course.target);
  const flyby = () => !props.blocked && props.course.flyby;
  const choose = (window?: number) => props.tune(props.drive, props.timing, { ...props.plan, window });
  // The diagram is in the orbit plane. Put the current berth at twelve
  // o'clock and advance counterclockwise in the direction of local motion.
  const vector = createMemo(() => {
    const frame = orbit();
    if (!frame || props.blocked) return;
    const a = props.course.outbound;
    const project = (v: number[]) => a.reduce((sum, x, i) => sum + x * v[i], 0) / norm(a);
    const along = project(frame.tangent);
    const radial = project(frame.radial);
    return {
      angle: Math.round(Math.acos(Math.max(-1, Math.min(1, along))) * 180 / Math.PI),
      bearing: -45 * window() - Math.atan2(along, radial) * 180 / Math.PI,
    };
  });
  return (
    <div class="uc-exit">
      <Show when={orbit()?.rate} fallback={<span>From current position</span>}>
        <div class="uc-orbit-picker" role="group" aria-label="Departure orbit · now at top, counterclockwise">
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <circle cx="66" cy="66" r="48" stroke="#597998" fill="none" stroke-dasharray="3 3" />
            <g transform={'rotate(' + (-45 * window()) + ' 66 66)'}>
              <path d="M66 18h-27l6 -4m-6 4 6 4" fill="none" stroke="#87edff" stroke-width="2" />
            </g>
            <Show when={vector()}>{v =>
              <path transform={'rotate(' + v().bearing + ' 66 66)'} d="M66 43V26m-5 6 5-6 5 6"
                stroke="#ffbf70" stroke-width="2.5" stroke-linecap="round" fill="none" />
            }</Show>
          </svg>
          <i class="sd-planet" data-id={props.course.origin} />
          <For each={points}>{i =>
            <button aria-pressed={i === window() ? 'true' : 'false'}
              style={{ left: (66 - 48 * Math.sin(rotation(i))) + 'px', top: (66 - 48 * Math.cos(rotation(i))) + 'px' }}
              aria-label={i ? 'Depart after ' + i + '/8 orbit' : 'Depart now'} onClick={() => choose(i)}>
              <span>{i || 'Now'}</span>
            </button>
          }</For>
        </div>
      </Show>
      <div class="uc-exit-info">
        <strong>{props.blocked ? 'Exit pending' : wait() > 0 ? 'Wait ' + duration(wait()) : 'Depart now'}</strong>
        <Show when={vector()} fallback={<span>Top point is now</span>}>{v =>
          <span><i>Burn</i> {v().angle}° from <em>prograde</em></span>
        }</Show>
        <button aria-pressed={props.plan.window === undefined ? 'true' : 'false'} onClick={() => choose()}>
          <Glyph name="orbit" size={15} /> Auto exit
        </button>
        <Show when={via() && !!orbit()?.rate}>
          <button aria-pressed={props.plan.assist ? 'true' : 'false'}
            onClick={() => props.tune(props.drive, undefined, { ...props.plan, assist: !props.plan.assist })}>
            {props.plan.assist ? 'Direct instead' : 'Swing by ' + label(via()!)}
          </button>
        </Show>
      </div>
      <Show when={flyby()}>{pass =>
        <div class="uc-pass">{label(pass().body)} · {Math.round(pass().altitude).toLocaleString('en-US')} km altitude
          <b>{pass().turn.toFixed(2)}° turn</b></div>
      }</Show>
    </div>
  );
}

function Slider(props: { label: string; value: number; readout: string; min: number; max: number; step: number;
  set: (n: number) => void }) {
  return (
    <label class="uc-burn-slider">
      <span>{props.label}</span>
      <input type="range" min={props.min} max={props.max} step={props.step} value={props.value}
        aria-label={props.label} aria-valuetext={props.readout} onInput={e => props.set(e.currentTarget.valueAsNumber)} />
      <b>{props.readout}</b>
    </label>
  );
}

function Capture(props: EditorProps) {
  const needed = () => props.course.deltaV - burnDeltaV(props.course, props.course.brake);
  const spare = () => availableDeltaV(props.course.startFuel, props.course.mass) - props.course.deltaV;
  const seconds = () => props.timing?.brake ?? props.plan.brake ?? props.course.arrival - props.course.brake;
  const change = (brake: number) => props.timing
    ? props.tune(props.drive, { ...props.timing, brake }, props.plan)
    : props.tune(props.drive, undefined, { ...props.plan, brake });
  return (
    <div class="uc-capture">
      <div class="uc-thrust" role="group" aria-label="Drive limit">
        <For each={DRIVE_SETTINGS}>{g =>
          <button aria-pressed={g === props.drive ? 'true' : 'false'}
            onClick={() => props.tune(g, props.timing, props.plan)}>{g} G</button>
        }</For>
      </div>
      <Slider label="Brake time" min={240} max={14400} step={60} value={seconds()}
        readout={duration(seconds())} set={change} />
      <div>Braking Δv <b>{props.blocked ? '—' : needed().toFixed(2) + ' km/s'}</b></div>
      <div>Reserve after docking <b>{props.blocked ? '—' : spare().toFixed(2) + ' km/s'}</b></div>
      <div><span>{props.blocked ? 'Unconfirmed' : (norm(props.course.inbound) / G).toFixed(2) + ' G braking'}</span>
        <button aria-pressed={props.timing || props.plan.brake ? 'false' : 'true'}
          onClick={() => props.tune(props.drive, undefined, { ...props.plan, brake: undefined })}>Auto timing</button></div>
    </div>
  );
}

export function ManeuverEditor(props: EditorProps) {
  const [tab, select] = createSignal<'exit' | 'brake' | number>('exit');
  const nodes = () => props.plan.nodes;
  const index = () => Number(tab());
  const node = () => nodes()[index()];
  const update = (nodes: Maneuver[]) => props.tune(props.drive, props.timing, { ...props.plan, nodes });
  const edit = (change: Partial<Maneuver>) =>
    update(nodes().map((n, i) => i === index() ? { ...n, ...change } : n));
  const add = () => {
    const edges = [0, ...nodes().map(n => n.at), 1];
    let i = 0;
    for (let j = 1; j < edges.length - 1; j++)
      if (edges[j + 1] - edges[j] > edges[i + 1] - edges[i]) i = j;
    const next = [...nodes()];
    next.splice(i, 0, { at: Math.round(50 * (edges[i] + edges[i + 1])) / 100, seconds: 120, g: 0.5, angle: 0 });
    update(next);
    select(i);
  };
  const time = () => props.course.burns?.[index() + Number(!!props.course.flyby)]?.start;
  return (
    <div class="uc-maneuvers">
      <div class="uc-burn-tabs" role="group" aria-label="Maneuver sequence">
        <button aria-pressed={tab() === 'exit' ? 'true' : 'false'} onClick={() => select('exit')}>Exit</button>
        <For each={nodes()} keyed={false}>{(_, i) =>
          <button aria-pressed={tab() === i ? 'true' : 'false'} aria-label={'Edit burn ' + (i + 1)}
            onClick={() => select(i)}>{i + 1}</button>
        }</For>
        <Show when={nodes().length < MAX_NODES}>
          <button class="uc-node-add" aria-label="Add burn" onClick={add}>
            <Glyph name="plus" size={15} />{!nodes().length ? 'Burn' : ''}
          </button>
        </Show>
        <button aria-pressed={tab() === 'brake' ? 'true' : 'false'} onClick={() => select('brake')}>Brake</button>
      </div>
      <Show when={tab() !== 'brake'} fallback={<Capture {...props} />}>
        <Show when={node()} fallback={<Departure {...props} />}>{n =>
          <div class="uc-node">
            <div class="uc-node-head">
              <strong>Burn {index() + 1}</strong>
              <span>{!props.blocked && time() !== undefined ? 'T+' + duration(time()! - props.course.departure) : '—'}</span>
              <button onClick={() => { update(nodes().filter((_, i) => i !== index())); select('exit'); }}>Remove</button>
            </div>
            <Slider label="Position" min={Math.round(100 * (nodes()[index() - 1]?.at ?? 0)) + 1}
              max={Math.round(100 * (nodes()[index() + 1]?.at ?? 1)) - 1} step={1} value={Math.round(n().at * 100)}
              readout={Math.round(n().at * 100) + '%'} set={x => edit({ at: x / 100 })} />
            <Slider label="Duration" min={10} max={1200} step={10} value={n().seconds}
              readout={duration(n().seconds)} set={seconds => edit({ seconds })} />
            <Slider label="Thrust" min={0.05} max={props.drive} step={0.05} value={n().g}
              readout={n().g.toFixed(2) + ' G'} set={g => edit({ g })} />
            <Slider label="Off course" min={-180} max={180} step={5} value={n().angle}
              readout={n().angle === 0 ? 'Along' : Math.abs(n().angle) === 180 ? 'Reverse' : n().angle + '°'}
              set={angle => edit({ angle })} />
          </div>
        }</Show>
      </Show>
      <Show when={!props.blocked}>
        <div class="uc-match"><span>✓ Speed matched</span><b>Brake {duration(props.course.arrival - props.course.brake)}</b></div>
      </Show>
    </div>
  );
}
