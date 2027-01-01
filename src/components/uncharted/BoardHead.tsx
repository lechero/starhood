import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { Icon, Mark, type IconName } from './icons';
import type { BoardId } from './play';

/** A board's own picture, name and light: on the fan, on its tab and at its head. */
export const boardFaces: Record<BoardId, { name: string; ink: string; icon: (size: number) => JSX.Element }> = {
  ship: { name: 'Ship', ink: '#edece8', icon: (size) => <Mark size={size + 2} /> },
  engine: { name: 'Engineering', ink: '#ffc79a', icon: (size) => <Icon name="engine" size={size} /> },
  crew: { name: 'Crew', ink: '#c3abff', icon: (size) => <Icon name="crew" size={size} /> },
  ledger: { name: 'Purse', ink: '#ffe08a', icon: (size) => <Icon name="purse" size={size} /> },
  log: { name: 'Log', ink: '#ffb994', icon: (size) => <Icon name="story" size={size} /> },
  near: { name: 'Nearby', ink: '#d8d5cd', icon: (size) => <Glyph name="radar" size={size} /> },
  way: { name: 'Buoy', ink: '#ddd9d2', icon: (size) => <Icon name="docking" size={size} /> },
  earn: { name: 'Earn', ink: '#87f0c4', icon: (size) => <Icon name="wren" size={size} /> },
  jobs: { name: 'Jobs', ink: '#ffd277', icon: (size) => <Icon name="jobs" size={size} /> },
  belt: { name: 'Belt', ink: '#d3d0c8', icon: (size) => <Icon name="claim" size={size} /> },
  settings: { name: 'Settings', ink: '#fdce80', icon: (size) => <Icon name="settings" size={size} /> },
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

/** A board with nothing on it yet: what will stand here, and the way to the first of it. */
export function BoardBlank(props: { icon: IconName; title: string; text: string; children?: JSX.Element }) {
  return (
    <div class="uc-blank">
      <i aria-hidden="true"><Icon name={props.icon} size={26} /></i>
      <b>{props.title}</b>
      <p>{props.text}</p>
      <div>{props.children}</div>
    </div>
  );
}
