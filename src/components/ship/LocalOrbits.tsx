import { For, Show, createMemo } from 'solid-js';
import { atWorld, type Site } from '~/engine/outposts/catalog';
import { orbitalFleet, type Capital } from '~/engine/capitals';
import { authorityFor, authorityNames } from '~/engine/vessel-roster';
import { localHost } from '~/engine/ship-local';
import type { DeckStatus } from '~/engine/ship-ports';
import { beltSite } from '~/lib/flight/ship-belt';
import { formatPeriod } from '~/lib/astro/format';
import { Glyph } from '~/components/ui/icons';

export function LocalOrbits(props: {
  following: boolean;
  followShip?: (ship: Capital) => void;
  status: DeckStatus;
  surface: boolean;
  host: string;
  focus: (id: string) => void;
  tracks: boolean;
  toggleTracks?: () => void;
  fit: () => void;
  assist: boolean;
  toggleAssist: () => void;
  visit: (site: Site) => void;
}) {
  const s = () => props.status;
  const ring = createMemo(() => s().orbitFor(localHost(s(), props.host)));
  return (
    <>
      <div class="so-frame">
        <label>
          <Glyph name="orbit" size={16} />
          {props.following ? 'Aurora' : props.host ? ring().host.name : 'Auto · ' + ring().host.name}
          <Glyph name="down" size={12} />
          <select
            aria-label="Navigation center"
            value={props.following ? 'aurora' : props.host}
            onChange={(e) => props.focus(e.currentTarget.value)}
          >
            <option value="aurora">Follow Aurora</option>
            <option value="">Nearest system</option>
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
          <span hidden={props.following}>
            <b>{ring().family}</b> <span>01–08 · </span>
            {ring().speed.toFixed(2)} km/s · {formatPeriod(ring().period / 86400)}
          </span>
        </Show>
        <Show when={props.followShip && !props.following && !props.surface}>
          <OrbitalPicker status={s()} world={ring().host.id} follow={(ship) => props.followShip?.(ship)} />
        </Show>
        <Show when={!props.surface}>
          <div class="so-tools" role="group" aria-label="Navigation tools">
            <Show when={props.toggleTracks}>
              <button aria-pressed={props.tracks ? 'true' : 'false'} onClick={() => props.toggleTracks?.()}>
                Tracks
              </button>
            </Show>
            <button disabled={!s().course} onClick={() => props.fit()}>
              Fit route
            </button>
            <button aria-expanded={props.assist ? 'true' : 'false'} onClick={() => props.toggleAssist()}>
              Slingshot
            </button>
          </div>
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
    </>
  );
}

export function OrbitalPicker(props: {
  status: DeckStatus;
  world: string;
  follow: (ship: Capital) => void;
  current?: string;
}) {
  const fleet = createMemo(() => orbitalFleet(props.world, props.status));
  const groups = createMemo(() =>
    (['command', 'allied', 'hostile'] as const)
      .map((flag) => ({ name: authorityNames[flag], ships: fleet().filter((ship) => authorityFor(ship) === flag) }))
      .filter((group) => group.ships.length),
  );
  return (
    <Show when={fleet().length}>
      <label class="vf-picker">
        <Glyph name="ship" size={15} /> Fleet {fleet().length} <Glyph name="down" size={12} />
        <select
          aria-label="Follow orbital ship"
          value={props.current ?? ''}
          onChange={(event) => {
            const ship = fleet().find((c) => c.hull === event.currentTarget.value);
            if (ship) props.follow(ship);
          }}
        >
          <option value="" disabled>
            Follow ship
          </option>
          <For each={groups()} keyed={false}>
            {(group) => (
              <optgroup label={group().name + ' · ' + group().ships.length}>
                <For each={group().ships}>
                  {(ship) => (
                    <option value={ship.hull} selected={props.current === ship.hull}>
                      {ship.name}
                    </option>
                  )}
                </For>
              </optgroup>
            )}
          </For>
        </select>
      </label>
    </Show>
  );
}
