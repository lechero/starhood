import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { hoursLeft } from '~/lib/uncharted/game';
import { bestPlan, netOf, planFor, runsIn } from '~/lib/uncharted/shuttle-plan';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { many } from '~/lib/uncharted/ship-desks';
import { cr } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { aheadName, useOutlook } from './ShuttleRuns';
import type { Ui } from './play';

/** What her shuttles can earn round this course: before the burn here, and as soon as she is there. */
export function CourseRuns(props: { deck: DeckFrame; ui: Ui }) {
  const view = useOutlook(props);
  const { game, now } = view;
  const open = (ahead: boolean) => {
    props.ui.setBound(ahead);
    // The list stands over the course. The clock waits, and its first key leads back.
    props.ui.setCharting(!!props.deck.status().planning);
    props.ui.setBoard('earn');
  };
  const wait = createMemo(() => view.here() && view.burn() ? view.burn()! - now() : 0);
  const fit = createMemo(() => wait() > 0 ? bestPlan(game(), undefined, view.captain(), view.burn()) : []);
  const hereOut = createMemo(() => planFor(game(), view.here()).length + runsOf(game()).length);
  const there = createMemo(() => view.ahead() ? { booked: planFor(game(), view.ahead()!.town), open: runsIn(game(), view.ahead()).reduce((n, run) => n + run.left, 0) } : undefined);
  const sum = (runs: readonly { gross: number; fuel: number }[]) => cr(runs.reduce((n, run) => n + netOf(run), 0));
  return (
    <Show when={game().craft.some((craft) => craft.kind === 'wren' || craft.kind === 'lark') && (fit().length || hereOut() || there())}>
      <div class="uc-course-runs">
        <Show when={fit().length || (hereOut() && wait() > 0)}>
          <button onClick={() => open(false)}>
            <Icon name="wren" size={19} />
            <span><small>Burn in {hoursLeft(wait())}</small>
              <b>{fit().length ? many(fit().length, 'run') + ' · +' + sum(fit()) : many(hereOut(), 'run') + ' on the way'}</b></span>
          </button>
        </Show>
        <Show when={there()}>{(port) => (
          <button onClick={() => open(true)}>
            <Icon name="docking" size={19} />
            <span><small>{aheadName(view.ahead()!)}</small>
              <b>{port().booked.length ? port().booked.length + ' booked · +' + sum(port().booked) : many(port().open, 'run') + ' to book'}</b></span>
          </button>
        )}</Show>
      </div>
    </Show>
  );
}
