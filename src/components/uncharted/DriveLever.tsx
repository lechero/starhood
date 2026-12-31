import { For } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { TRANSFER_DRIVES } from '~/lib/flight/controls';
import './drive-lever.css';

/** One set of detents for the automatic drive and the manual G limit.
 * Use the same settings as guidance, including the fitted boost threshold. */
export function DriveLever(props: { drive: number; rating: number; limited: boolean; change: (g: number) => void }) {
  const last = TRANSFER_DRIVES.length - 1;
  const index = () => TRANSFER_DRIVES.findIndex(g => g === props.drive);
  const title = () => props.limited ? 'Thrust limit' : 'Thrust';
  const boost = () => props.drive > props.rating;
  const choose = (i: number) => {
    const next = TRANSFER_DRIVES[i];
    if (next !== undefined && next !== props.drive) props.change(next);
  };
  return (
    <div class="uc-lever" data-eco={props.drive < 1} data-boost={boost()} style={{ '--level': index() * 100 / last + '%' }}>
      <div class="uc-lever-title">
        <Glyph name={boost() ? 'flame' : 'rocket'} size={14} />{title()}
        <strong>{props.drive.toFixed(props.drive < 1 ? 2 : 1)} G</strong>
        <span>{props.drive < 1 ? 'Economy' : boost() ? 'Boost +' + (props.drive - props.rating).toFixed(1) + ' G' : 'Rated ' + props.rating + ' G'}</span>
      </div>
      <button aria-label="Reduce thrust" disabled={index() === 0} onClick={() => choose(index() - 1)}>
        <Glyph name="minus" size={16} />
      </button>
      <div class="uc-lever-track">
        <div aria-hidden="true">
          <For each={TRANSFER_DRIVES}>{g =>
            <i data-eco={g < 1} data-hot={g > props.rating} data-set={g === props.drive}>
              {[.05, .25, 1, 2, 3].includes(g) ? g : ''}
            </i>
          }</For>
        </div>
        <input type="range" min="0" max={last} step="1" value={index()} aria-label={title()}
          aria-valuetext={props.drive + ' G' + (boost() ? ' boost' : '')}
          onKeyDown={e => {
            if (['Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.stopPropagation();
          }}
          onInput={e => choose(e.currentTarget.valueAsNumber)} />
      </div>
      <button aria-label="Increase thrust" disabled={index() === last} onClick={() => choose(index() + 1)}>
        <Glyph name="plus" size={16} />
      </button>
    </div>
  );
}
