import { Show, createMemo } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { destination } from '~/lib/uncharted/destinations';
import type { Game } from '~/lib/uncharted/types';
import type { Ui } from './play';
import { Icon } from './icons';

/** Open the real helm at a ship or port. Plotting never starts a burn. */
export function CourseKey(props: { deck: DeckFrame; ui: Ui; target?: string; onLeave?: () => void }) {
  const goal = createMemo(() => destination(props.target));
  const status = () => props.deck.status();
  const alongside = () => status().passage?.state === 'keeping' && status().passage?.to === goal()?.stop;
  const locked = () => status().passage?.state === 'keeping' && status().passage?.hardDock;
  const hold = () => {
    if ((props.deck.played() as Game).shuttle?.runs.length) return 'Wait for shuttles';
    if (props.deck.preview()) return 'Leave preview first';
    if (status().freeFlight || (status().phase !== 'parked' && status().phase !== 'arrived')) return 'Available on arrival';
    if (alongside() && locked()) return 'Docked here';
    if ((props.deck.played() as Game).call?.town === props.target) return 'In port here';
  };
  const setCourse = () => {
    const to = goal();
    if (!to || hold()) return;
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
        <button class="uc-set-course" data-stop={to().stop} disabled={!!hold()} onClick={setCourse}>
          <Icon name="wren" size={18} />
          <span>{hold() ?? (alongside() ? 'Hard dock' : locked() ? 'Undock & set course' : 'Set course')} · {to().name}</span>
        </button>
      )}
    </Show>
  );
}
