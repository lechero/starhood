import { For, createEffect, createMemo, createSignal } from 'solid-js';
import { duration } from '~/lib/astro/format';
import { fuelFor } from '~/lib/flight/fuel';
import { type Result, type Course, transferTimes } from '~/lib/flight/navigation';
import type { EditorProps } from './ManeuverEditor';
import { automatic, sharePlan } from './burn-profile';
import './burn-shares.css';

const choices = [
  { share: undefined, label: 'Auto', says: 'Automatic burns' },
  { share: 0.25, label: '¼', says: 'Engine on a quarter of the way' },
  { share: 0.5, label: '½', says: 'Engine on half of the way' },
  { share: 0.75, label: '¾', says: 'Engine on three quarters of the way' },
  { share: 1, label: '50/50', says: 'Burn half the way, brake the other half' },
] as const;
const tonnes = (kg: number) => (kg / 1000).toFixed(kg < 9950 ? 1 : 0) + ' t';
const short = (seconds: number) => duration(seconds).split(' ').slice(0, 2).join(' ');

/** How long to keep the engine on. Every choice shows what it costs before
 * it is made: the workers fly them all while the pilot reads. */
export function BurnShares(props: EditorProps) {
  const [found, setFound] = createSignal<{ key: string; rows: (Result | undefined)[] }>({ key: '', rows: [] });
  // The five flights depend on where she starts and what she carries, never on
  // which of them is on the chart.
  const question = createMemo(() => {
    const c = props.course;
    return JSON.stringify([
      c.origin,
      c.target,
      c.slot,
      c.samples[0].elapsed,
      c.schedule?.delay,
      c.startFuel,
      c.mass,
      c.approach,
      c.drive,
      props.plan.window,
    ]);
  });
  // Answers to an older question are never shown, not even for a frame.
  const rows = () => (found().key === question() ? found().rows : []);
  const latest = { course: undefined as Course | undefined };
  createEffect(
    () => props.course,
    (course) => {
      latest.course = course;
    },
  );
  createEffect(
    () => ({ key: question(), window: props.plan.window, compare: props.compare }),
    ({ key, window, compare }) =>
      compare(
        latest.course!,
        choices.map((c) => sharePlan(window, c.share)),
        (rows) => {
          setFound({ key, rows });
        },
      ),
  );
  const chosen = (share?: number) =>
    share === undefined
      ? automatic(props.plan, props.timing) && !props.plan.assist && !props.plan.nodes.length
      : props.plan.share === share;
  const bars = (row: Result | undefined, share?: number) => {
    if (row && 'course' in row) {
      const t = transferTimes(row.course),
        all = t.burn + t.coast + t.brake;
      return [t.burn / all, t.brake / all];
    }
    return [(share ?? 0.08) / 2, (share ?? 0.08) / 2];
  };
  return (
    <div class="uc-shares" role="group" aria-label="Engine on">
      <For each={choices}>
        {(choice, i) => {
          const row = () => rows()[i()];
          const course = () => {
            const r = row();
            return r && 'course' in r ? r.course : undefined;
          };
          const problem = () => {
            const r = row();
            return r && 'error' in r ? r : undefined;
          };
          const time = () =>
            course()
              ? short(course()!.arrival - course()!.departure)
              : problem()
                ? problem()!.needed
                  ? 'Low fuel'
                  : 'No path'
                : '···';
          const cost = () =>
            course()
              ? tonnes(course()!.fuelUsed)
              : problem()?.needed
                ? 'need ' + tonnes(Math.ceil(fuelFor(problem()!.needed!, props.course.mass, props.course.drive) / 100) * 100)
                : '';
          return (
            <button
              aria-pressed={chosen(choice.share) ? 'true' : 'false'}
              data-short={!!problem()}
              data-pending={!row()}
              aria-label={choice.says + ' · ' + (row() ? time() + ' ' + cost() : 'calculating')}
              title={problem()?.error ?? choice.says}
              onClick={() => {
                if (!chosen(choice.share))
                  props.tune(props.drive, undefined, sharePlan(props.plan.window, choice.share));
              }}
            >
              <strong>{choice.label}</strong>
              <i
                aria-hidden="true"
                style={{
                  '--out': bars(row(), choice.share)[0] * 100 + '%',
                  '--in': bars(row(), choice.share)[1] * 100 + '%',
                }}
              />
              <b>{time()}</b>
              <span>{cost()}</span>
            </button>
          );
        }}
      </For>
    </div>
  );
}
