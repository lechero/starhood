import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { FlightProfile } from './FlightProfile';
import { ArrivalPicker } from './ArrivalPicker';
import type { Body } from '~/lib/astro/types';
import { companion, MAX_NODES, type BurnPlan, type Maneuver } from '~/lib/flight/maneuvers';
import { lagrangePoint } from '~/lib/flight/lagrange';
import { norm, type Course, type Result, type TransferTimes } from '~/lib/flight/navigation';
import { engineAim } from '~/lib/flight/terminal';
import './maneuvers.css';

export interface EditorProps {
  origin?: string;
  target?: string;
  station: string;
  rating: number;
  course: Course;
  plan: BurnPlan;
  drive: number;
  timing?: TransferTimes;
  blocked: boolean;
  body: Body;
  mu: number;
  approach?: Course['approach'];
  inspect: (course: Course, elapsed: number) => () => void;
  /** Solve other plans for this flight ahead of time. */
  compare: (course: Course, plans: BurnPlan[], publish: (rows: (Result | undefined)[]) => void) => () => void;
  arrive: (approach?: Course['approach']) => void;
  tune: (drive: number, timing?: TransferTimes, plan?: BurnPlan) => void;
}

const solved = { orbit: 'Orbit solved', match: 'Orbit matched', sling: 'Flyby entry' };
const points = Array.from({ length: 8 }, (_, i) => i);
const rotation = (index: number) => index * Math.PI / 4;
const label = (body: string) => body === 'earth' ? 'Earth' : 'Moon';

function Departure(props: EditorProps) {
  const orbit = () => props.course.ports?.release;
  const start = () => props.course.schedule ? 'Slot' : 'Now';
  const wait = () => props.course.departure - props.course.samples[0].elapsed;
  const window = () => props.plan.window ?? props.course.window ?? 0;
  const choose = (window?: number) => props.tune(props.drive, props.timing, { ...props.plan, window });
  // The diagram is in the orbit plane. Put the current berth at twelve
  // o'clock and advance counterclockwise in the direction of local motion.
  const vector = createMemo(() => {
    const frame = orbit();
    if (!frame || props.blocked) return;
    const a = engineAim(props.course, 'release');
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
      <Show when={orbit()?.rate && !lagrangePoint(props.course.origin)} fallback={<span>{lagrangePoint(props.course.origin) ? 'Off the buoy, at any time' : 'From current position'}</span>}>
        <div class="uc-orbit-picker" role="group" aria-label={'Departure orbit · ' + start() + ' at top, counterclockwise'}>
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <circle cx="66" cy="66" r="48" stroke="#72767c" fill="none" stroke-dasharray="3 3" />
            <g transform={'rotate(' + (-45 * window()) + ' 66 66)'}>
              <path d="M66 18h-27l6 -4m-6 4 6 4" fill="none" stroke="#dedbd3" stroke-width="2" />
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
              aria-label={i ? 'Depart after ' + i + '/8 orbit' : props.course.schedule ? 'Depart at slot' : 'Depart now'} onClick={() => choose(i)}>
              <span>{i || start()}</span>
            </button>
          }</For>
        </div>
      </Show>
      <div class="uc-exit-info">
        <strong>{props.blocked ? 'Exit pending' : wait() > 0 ? 'Wait ' + duration(wait()) : 'Depart now'}</strong>
        <Show when={vector()} fallback={<span>{start()} at top</span>}>{v =>
          <span><i>Burn</i> {v().angle}° from <em>prograde</em></span>
        }</Show>
        <button aria-pressed={props.plan.window === undefined ? 'true' : 'false'} onClick={() => choose()}>
          <Glyph name="orbit" size={15} /> Auto exit
        </button>
      </div>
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

export function ManeuverEditor(props: EditorProps) {
  const [tab, select] = createSignal<'exit' | 'profile' | 'arrival' | number>('profile');
  let editor!: HTMLDivElement;
  // On a short screen the selected diagram comes first, above the tabs.
  createEffect(tab, (_, before) => { if (before !== undefined) editor.closest('.uc-course-body')?.scrollTo(0, 0); });
  const nodes = () => props.plan.nodes;
  const via = () => !!props.course.ports?.release?.rate && companion(props.course.origin, props.course.target);
  // A pass needs automatic injection. Remember manual timings for the return
  // to Direct, but never compare with a different payload, slot or burn plan.
  const key = createMemo(() => JSON.stringify([props.course.origin, props.course.target, props.course.slot,
    props.course.schedule, props.course.samples[0].elapsed, props.course.startFuel, props.course.mass,
    props.approach, props.drive, props.plan.window, props.plan.brake, nodes()]));
  const [direct, setDirect] = createSignal<{ key: string; fuel: number; timing?: TransferTimes; plan: BurnPlan }>();
  const reference = () => direct()?.key === key() ? direct() : undefined;
  const chooseRoute = (assist: boolean) => {
    if (assist === !!props.plan.assist) return;
    if (assist) {
      setDirect({ key: key(), fuel: props.course.fuelUsed, timing: props.timing, plan: props.plan });
    } else {
      const prior = reference();
      if (prior) return props.tune(props.drive, prior.timing, prior.plan);
    }
    const { nodes, window, brake } = props.plan;
    props.tune(props.drive, undefined, { nodes, window, brake, assist });
  };
  const index = () => Number(tab());
  const node = () => nodes()[index()];
  const update = (nodes: Maneuver[]) => props.tune(props.drive, props.timing, { ...props.plan, share: undefined, nodes });
  const edit = (change: Partial<Maneuver>) =>
    update(nodes().map((n, i) => i === index() ? { ...n, ...change } : n));
  const add = () => {
    const edges = [0, ...nodes().map(n => n.at), 1];
    let i = 0;
    for (let j = 1; j < edges.length - 1; j++)
      if (edges[j + 1] - edges[j] > edges[i + 1] - edges[i]) i = j;
    const next = [...nodes()];
    next.splice(i, 0, { at: Math.round(50 * (edges[i] + edges[i + 1])) / 100, seconds: 120, g: Math.min(.5, props.drive), angle: 0 });
    update(next);
    select(i);
  };
  const time = () => props.course.burns?.[index() + Number(!!props.course.flyby)]?.start;
  return (
    <div class="uc-maneuvers" ref={editor}>
      <div class="uc-burn-tabs" role="group" aria-label="Maneuver sequence">
        <button aria-pressed={tab() === 'profile' ? 'true' : 'false'} onClick={() => select('profile')}>Profile</button>
        <button aria-pressed={tab() === 'exit' ? 'true' : 'false'} onClick={() => select('exit')}>Exit</button>
        <button aria-pressed={tab() === 'arrival' ? 'true' : 'false'} onClick={() => select('arrival')}>Arrival</button>
        <For each={nodes()} keyed={false}>{(_, i) =>
          <button aria-pressed={tab() === i ? 'true' : 'false'} aria-label={'Edit burn ' + (i + 1)}
            onClick={() => select(i)}>{i + 1}</button>
        }</For>
        <Show when={nodes().length < MAX_NODES}>
          <button class="uc-node-add" aria-label="Add burn" onClick={add}>
            <Glyph name="plus" size={15} />{!nodes().length ? 'Burn' : ''}
          </button>
        </Show>
      </div>
      <Show when={(tab() === 'profile' || tab() === 'exit') && via()}>{body =>
        <div class="uc-assist-choice" role="group" aria-label="Departure route">
          <button aria-pressed={!props.plan.assist ? 'true' : 'false'} onClick={() => chooseRoute(false)}>
            <Glyph name="rocket" size={15} /> Direct
          </button>
          <button aria-pressed={props.plan.assist ? 'true' : 'false'} disabled={props.blocked && !props.plan.assist}
            aria-label={'Slingshot via ' + label(body())} onClick={() => chooseRoute(true)}>
            <i class="sd-planet" data-id={body()} /> Slingshot via {label(body())}
          </button>
          <Show when={!props.blocked && props.course.flyby}>{pass =>
            <div class="uc-pass" aria-live="polite">
              <span>{Math.round(pass().altitude).toLocaleString('en-US')} km · {pass().turn.toFixed(1)}° turn</span>
              <Show when={reference()} fallback={<b>Auto injection</b>}>{prior =>
                <b title="Fuel compared with the direct flight">{props.course.fuelUsed > prior().fuel ? '+' : '−'}
                  {(Math.abs(props.course.fuelUsed - prior().fuel) / 1000).toFixed(2)} t vs direct</b>
              }</Show>
            </div>
          }</Show>
        </div>
      }</Show>
      <FlightProfile {...props} compact={tab() !== 'profile'} expand={() => select('profile')} />
      <Show when={tab() !== 'profile'}>
        <Show when={node()} fallback={<Show when={tab() === 'arrival'} fallback={<Departure {...props} />}>
          <ArrivalPicker body={props.body} mu={props.mu} slot={props.course.slot} value={props.approach} change={props.arrive}/>
        </Show>}>{n =>
          <div class="uc-node">
            <div class="uc-node-head">
              <strong>Burn {index() + 1}</strong>
              <span>{!props.blocked && time() !== undefined ? 'T+' + duration(time()! - props.course.departure) : '—'}</span>
              <button onClick={() => { update(nodes().filter((_, i) => i !== index())); select('profile'); }}>Remove</button>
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
        <div class="uc-match"><span>✓ {props.approach ? solved[props.approach.kind] : 'Speed matched'}</span><b>{tab() === 'profile'
          ? 'Wait ' + duration(props.course.departure - props.course.samples[0].elapsed)
          : 'Brake ' + duration(props.course.arrival - props.course.brake)}</b></div>
      </Show>
    </div>
  );
}
