import type { JSX } from '@solidjs/web';
import { For, createMemo } from 'solid-js';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { FanStation } from '~/components/ship/AdmiralDock';
import { Glyph } from '~/components/ui/icons';
import { cutOut } from '~/lib/uncharted/faces';
import { PIP, facesAt, seatTitle, waitsAt, type SeatId } from '~/lib/uncharted/ship-desks';
import type { Game } from '~/lib/uncharted/types';
import { Icon } from './icons';
import './crew-pods.css';

// The inner ring is the ship as the outer one is the station: a pod for each
// desk, cut open, with whoever works there in it.

// On the ring there is room for one short word each.
const seats: { key: SeatId; label: string; name?: string; ink: string; icon: () => JSX.Element; shortcut?: string }[] = [
  { key: 'helm', label: 'Helm', ink: '#ffd98a', icon: () => <DeckIcon name="helm" size={24} /> },
  { key: 'navigation', label: 'Nav', name: 'Navigation', ink: '#87f0c4', icon: () => <Glyph name="compass" size={24} /> },
  { key: 'tactical', label: 'Tactical', ink: '#ffa48e', icon: () => <DeckIcon name="fire" size={24} /> },
  { key: 'engineer', label: 'Engineer', name: 'Engineering', ink: '#ffb170', icon: () => <Icon name="bench" size={24} /> },
  { key: 'operations', label: 'Ops', name: 'Operations', ink: '#ffe08a', icon: () => <Icon name="purse" size={24} />, shortcut: 'E' },
  { key: 'crew', label: 'Crew', name: 'Crew quarters', ink: '#d9c8ff', icon: () => <Icon name="crew" size={24} /> },
];

function CrewPod(props: { seat: SeatId; game: Game; lamp: string; children: JSX.Element }) {
  // Only a change of the crew draws the faces again, not every second that passes.
  const aboard = createMemo(() => facesAt(props.game, props.seat).join(' '));
  const faces = createMemo(() => aboard().split(' ').filter(Boolean));
  return (
    <div class="uc-pod uc-crew-pod" aria-hidden="true" data-waits={waitsAt(props.game, props.seat)} style={{ '--lamp': props.lamp }}>
      <img src={'/uncharted/desks/' + props.seat + '.webp'} alt="" width="240" height="240" draggable="false" fetchpriority="low" />
      <div class="uc-pod-host" data-count={faces().length}>
        <For each={faces()}>{(id) => <img src={cutOut(id, true)} data-pip={id === PIP} alt="" draggable="false" fetchpriority="low" />}</For>
      </div>
      <div class="uc-pod-sign">{props.children}</div>
    </div>
  );
}

/** The keys of the ring. The list stands still, and what is in it follows the game. */
export const shipSeats = (game: () => Game): FanStation<SeatId>[] => seats.map((seat) => ({
  key: seat.key, label: seat.label, name: seat.name, ink: seat.ink, shortcut: seat.shortcut,
  get title() { return seatTitle(game(), seat.key) + (waitsAt(game(), seat.key) ? ' · Something waits here' : ''); },
  icon: () => <CrewPod seat={seat.key} game={game()} lamp={seat.ink}>{seat.icon()}</CrewPod>,
}));
