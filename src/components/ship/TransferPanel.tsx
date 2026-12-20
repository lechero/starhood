import { For, Show, createMemo } from 'solid-js';
import { assistCurve, encounter, type AssistSettings } from '~/engine/ship-assist';
import { flightVector } from '~/engine/ship-transfer';
import { bearing } from '~/engine/ship-navigation';
import { referenceName, speedReading } from '~/engine/ship-speed';
import type { DeckStatus } from '~/engine/ship-ports';
import { beltSite } from '~/lib/flight/ship-belt';
import { Glyph } from '~/components/ui/icons';
import './transfer.css';

export function TransferTelemetry(props: {
  status: DeckStatus;
  reference: string;
  tracks: boolean;
  velocity: () => void;
}) {
  const vector = createMemo(() => flightVector(props.status, props.reference));
  const speed = createMemo(() => speedReading(vector().speed));
  return (
    <>
      <button
        class="sn-vector"
        onClick={() => props.velocity()}
        title="Open relative velocity"
        aria-label="Inspect track velocity"
      >
        <small>
          Velocity vs {referenceName(props.status, vector().frame)} <Glyph name="trends" size={13} />
        </small>
        <strong>
          {speed().value} {speed().unit}
        </strong>
        <span>
          Track {vector().track === null ? '—' : bearing(vector().track!)} · Bow {bearing(props.status.heading)}
        </span>
      </button>
      <Show when={props.tracks}>
        <div class="sn-legend">
          <Show when={props.status.destination}>
            {(station) => (
              <div class="sn-closure">
                <small>{station().port.name}</small>
                <span>
                  {Math.abs(station().radial) < 0.0005
                    ? 'Range steady'
                    : (station().radial < 0 ? 'Closing ' : 'Opening ') +
                      speedReading(station().radial).value +
                      ' ' +
                      speedReading(station().radial).unit}
                </span>
              </div>
            )}
          </Show>
          <div class="sn-lines">
            <span>Flown</span>
            <span>Course</span>
            <span>Target</span>
          </div>
        </div>
      </Show>
    </>
  );
}

const delta = (v: number) => (v > 0 ? '+' : '') + v.toFixed(2);
export function SlingshotPanel(props: {
  status: DeckStatus;
  settings: AssistSettings;
  adjust: (patch: Partial<AssistSettings>) => void;
  close: () => void;
}) {
  const bodies = createMemo(() => props.status.bodies.filter((b) => !beltSite(b.body.id)));
  const model = createMemo(() => encounter(props.status, props.settings));
  const trial = () => model().trial;
  const turn = () => trial()?.turn ?? 0;
  const curve = createMemo(() =>
    assistCurve(turn() || 0.01, 1)
      .map((p) => p.x.toFixed(3) + ',' + p.y.toFixed(3))
      .join(' '),
  );
  return (
    <section class="sn-assist" aria-label="Slingshot preview">
      <header>
        <div>
          <small>Gravity assist · Preview</small>
          <h3>Slingshot</h3>
        </div>
        <button aria-label="Close slingshot" onClick={() => props.close()}>
          <Glyph name="close" />
        </button>
      </header>
      <div class="sn-options">
        <select
          title="Choose a body here or on the chart"
          aria-label="Flyby body"
          value={props.settings.body}
          onChange={(e) => props.adjust({ body: e.currentTarget.value })}
        >
          <For each={bodies()}>{(site) => <option value={site.body.id}>{site.body.name}</option>}</For>
        </select>
        <select
          aria-label="Approach direction"
          value={props.settings.follow ? 'track' : 'cross'}
          onChange={(e) => props.adjust({ follow: e.currentTarget.value === 'track' })}
        >
          <option value="cross">Cross orbit</option>
          <option value="track">Live bearing</option>
        </select>
      </div>
      <Show when={trial()} fallback={<p>Choose a crossing approach for this encounter.</p>}>
        <div class="sn-deflection">
          <svg viewBox="-5.5 -5.3 11 10.6" role="img" aria-label="Two unpowered paths around the selected body">
            <circle r="1" fill="none" stroke="#7195be88" stroke-width=".06" stroke-dasharray=".16 .2" />
            <defs>
              <radialGradient id="slingshot-globe" cx="30%" cy="28%" r="73%">
                <stop offset="0%" stop-color="#f0f9ff" />
                <stop offset="45%" stop-color={model().host.color} />
                <stop offset="100%" stop-color="#0b182a" />
              </radialGradient>
            </defs>
            <circle r={1 / (1 + props.settings.height)} fill="url(#slingshot-globe)" />
            <For each={[0, 1]}>
              {(i) => (
                <polyline
                  points={curve()}
                  transform={'scale(1 ' + trial()!.passes[i].side + ')'}
                  fill="none"
                  stroke={i === 0 ? '#77f8ca' : '#ffb56f'}
                  stroke-width={i === props.settings.side ? 0.17 : 0.1}
                  opacity={i === props.settings.side ? 1 : 0.55}
                />
              )}
            </For>
          </svg>
          <div>
            <small>Turn · {((turn() * 180) / Math.PI).toFixed(1)}°</small>
            <span>Speed vs Sun</span>
            <b>
              {trial()!.incoming.toFixed(2)} → {trial()!.passes[props.settings.side].speed.toFixed(2)} km/s
            </b>
          </div>
        </div>
        <div class="sn-passes" role="group" aria-label="Compare flyby passes">
          <For each={[0, 1]}>
            {(i) => (
              <button
                aria-pressed={i === props.settings.side ? 'true' : 'false'}
                onClick={() => props.adjust({ side: i })}
              >
                <span>
                  {props.settings.follow ? (i === 0 ? 'Faster' : 'Slower') : i === 0 ? 'Trailing' : 'Leading'} pass
                </span>
                <b>{delta(trial()!.passes[i].change)} km/s</b>
              </button>
            )}
          </For>
        </div>
      </Show>
      <label>
        Approach v∞ <b>{props.settings.speed.toFixed(1)} km/s</b>
        <input
          type="range"
          min="1"
          max="40"
          step="0.5"
          aria-label="Flyby excess speed"
          value={props.settings.speed}
          onInput={(e) => props.adjust({ speed: e.currentTarget.valueAsNumber })}
        />
      </label>
      <label>
        Closest altitude <b>{model().altitude.toLocaleString('en-US')} km</b>
        <input
          type="range"
          min="0.1"
          max="3"
          step="0.05"
          aria-label="Flyby altitude"
          value={props.settings.height}
          onInput={(e) => props.adjust({ height: e.currentTarget.valueAsNumber })}
        />
      </label>
      <p>
        {props.settings.follow
          ? 'Uses Aurora’s direction relative to ' + model().host.name + '.'
          : 'Approach perpendicular to the orbit.'}{' '}
        Unpowered pass at current body velocity. Entry and exit burns excluded. Course unchanged.
      </p>
    </section>
  );
}
