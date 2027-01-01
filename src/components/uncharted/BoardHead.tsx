import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { Icon, Mark } from './icons';
import type { BoardId } from './play';

/** A board's own picture, name and light: on the fan, on its tab and at its head. */
export const boardFaces: Record<BoardId, { name: string; ink: string; icon: (size: number) => JSX.Element }> = {
  ship: { name: 'Ship', ink: '#dcefff', icon: (size) => <Mark size={size + 2} /> },
  crew: { name: 'Crew', ink: '#c3abff', icon: (size) => <Icon name="crew" size={size} /> },
  ledger: { name: 'Purse', ink: '#ffe08a', icon: (size) => <Icon name="purse" size={size} /> },
  log: { name: 'Log', ink: '#ffb994', icon: (size) => <Icon name="story" size={size} /> },
  near: { name: 'Nearby', ink: '#8fe3ff', icon: (size) => <Glyph name="radar" size={size} /> },
  way: { name: 'Buoy', ink: '#9fe7ff', icon: (size) => <Icon name="docking" size={size} /> },
  earn: { name: 'Earn', ink: '#87f0c4', icon: (size) => <Icon name="wren" size={size} /> },
  jobs: { name: 'Jobs', ink: '#ffd277', icon: (size) => <Icon name="jobs" size={size} /> },
  belt: { name: 'Belt', ink: '#9fd8ff', icon: (size) => <Icon name="claim" size={size} /> },
  settings: { name: 'Settings', ink: '#9be9ff', icon: (size) => <Icon name="settings" size={size} /> },
};

/** The head of every board: what it is, where things stand, and the way out. */
export function BoardHead(props: { board: BoardId; title: string; sub: string; onClose: () => void }) {
  const face = () => boardFaces[props.board];
  return (
    <header class="uc-head" style={{ '--ink': face().ink }}>
      <i aria-hidden="true">{face().icon(20)}</i>
      <div>
        <h2>{props.title}</h2>
        <p>{props.sub}</p>
      </div>
      <button aria-label="Close" title="Close · Esc" onClick={() => props.onClose()}>
        <Glyph name="close" size={16} />
      </button>
    </header>
  );
}
