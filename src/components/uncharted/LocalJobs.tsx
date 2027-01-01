import type { DeckFrame } from '~/components/ship/deck-frame';
import { ShuttleRuns } from './ShuttleRuns';
import type { Ui } from './play';

/** One set of daily clients, whether the captain works from the ship, the
 * shuttle desk, or this counter. Sending a shuttle keeps the board open. */
export const LocalJobs = (props: { deck: DeckFrame; ui: Ui; pick?: string }) => <ShuttleRuns deck={props.deck} ui={props.ui} pick={props.pick} />;
