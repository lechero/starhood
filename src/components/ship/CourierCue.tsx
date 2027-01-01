import { Show, createMemo, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { ShipSession } from '~/engine/ship-session';
import { jobBrief } from '~/engine/voyage-job';
import { assignment, posting, type Offer } from '~/lib/flight/ship-jobs';
import { TANK_CAPACITY } from '~/lib/flight/fuel';
import { useDeckWord } from './deck-words';
import { duration } from './FlightTime';

const tank = (kg: number) => Math.round(100 * kg / TANK_CAPACITY) + '%';

// A courier job carries sealed orders. The ledger, never the displayed
// destination or the forecast clock, decides whether they were delivered.
export function CourierCue(props: {
  status: ReturnType<ShipSession['snapshot']>;
  preview: boolean;
  hidden: string;
  hide: (key: string) => void;
  plot: (world: string) => void;
  review: () => void;
  board: () => void;
  exit: () => void;
  act: (action: Offer | 'claim') => boolean;
}) {
  const [expanded, setExpanded] = createSignal(false);
  const [notice, setNotice] = createSignal('');
  const job = createMemo(() => {
    const s = props.status;
    const active = assignment(s.jobs);
    const offer = active ?? (s.berth && posting(s.jobs, s.berth, 'courier'));
    if (!offer || offer.kind !== 'courier') return;
    const brief = jobBrief(offer, active?.step);
    const course = s.course;
    const matches = course?.target === brief.destination && !course.passage;
    if (!active && (props.preview || (s.planning && !matches))) return;
    const planned = s.planning && matches;
    const key = [offer.issuer.id, offer.issuer.slot, offer.revision, active?.step].join('/');
    const detail = brief.ready ? 'Delivered · payment ready'
      : props.preview ? 'Preview · dispatches still aboard'
      : planned ? (active ? 'Loaded · ' : '') + tank(course.fuelUsed) + ' fuel · ' + duration(course.arrival - course.samples[0].elapsed)
      : s.berth ? (s.planning && s.error || 'Plot to check flight cost')
      : matches ? (s.paused ? 'Paused · ' : 'Aboard · ') + duration(Math.max(0, course.arrival - s.state.elapsed)) + ' to dock'
      : 'Return to the delivery route';
    return { ...brief, active, key, offer, planned, detail };
  });
  const primary = () => {
    const item = job()!;
    if (item.ready) {
      if (props.act('claim')) {
        setNotice('Paid ' + item.pay);
        setExpanded(false);
      }
    } else if (props.preview) { setExpanded(true); props.exit(); }
    else if (!props.status.berth) props.review();
    else if (!item.planned) props.plot(item.destination);
    else if (item.active) props.review();
    else if (props.act(item.offer)) {
      setNotice('');
    } else setNotice('Offer changed · reopen Jobs');
  };
  const offered = () => job() && job()!.key !== props.hidden && props.status.berth && !props.preview;
  useDeckWord('courier', offered);
  useDeckWord('courier-open', () => offered() && expanded());
  return (
    <Show when={job() && job()!.key !== props.hidden && job()}>
      {item => (
        <aside class="am-courier" aria-label="Courier job" data-active={!!item().active} data-expanded={expanded()}
          data-flight={!props.status.berth || props.preview} data-plot={!item().active && !item().planned}>
          <div>
            <button class="am-offer" aria-expanded={expanded() ? 'true' : 'false'} onClick={() => setExpanded(!expanded())}>
              <Glyph name="jobs" size={18} />
              <span>
                <strong>{item().name} <em>+{item().pay}</em></strong>
                <small>{item().active ? item().detail : (notice() || 'Optional job') + ' · ' + (item().planned ? item().detail : 'Next offer')}</small>
              </span>
              <Glyph name={expanded() ? 'down' : 'up'} size={15}/>
            </button>
            <button aria-label="Hide courier job" title="Reopen in Operations" onClick={() => props.hide(item().key)}>
              <Glyph name="close" size={14}/>
            </button>
          </div>
          <Show when={expanded()}>
            <p>{item().ready ? 'Payment ready' : item().active ? 'Dispatches aboard' : 'Accept before departure'} · Fuel {tank(props.status.liveFuel)}</p>
            <Show when={!item().active && !item().planned}><p>{item().detail}</p></Show>
            <div>
              <button onClick={() => props.board()}>Jobs</button>
              <button class="am-next" onClick={event => { if (event.detail < 2) primary(); }}>
                {item().ready ? 'Claim ' + item().pay : props.preview ? 'Exit preview' : !props.status.berth ? 'Flight details'
                  : !item().planned ? 'Plot to ' + item().where : item().active ? 'Review course' : 'Accept dispatches'}
                <Glyph name="right" size={16}/>
              </button>
            </div>
          </Show>
        </aside>
      )}
    </Show>
  );
}
