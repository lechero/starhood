import { For } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { DRIVE_SETTINGS } from '~/lib/flight/controls';
import './drive-lever.css';

/** One set of detents for the automatic drive and the manual G limit.
 * Use the same settings as guidance, including the fitted boost threshold. */
export function DriveLever(props: { drive: number; rating: number; limited: boolean; change: (g: number) => void }) {
  const last = DRIVE_SETTINGS.length - 1;
  const index = () => DRIVE_SETTINGS.findIndex(g => g === props.drive);
  const title = () => props.limited ? 'Thrust limit' : 'Thrust';
  const boost = () => props.drive > props.rating;
  const choose = (i: number) => {
    const next = DRIVE_SETTINGS[i];
    if (next !== undefined && next !== props.drive) props.change(next);
  };
  return (
    <div class="uc-lever" data-boost={boost()} style={{ '--level': index() * 100 / last + '%' }}>
      <div class="uc-lever-title">
        <Glyph name={boost() ? 'flame' : 'rocket'} size={14} />{title()}
        <strong>{props.drive.toFixed(1)} G</strong>
        <span>{boost() ? 'Boost +' + (props.drive - props.rating).toFixed(1) : 'Rated ' + props.rating} G</span>
      </div>
      <button aria-label="Reduce thrust" disabled={index() === 0} onClick={() => choose(index() - 1)}>
        <Glyph name="minus" size={16} />
      </button>
      <div class="uc-lever-track">
        <div aria-hidden="true">
          <For each={DRIVE_SETTINGS}>{g =>
            <i data-hot={g > props.rating} data-set={g === props.drive}>{g}</i>
          }</For>
        </div>
        <input type="range" min={DRIVE_SETTINGS[0]} max={DRIVE_SETTINGS[last]} step={DRIVE_SETTINGS[1] - DRIVE_SETTINGS[0]}
          value={props.drive} aria-label={title()}
          aria-valuetext={props.drive + ' G' + (boost() ? ' boost' : '')}
          onKeyDown={e => {
            if (['Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.stopPropagation();
          }}
          onInput={e => props.change(e.currentTarget.valueAsNumber)} />
      </div>
      <button aria-label="Increase thrust" disabled={index() === last} onClick={() => choose(index() + 1)}>
        <Glyph name="plus" size={16} />
      </button>
    </div>
  );
}
