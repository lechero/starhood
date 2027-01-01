import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { hoursLeft } from '~/lib/uncharted/game';
import { bestPlan, bookTrip, netOf, planFor, runsIn, tripRuns } from '~/lib/uncharted/shuttle-plan';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { many } from '~/lib/uncharted/ship-desks';
import { cr } from '~/lib/uncharted/types';
import { Icon } from './icons';
import { aheadName, useOutlook } from './ShuttleRuns';
import { pipPortrait } from '~/lib/uncharted/faces';
import { usePlay, type Ui } from './play';

/** What her shuttles can earn round this course: before the burn here, and as soon as she is there. */
export function CourseRuns(props: { deck: DeckFrame; ui: Ui }) {
  const view = useOutlook(props);
  const { game, now } = view;
  const { act } = usePlay(() => props.deck, () => props.ui);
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
  /** Both ends of the crossing in one press. */
  const trip = () => ({ burn: wait() > 0 ? view.burn() : undefined, alongside: view.captain(), ahead: view.ahead() });
  const all = createMemo(() => tripRuns(game(), trip()));
  const bookAll = () => { const plan = trip(); act((g) => bookTrip(g, plan)); };
  return (
    <Show when={game().craft.some((craft) => craft.kind === 'wren' || craft.kind === 'lark') && (fit().length || hereOut() || there())}>
      <div class="uc-course-runs">
        <Show when={fit().length || (hereOut() && wait() > 0)}>
          <button onClick={() => open(false)}>
            <Icon name="wren" size={19} />
            <span><small>Burn in {hoursLeft(wait())}</small>
              <b>{fit().length ? many(fit().length, 'run') : many(hereOut(), 'run')}<i>{fit().length ? ' · +' + sum(fit()) : ' on the way'}</i></b></span>
          </button>
        </Show>
        <Show when={there()}>{(port) => (
          <button onClick={() => open(true)}>
            <Icon name="docking" size={19} />
            <span><small>{aheadName(view.ahead()!)}</small>
              <b>{port().booked.length ? port().booked.length + ' booked' : many(port().open, 'run')}<i>{port().booked.length ? ' · +' + sum(port().booked) : ' to book'}</i></b></span>
          </button>
        )}</Show>
        <Show when={all().length}>
          <button class="uc-course-all" title={'Book ' + many(all().length, 'run') + ' · +' + sum(all())} aria-label={'Book ' + many(all().length, 'run') + ' · +' + sum(all())} onClick={bookAll}>
            <img src={pipPortrait} alt="" width="30" height="30" /><b>Book <i>all </i>{all().length}</b><em>+{sum(all())}</em>
          </button>
        </Show>
      </div>
    </Show>
  );
}
