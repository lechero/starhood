import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import {
  fighterScale,
  incoming,
  orders,
  priority,
  recharge,
  reloadTime,
  shieldDuration,
  shieldTime,
  type Order,
} from '~/lib/game/combat';
import type { Patrol } from '~/lib/game/patrol';
import type { Layout, Overlay } from '~/lib/game/layout';
import { Insignia } from './Instruments';

const actions = {
  fighters: { name: 'Fighters', label: 'Launch fighters', hint: 'Launch', icon: 'ship', key: 'F', color: '#70ffd9' },
  rail: { name: 'Railguns', label: 'Fire railguns', hint: 'Quick shot', icon: 'focus', key: 'Space', color: '#75ecff' },
  plasma: { name: 'Plasma', label: 'Fire plasma', hint: 'Heavy hit', icon: 'orbit', key: 'P', color: '#d3a9ff' },
  missiles: { name: 'Missiles', label: 'Launch missiles', hint: 'Salvo', icon: 'rocket', key: 'M', color: '#ffcb7c' },
  shields: { name: 'Shields', label: 'Boost shields', hint: 'Boost', icon: 'shield', key: 'S', color: '#86bbff' },
} as const;
export function combatKey(key: string) {
  return orders.find((order) => actions[order].key === (key === ' ' ? 'Space' : key.toUpperCase()));
}
type Controls = { game: Patrol; issue: (order: Order, id?: number) => void };
export function Arsenal(props: Controls & { track: () => void; tracking: boolean; fallback: boolean }) {
  const hasWing = (order: Order) => order === 'fighters' && !!props.game.wing.length && !props.fallback;
  const label = (order: Order) =>
    hasWing(order) ? (props.tracking ? 'Return to Aurora' : 'Follow Eagle 01') : actions[order].label;
  const active = (order: Order) =>
    (order === 'fighters' && !!props.game.wing.length) || (order === 'shields' && !!shieldTime(props.game));
  const remaining = (order: Order) => (order === 'fighters' ? 0 : props.game.cooldown[order]);
  function status(order: Order) {
    if (order === 'fighters' && active(order))
      return props.game.recall ? 'Returning' : props.fallback ? 'Engaged' : props.tracking ? 'Return' : 'Follow';
    if (order === 'shields' && active(order)) return Math.ceil(shieldTime(props.game)) + 's active';
    return remaining(order) ? (Math.ceil(remaining(order) * 10) / 10).toFixed(1) + 's' : actions[order].hint;
  }
  function charge(order: Order) {
    if (order === 'fighters') return 1;
    if (order === 'shields' && active(order)) return shieldTime(props.game) / shieldDuration;
    const duration = order === 'rail' ? reloadTime(props.game.save.level) : recharge[order];
    return 1 - remaining(order) / duration;
  }
  return (
    <section class="gm-arsenal" aria-label="Combat commands">
      <For each={orders}>
        {(order) => (
          <button
            aria-label={label(order)}
            title={label(order) + ' (' + (hasWing(order) ? 'C' : actions[order].key) + ')'}
            disabled={!!props.game.recall || (active(order) && !hasWing(order)) || remaining(order) > 0}
            data-active={active(order)}
            style={{ '--accent': actions[order].color }}
            onClick={() => (hasWing(order) ? props.track() : props.issue(order))}
          >
            <kbd>{hasWing(order) ? 'C' : actions[order].key}</kbd>
            <Glyph name={hasWing(order) ? 'camera' : actions[order].icon} size={24} />
            <b>{actions[order].name}</b>
            <span>{status(order)}</span>
            <i style={{ transform: 'scaleX(' + charge(order) + ')' }} />
          </button>
        )}
      </For>
    </section>
  );
}

export function Tactical(props: Controls & { box: Layout; fallback: boolean; overview: boolean; overlay?: Overlay }) {
  function lock(i: number) {
    const pos = props.overlay?.contacts[i];
    const c = props.game.contacts[i];
    if (!pos)
      return {
        left: props.box.w / 2 + ((c.x - 50) * props.box.size) / 100 + 'px',
        top: props.box.y + ((c.y - 50) * props.box.size) / 100 + 'px',
      };
    return {
      left: pos.x + 'px',
      top: pos.y + 'px',
      display: pos.visible ? '' : 'none',
      '--diameter': Math.min(175, Math.max(34, pos.r * 1.15)) + 'px',
    };
  }
  const next = createMemo(() => priority(props.game)?.id);
  const boost = () => shieldTime(props.game);
  return (
    <section class="gm-chart gm-combat" aria-label="Defense perimeter">
      <Show when={props.overview}>
        <div
          class="gm-tactical"
          style={props.overlay?.dial ?? { width: props.box.size + 'px', top: props.box.y + 'px' }}
        >
          <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width=".18" aria-hidden="true">
            <circle cx="50" cy="50" r="49" stroke-dasharray=".22 1.063" stroke-width="1.3" />
            <circle cx="50" cy="50" r="47" />
            <circle cx="50" cy="50" r="32" />
            <circle cx="50" cy="50" r="16" stroke-dasharray="1 1" />
            <path d="M50 0v34m0 32v34M0 50h34m32 0h34" />
            <Show when={boost()}>
              <circle
                cx="50"
                cy="50"
                r="16"
                fill="#439fff1c"
                stroke="#90d5ff"
                stroke-width=".6"
                pathLength="1"
                transform="rotate(-90 50 50)"
                stroke-dasharray={boost() / shieldDuration + ' 1'}
              />
            </Show>
            <Show when={props.fallback}>
              <For each={props.game.contacts} keyed={false}>
                {(c) => (
                  <Show when={c().health && c().firesIn < incoming}>
                    <line
                      x1={c().x}
                      y1={c().y}
                      x2="50"
                      y2="50"
                      stroke="#ff7566"
                      stroke-dasharray="1 1"
                      stroke-width=".35"
                    />
                  </Show>
                )}
              </For>
              <For each={props.game.wing} keyed={false}>
                {(f) => (
                  <g
                    transform={`translate(${f().x} ${f().y}) rotate(${(f().angle * 180) / Math.PI + 90}) scale(${fighterScale(f(), props.game)})`}
                    stroke="#6bffdf"
                  >
                    <path d="M-1.6 3.1 0 2.3 1.6 3.1" stroke-width=".65" />
                    <path d="M0 -3 2 2 0 1 -2 2Z" fill="#91ffdc" />
                  </g>
                )}
              </For>
              <For each={props.game.rounds} keyed={false}>
                {(r) => (
                  <Show when={r().age >= 0}>
                    <line
                      x1={r().from.x}
                      y1={r().from.y}
                      x2={props.game.contacts[r().target].x}
                      y2={props.game.contacts[r().target].y}
                      stroke="#a9ffff"
                      stroke-width=".7"
                      pathLength="1"
                      stroke-dasharray=".15 1"
                      stroke-dashoffset={0.15 - r().age / r().travel}
                    />
                  </Show>
                )}
              </For>
            </Show>
          </svg>
        </div>
      </Show>
      <Show when={props.fallback}>
        <div class="gm-standby">
          <Insignia />
        </div>
      </Show>
      <For each={props.game.contacts} keyed={false}>
        {(c, i) => (
          <div class="gm-lock" style={lock(i)}>
            <Show when={c().health}>
              <button
                aria-label={'Fire at raider ' + (i + 1)}
                aria-description={`${c().health} of ${c().armor} armor left. Fires in ${Math.ceil(c().firesIn)} seconds.`}
                aria-disabled={props.game.cooldown.rail > 0 ? 'true' : 'false'}
                data-priority={next() === i}
                data-incoming={c().firesIn < incoming}
                onClick={() => props.issue('rail', i)}
              >
                <Show when={props.fallback}>
                  <Glyph name="ship" />
                </Show>
                <span>
                  <i style={{ '--armor': c().armor }}>
                    <b style={{ width: (c().health / c().armor) * 100 + '%' }} />
                  </i>
                  <Show when={props.overview || c().firesIn < incoming}>{c().firesIn.toFixed(1)} s</Show>
                </span>
              </button>
            </Show>
            <Show when={props.fallback && props.game.time - c().hitAt < 0.6}>
              <i class="gm-impact" />
            </Show>
          </div>
        )}
      </For>
    </section>
  );
}
