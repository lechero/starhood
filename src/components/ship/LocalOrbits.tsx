import { For, Show, createMemo, createSignal } from 'solid-js';
import { atWorld, type Site } from '~/engine/outposts/catalog';
import { localHost } from '~/engine/ship-local';
import type { DeckStatus } from '~/engine/ship-ports';
import { beltSite } from '~/lib/flight/ship-belt';
import { flyby } from '~/lib/flight/flyby';
import { formatPeriod } from '~/lib/astro/format';
import { Glyph } from '~/components/ui/icons';

export function LocalOrbits(props: {
  status: DeckStatus;
  surface: boolean;
  host: string;
  focus: (id: string) => void;
  visit: (site: Site) => void;
}) {
  const s = () => props.status;
  const ring = createMemo(() => s().orbitFor(localHost(s(), props.host)));
  const [preview, setPreview] = createSignal(false);
  const [excess, setExcess] = createSignal(5);
  const trial = createMemo(() => {
    const { host, radius, mu, velocity } = ring();
    // Trial approach perpendicular to the projected host velocity. These
    // are possible assists, independent of Aurora's committed flight.
    const k = excess() / Math.hypot(velocity[0], velocity[1]);
    return flyby(mu, host.radiusKm, radius, [velocity[1] * k, -velocity[0] * k, 0], velocity, [0, 0, 1])!;
  });
  const signed = (n: number) => (n >= 0 ? '+' : '') + n.toFixed(2);
  return (
    <>
      <div class="so-frame">
        <label>
          <Glyph name="orbit" size={16} />
          {props.host ? ring().host.name : 'Auto · ' + ring().host.name}
          <Glyph name="down" size={12} />
          <select
            aria-label="Local orbit center"
            value={props.host}
            onChange={(e) => props.focus(e.currentTarget.value)}
          >
            <option value="">Follow Aurora</option>
            <For each={s().bodies.map((p) => p.body)}>{(body) => <option value={body.id}>{body.name}</option>}</For>
          </select>
        </label>
        <Show
          when={!props.surface}
          fallback={
            <span>
              {beltSite(ring().host.id)?.ore ?? 'Diameter'} ·{' '}
              {Math.round(2 * ring().host.radiusKm).toLocaleString('en-US')} km
            </span>
          }
        >
          <span>
            <b>{ring().family}</b> <span>01–08 · </span>
            {ring().speed.toFixed(2)} km/s · {formatPeriod(ring().period / 86400)}
          </span>
        </Show>
      </div>
      <Show when={props.surface}>
        <div class="so-legend so-source">
          {['pallas', 'psyche'].includes(ring().host.id)
            ? 'Illustrated terrain'
            : ['ceres', 'vesta'].includes(ring().host.id)
              ? 'Dawn mosaic'
              : ring().host.id === 'mars'
                ? 'Mars · MOLA relief'
                : ring().host.id === 'moon'
                  ? 'LRO · Lunar relief'
                  : ring().host.id === 'earth'
                    ? 'Blue Marble'
                    : 'Solar System Scope'}
          <Show when={atWorld(ring().host.id)} fallback={<b>Drag to rotate</b>}>
            {(site) => (
              <button onClick={() => props.visit(site())}>
                <Glyph name="radar" size={14} /> Visit {site().name}
              </button>
            )}
          </Show>
        </div>
      </Show>
      <div class="so-legend">
        <span>Aurora track</span>
        <Show
          when={
            s().course &&
            s().state.elapsed < s().course!.arrival &&
            [s().course!.origin, s().course!.target, 'earth'].includes(ring().host.id)
          }
        >
          <span>Planned</span>
          <Show when={s().destination?.port.id === ring().host.id}>
            <span>◇ {s().destination?.port.name} at arrival</span>
          </Show>
        </Show>
      </div>
      <div class="so-lab">
        <button aria-expanded={preview() ? 'true' : 'false'} onClick={() => setPreview(!preview())}>
          <Glyph name="route" size={15} /> Flyby <span>preview</span>
        </button>
        <Show when={preview()}>
          <section aria-label="Gravity assist preview">
            <small>{ring().host.name} · Unpowered flyby</small>
            <h3>{((trial().turn * 180) / Math.PI).toFixed(1)}° turn</h3>
            <label>
              Approach v∞ <b>{excess()} km/s</b>
              <input
                aria-label="Approach speed at infinity"
                type="range"
                min="1"
                max="30"
                step="0.5"
                value={excess()}
                onInput={(e) => setExcess(e.currentTarget.valueAsNumber)}
              />
            </label>
            <small>Speed change relative to Sun</small>
            <div>
              <span>
                Trailing pass <b>{signed(trial().passes[0].change)} km/s</b>
              </span>
              <span>
                Leading pass <b>{signed(trial().passes[1].change)} km/s</b>
              </span>
            </div>
            <p>
              Example at {Math.round(ring().radius - ring().host.radiusKm).toLocaleString('en-US')} km altitude,
              approaching across {ring().host.name}’s path. Entry and exit burns are excluded. Your course stays
              unchanged.
            </p>
          </section>
        </Show>
      </div>
    </>
  );
}
