import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { Icon, type IconName } from './icons';
import type { BoardId } from './play';

/** A page's name and picture, on its tab. */
export const boardFaces: Record<BoardId, { name: string; icon: IconName }> = {
  helm: { name: 'Flight', icon: 'route' },
  tactical: { name: 'Defence', icon: 'shield' },
  ship: { name: 'Ship', icon: 'hull' },
  bench: { name: 'Bench', icon: 'bench' },
  ledger: { name: 'Purse', icon: 'purse' },
  hold: { name: 'Hold', icon: 'pod' },
  jobs: { name: 'Jobs', icon: 'jobs' },
  earn: { name: 'Shuttles', icon: 'wren' },
  belt: { name: 'Belt', icon: 'claim' },
  crew: { name: 'Crew', icon: 'crew' },
  log: { name: 'Story', icon: 'story' },
  news: { name: 'News', icon: 'news' },
  near: { name: 'Nearby', icon: 'convoy' },
  way: { name: 'Services', icon: 'fuel' },
  company: { name: 'Company', icon: 'company' },
  lines: { name: 'Lines', icon: 'lines' },
  bases: { name: 'Bases', icon: 'bases' },
  powers: { name: 'Powers', icon: 'powers' },
  engine: { name: 'Engine room', icon: 'engine' },
  settings: { name: 'Settings', icon: 'settings' },
};

/** The head of a board that is nobody's desk: what it is, where things stand, and the way out. */
export function BoardHead(props: { board: BoardId; title: string; sub: string; onClose: () => void }) {
  return (
    <header class="uc-head" style={{ '--ink': '#fdce80' }}>
      <i aria-hidden="true"><Icon name={boardFaces[props.board].icon} size={20} /></i>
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
