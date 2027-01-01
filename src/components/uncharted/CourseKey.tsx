import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { destination } from '~/lib/uncharted/destinations';
import { hoursLeft } from '~/lib/uncharted/game';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { usePlay, type Ui } from './play';
import { Icon } from './icons';

/** Open the real helm at a ship or port. Plotting never starts a burn. */
export function CourseKey(props: { deck: DeckFrame; ui: Ui; target?: string; onLeave?: () => void }) {
  const { game, now, passTime } = usePlay(() => props.deck, () => props.ui);
  const goal = createMemo(() => destination(props.target));
  const status = () => props.deck.status();
  const alongside = () => status().passage?.state === 'keeping' && status().passage?.to === goal()?.stop;
  const locked = () => status().passage?.state === 'keeping' && status().passage?.hardDock;
  /** Why there is no course to set: she is there, or she is not free to choose one. It stands as a line, never as a dead key. */
  const hold = () => {
    if (alongside() && locked()) return 'Docked at';
    if (game().call?.town === props.target) return 'In port at';
    if (props.deck.preview()) return 'Leave the preview to set a course for';
    if (status().freeFlight || (status().phase !== 'parked' && status().phase !== 'arrived')) return 'On arrival we can set a course for';
  };
  /** No course is set while a Wren is out. The key that waits for the last of them stands in its place. */
  const back = () => Math.max(0, ...runsOf(game()).map(run => run.until));
  const setCourse = () => {
    const to = goal();
    if (!to || hold()) return;
    if (back()) return passTime(back() - now());
    if (alongside()) {
      const reason = props.deck.hardDock(to.stop);
      if (reason) return props.deck.tell(reason);
      props.ui.setBoard(undefined);
      props.deck.change();
      return;
    }
    const lay = () => {
      props.ui.setBoard(undefined);
      props.deck.course(to.world, to.stop);
    };
    if (!props.onLeave) return lay();
    props.onLeave();
    props.ui.boardThen(lay);
  };
  return (
    <Show when={goal()}>
      {(to) => (
        <Show when={!hold()} fallback={<p class="uc-course-here">{hold()} {to().name}</p>}>
          <button class="uc-set-course" data-stop={to().stop} onClick={setCourse}>
            <Icon name={back() ? 'clock' : 'wren'} size={18} />
            <span>{back() ? 'Skip ahead · shuttles back in ' + hoursLeft(back() - now())
              : (alongside() ? 'Hard dock' : locked() ? 'Undock & set course' : 'Set course') + ' · ' + to().name}</span>
          </button>
        </Show>
      )}
    </Show>
  );
}
