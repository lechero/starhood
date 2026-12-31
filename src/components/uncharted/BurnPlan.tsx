import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { DriveLever } from './DriveLever';
import type { BurnPlan as Maneuvers } from '~/lib/flight/maneuvers';
import { transferTimes } from '~/lib/flight/navigation';
import { PATROLLED_AU } from '~/lib/uncharted/raiders';
import { exposedSeconds, thermalProfile } from '~/lib/uncharted/thermal';
import type { Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { ManeuverEditor } from './ManeuverEditor';
import { speedProfile, type Phase } from './burn-profile';

const phases = [
  { key: 'burn', label: 'Burn' },
  { key: 'coast', label: 'Coast' },
  { key: 'brake', label: 'Brake' },
] as const;
const parts = [
  { label: 'days', unit: 'd', seconds: 86400, max: 3650 },
  { label: 'hours', unit: 'h', seconds: 3600, max: 23 },
  { label: 'minutes', unit: 'm', seconds: 60, max: 59 },
  { label: 'seconds', unit: 's', seconds: 1, max: 59 },
];

export function BurnPlan(props: { deck: DeckFrame; origin?: string; target?: string; station: string }) {
  const status = () => props.deck.status();
  const nav = () => props.deck.session().nav;
  const course = createMemo(() => status().course!);
  const graph = createMemo(() => {
    const { lines, peak } = speedProfile(course());
    return phases.map(({ key }) => lines[key].map(({ fraction, speed }, i) =>
      (i ? 'L' : 'M') + (100 * fraction) + ' ' + (26 - 23 * speed / peak).toFixed(2)).join(''));
  });
  const rating = createMemo(() => sheet(props.deck.played() as Game).drives.at(-1)!);
  const heat = createMemo(() => thermalProfile(course(), rating()));
  const exposed = createMemo(() => exposedSeconds(course(), heat().visible, PATROLLED_AU));
  const timing = createMemo(() => status().tuning?.timing ?? transferTimes(course()));
  const drive = () => status().tuning?.drive ?? course().drive;
  const manual = () => status().tuning ? !!status().tuning?.timing : status().manualBurns;
  const [selected, select] = createSignal<Phase>();
  const interval = () => Math.round(timing()[selected()!]);
  const change = (seconds: number) => {
    const key = selected();
    if (!key || seconds === interval()) return;
    nav().tune(drive(), { ...timing(), [key]: seconds });
  };
  const increment = () => selected() === 'coast' ? (interval() >= 86400 ? 21600 : 1800) : (interval() >= 1800 ? 300 : 60);
  const digit = (part: typeof parts[number]) =>
    Math.floor(interval() / part.seconds) % (part.max + 1);
  const invalid = () => !!status().tuning?.error;
  const plan = () => status().tuning ? status().tuning?.plan : course().plan;
  // Opening the editor mustn't ask the solver for a different orbit exit.
  // Only submit a maneuver plan once a pilot actually edits one.
  const empty: Maneuvers = { nodes: [] };
  const [simple, setSimple] = createSignal(false);
  const editor = () => plan() ?? (simple() ? undefined : empty);
  const gravity = () => props.deck.session().ship.gravity;
  const target = () => gravity().layout.indexOf(course().target);
  const toggle = () => {
    select(undefined);
    setSimple(!!editor());
    if (plan()) nav().tune(drive(), manual() ? timing() : undefined);
  };
  return (
    <div class="uc-burn-plan" aria-label="Flight profile" role="group">
      <Show when={editor()}>{p =>
        <ManeuverEditor course={course()} plan={p()} drive={drive()} timing={manual() ? timing() : undefined}
          body={gravity().layout.nodes[target()].body} mu={gravity().mu[target()]}
          approach={status().tuning ? status().tuning?.approach : course().approach}
          arrive={a => nav().tune(drive(), manual() ? timing() : undefined, plan(), a ?? null)}
          origin={props.origin} target={props.target} station={props.station} rating={rating()} inspect={props.deck.inspectMoment}
          compare={(leg, plans, publish) => nav().compare(leg, plans, publish)}
          blocked={invalid() || status().solvingBurns} tune={(g, times, next) => nav().tune(g, times, next === empty ? undefined : next)} />
      }</Show>
      <Show when={!editor()}>
      <Show when={course().approach}>
        <div class="uc-match"><span>{props.station}</span><button class="uc-mode" onClick={() =>
          nav().tune(drive(), manual() ? timing() : undefined, undefined, null)}>Match station</button></div>
      </Show>
      <div class="uc-phases" aria-label="Edit flight times" role="group">
        <For each={phases}>{(phase, i) =>
          <button data-phase={phase.key} aria-expanded={selected() === phase.key ? 'true' : 'false'}
            aria-label={'Edit ' + phase.key + ' duration · ' + duration(timing()[phase.key])}
            onClick={() => select(selected() === phase.key ? undefined : phase.key)}>
            <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
              <path d={graph()[i()] + 'L100 28H0Z'} fill="currentColor" opacity=".12" />
              <path d={graph()[i()]} fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
            </svg>
            <span>{phase.label}<Glyph name="down" size={11} /></span>
            <b>{duration(timing()[phase.key])}</b>
          </button>
        }</For>
      </div>
      <Show when={selected()}>
        <div class="uc-time-edit">
          <button aria-label={'Shorten ' + selected() + ' by ' + duration(increment())}
            disabled={interval() <= increment()} onClick={() => change(interval() - increment())}><Glyph name="minus" /></button>
          <For each={parts}>{part =>
            <label>
              <input type="number" min="0" max={part.max} inputmode="numeric" value={digit(part)}
                aria-label={selected() + ' ' + part.label} onFocus={e => e.currentTarget.select()}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onChange={e => {
                  const el = e.currentTarget;
                  if (el.validity.valid && Number.isInteger(el.valueAsNumber))
                    change(interval() + (el.valueAsNumber - digit(part)) * part.seconds);
                  else el.value = String(digit(part));
                }} />
              <span>{part.unit}</span>
            </label>
          }</For>
          <button aria-label={'Lengthen ' + selected() + ' by ' + duration(increment())}
            onClick={() => change(interval() + increment())}><Glyph name="plus" /></button>
        </div>
      </Show>
      <DriveLever drive={drive()} rating={rating()} limited={!!manual()}
        change={g => nav().tune(g, manual() ? timing() : undefined)} />
      </Show>
      <Show when={!status().solvingBurns && !invalid()}>
        <Show when={course().drive < 1}>
          <div class="uc-exposure" data-risk={exposed() > 0}
            title="A sustained hot drive is easier to track beyond the 1.9 AU patrol line.">
            <Glyph name="flame" size={14} />
            <strong>IR {duration(heat().visibleSeconds)}</strong>
            <span>{exposed() > 0 ? duration(exposed()) + ' exposed' : 'No raid exposure'}</span>
          </div>
        </Show>
        <div class="uc-burn-cost" data-boost={heat().boost}>
          <span title="Peak heat and infrared visibility">
            <Glyph name="flame" size={15} />
            <i class="uc-heat" aria-hidden="true">
              <For each={[0, 0.5, 1.05, 2, 4, 8]}>{threshold => <i data-lit={heat().peak > threshold} />}</For>
            </i>
            {heat().boost ? 'Boost · ' : ''}{heat().signature} IR
          </span>
          <b>{(course().fuelUsed / 1000).toFixed(2)} t used</b>
          <button class="uc-mode" onClick={toggle} title={plan() ? 'Clear maneuvers and switch to simple timing' : undefined}>
            <Glyph name="orbit" size={14} />{editor() ? 'Simple' : 'Advanced'}
          </button>
        </div>
      </Show>
      <Show when={!editor() && (selected() || manual())}>
        <div class="uc-burn-note">
          <span>{invalid() || status().solvingBurns ? 'Chart shows last valid flight' :
            (manual() ? 'G limit · ' : '') + heat().out.toFixed(2) + ' G out · ' + heat().into.toFixed(2) + ' G braking'}</span>
          <button onClick={() => nav().tune(drive())}><Glyph name="reset" size={13} />Auto</button>
        </div>
      </Show>
    </div>
  );
}
