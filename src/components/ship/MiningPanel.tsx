import { onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { type MiningAction, type Survey } from '~/lib/flight/ship-mining';
import { RateSelect } from './FlightTime';

export function MiningPanel(props: {
  mine: Survey & { reserved?: boolean };
  paused: boolean;
  rate: number;
  setRate: (rate: number) => void;
  operate: (action: MiningAction) => void;
  close: () => void;
  upgrade: () => void;
  inspect: () => void;
}) {
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    dialog.showModal();
  });
  const site = () => props.mine.site;
  const running = () => props.mine.active && !props.paused;
  const sale = () => Math.floor(props.mine.stored) * site().bid;
  const status = () =>
    props.mine.remaining === 0
      ? 'Deposit exhausted'
      : props.mine.stopped
        ? 'Storage full'
        : running()
          ? 'Extracting'
          : props.mine.active
            ? 'Clock held'
            : 'Rig idle';
  const kg = (value: number) =>
    value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';
  return (
    <dialog
      class="sm-panel"
      ref={(el) => (dialog = el)}
      aria-labelledby="sm-title"
      onClose={() => props.close()}
      data-running={running()}
      style={{ '--mineral': '#' + site().color.toString(16) }}
    >
      <header>
        <div class="sm-terrain" style={{ 'background-image': 'url(/worlds/' + site().id + '.webp)' }} />
        <svg viewBox="0 0 128 128" aria-hidden="true">
          <circle cx="64" cy="64" r="52" stroke-dasharray="1 5.28" stroke-width="4" />
          <circle cx="64" cy="64" r="44" />
          <path d="M37 48V37H48M80 37H91V48M91 80V91H80M48 91H37V80M60 64H68M64 60V68" />
          <path class="sm-pulse" d="M34 64H94" stroke-width="2" />
        </svg>
        <button aria-label="Close mining" onClick={() => dialog.close()}>
          <Glyph name="close" />
        </button>
        <small>Asteroid mining</small>
        <h2 id="sm-title">{site().ore}</h2>
        <p>
          {site().name} · <span>{site().id}</span>
        </p>
      </header>
      <section>
        <div class="sm-metrics">
          <div>
            <small>Deposit left</small>
            {kg(props.mine.remaining)}
          </div>
          <div>
            <small>Rig yield</small>
            {props.mine.rate} kg/h
          </div>
          <div>
            <small>Balance</small>
            {props.mine.credits.toLocaleString('en-US')} cr
          </div>
        </div>
        <div class="sm-line">
          <strong>{status()}</strong>
          <span>
            {kg(props.mine.stored)} / {props.mine.capacity} kg
          </span>
        </div>
        <progress aria-label="Station storage" value={props.mine.stored} max={props.mine.capacity} />
        <div class="sm-line">
          <label>
            Flight clock <RateSelect value={props.rate} change={props.setRate} />
          </label>
          <button
            class="sd-primary"
            disabled={props.mine.stopped}
            onClick={() => props.operate(running() ? 'stop' : 'start')}
          >
            {running() ? 'Stop rig' : props.paused ? 'Start rig & clock' : 'Start rig'}
          </button>
        </div>
        <div class="sm-line">
          <span>Local bid · {site().bid} cr/kg</span>
          <button
            class="sd-secondary"
            disabled={!sale() || props.mine.reserved}
            title={props.mine.reserved ? 'A Petrel is loading this bin' : undefined}
            onClick={() => props.operate('sell')}
          >
            Sell · {sale().toLocaleString('en-US')} cr
          </button>
        </div>
        <div class="sm-line">
          <button class="sd-secondary" onClick={() => props.upgrade()}>
            Upgrade rig
          </button>
          <button class="sd-secondary" onClick={() => props.inspect()}>
            <Glyph name="orbit" size={16} /> Mining fleet
          </button>
        </div>
        <p>
          The station stores ore and buys whole kilograms. The rig follows flight time, even while you’re away. It stops
          when storage fills.
        </p>
      </section>
    </dialog>
  );
}
