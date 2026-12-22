import { For, Show } from 'solid-js';
import { driveOffsets, section } from '~/engine/aurora/profile';
import { bay } from '~/engine/aurora/airframes';
import { turrets } from '~/engine/aurora/fittings';
import { decks } from '~/engine/aurora/interior/layout';
import { locationOf } from '~/engine/aurora/systems';
import { manifest, mains, engines, type SystemId } from '~/lib/flight/aurora/manifest';
import type { Distribution } from '~/lib/flight/aurora/grid';

const waterline = Array.from({ length: 119 }, (_, i) => section(2 * i - 118));
function outline(scale: number) {
  const points = waterline.map((s) => [s.x, s.w * scale]);
  return (
    'M' +
    [...points, ...points.reverse().map(([x, y]) => [x, -y])].map(([x, y]) => x + ',' + y.toFixed(2)).join('L') +
    'Z'
  );
}
const hull = outline(1),
  rim = outline(0.88);
const frames = waterline.filter((_, i) => i % 4 === 0);
// Structure and bus lines keep a fixed fraction of the half beam.
const contour = (scale: number, from: number, to: number) =>
  'M' +
  waterline
    .filter((s, i) => i % 3 === 0 && s.x >= from && s.x <= to)
    .map((s) => s.x + ' ' + (s.w * scale).toFixed(1))
    .join('L');
const frame = contour(0.66, -112, 113),
  bus = contour(0.45, -109, 105) + 'M-95 5H65';
// Port to starboard, as the engines are numbered. The outer ports stand ahead.
const ports = [...driveOffsets].reverse().map((y) => ({ x: Math.abs(y) > 10 ? -112 : -117, y }));
const guns = turrets.filter((gun) => gun.side > 0);
const berths = (bay.fore - bay.aft) / 6;
function position(id: SystemId) {
  const f = locationOf(id);
  if (f.level !== 'room') return { x: 79.3, y: 0 };
  return decks[f.deck].rooms[f.room];
}
const labels = [
  ['d1', 'DRIVES', 8, 44, -108, 20],
  ['r1', 'POWER', 8, 187, -63, -10],
  ['array', 'JUMP', 302, 22, -21, 0],
  ['rails', 'WEAPONS', 334, 201, 8, -12],
  ['eagles', 'FLIGHT', 657, 41, 60, 11],
  ['bridge', 'BRIDGE', 657, 186, 79, 0],
] as const;
const chips = [
  'bridge',
  'computer',
  'ops',
  'rails',
  'pd',
  'tubes',
  'missiles',
  'plasma',
  'repair',
  'nav',
  'lab',
  'air',
  'cooling',
  'eagles',
  'petrels',
  'array',
  'bus',
  'cargo',
  'shield',
  'feed',
  'gravity',
] as const;
const bands = Array.from({ length: 6 }, (_, i) => i);
export function SystemsMap(props: {
  grid: Distribution;
  selected: SystemId;
  pick: (id: SystemId) => void;
  flash: boolean;
}) {
  const tint = (id: SystemId) => {
    const r = props.grid.rows[id];
    return r.status === 'Isolated' ? '#557184' : !r.online ? '#ff6460' : r.health < 100 ? '#ffbf68' : '#61e6ec';
  };
  const selected = () => position(props.selected);
  return (
    <svg
      class="as-map"
      viewBox="0 0 740 222"
      role="img"
      aria-label="Aurora power map, stern to bow"
      data-jump={props.flash}
    >
      <defs>
        <pattern id="grid-lines" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0V22" fill="none" stroke="#1b3548" stroke-width=".65" />
        </pattern>
        <linearGradient id="ship-fill" x2="0" y2="1">
          <stop stop-color="#37536c" />
          <stop offset=".48" stop-color="#142d43" />
          <stop offset="1" stop-color="#283f59" />
        </linearGradient>
        <linearGradient id="drive-wake">
          <stop stop-color="#48d6ff" stop-opacity="0" />
          <stop offset="1" stop-color="#48d6ff" stop-opacity=".85" />
        </linearGradient>
      </defs>
      <rect width="740" height="222" fill="url(#grid-lines)" />
      <g transform="translate(371 111) scale(2.17 -2.17)" stroke-width=".46">
        <path
          d={hull}
          transform="scale(1.09 1.17)"
          fill="none"
          stroke="#41bbff"
          stroke-dasharray="2 2"
          opacity={props.grid.shield / 130}
        />
        <path d={hull} fill="url(#ship-fill)" stroke="#94bdd8" />
        <path d={rim} fill="#0c2336" stroke="#426988" />
        <For each={frames}>{(s) => <path d={'M' + s.x + ' ' + -s.w * 0.96 + 'v' + s.w * 1.92} stroke="#2e526e" />}</For>
        <For each={[-1, 1]}>
          {(side) => (
            <g transform={'scale(1 ' + side + ')'}>
              <path
                d={frame}
                stroke="#527c95"
                stroke-width="2"
                fill="none"
              />
              <path
                d={bus}
                stroke={tint('bus')}
                opacity=".58"
                fill="none"
                stroke-width=".9"
              />
              <path d="M-82 33H-55M-106 22H-95M-12 19H24M48 24H76" stroke="#a1cde0" stroke-dasharray="3 1" />
              <For each={bands}>
                {(i) => (
                  <g>
                    <rect x={-91 + 7 * i} y="21" width="5.6" height="6" fill="#243f57" stroke="#6892a9" />
                    <rect x={-89.8 + 7 * i} y="22" width="3" height="1" fill={tint('cooling')} />
                    <rect x={8.4 + 2.6 * i} y="2" width="1.8" height="7.4" fill="#4a7188" />
                    <rect
                      x={bay.aft + berths * i}
                      y={bay.inner + 0.4}
                      width={berths - 1}
                      height={bay.outer - bay.inner - 0.8}
                      fill="#1c4154"
                      stroke={tint('eagles')}
                    />
                    <path d={'M' + (bay.aft + 1.2 + berths * i) + ' 13.4l3 -2 -3 -2z'} fill={tint('eagles')} />
                  </g>
                )}
              </For>
              <For each={guns}>
                {(gun) => (
                  <g stroke={tint('rails')} fill="#152934">
                    <circle cx={gun.x} cy={gun.y} r="2.4" />
                    <path d={'M' + gun.x + ' ' + (gun.y - 0.7) + 'v5m1.4 -5v5'} />
                  </g>
                )}
              </For>
            </g>
          )}
        </For>
        <path d="M-105 0H103" stroke={tint('bus')} stroke-width="1.25" class="as-flow" stroke-dasharray="6 2" />
        <For each={engines}>
          {(id, i) => (
            <g
              transform={'translate(' + ports[i()].x + ' ' + ports[i()].y + ')'}
              onClick={() => props.pick(id)}
              class="as-pick"
            >
              <Show when={props.grid.rows[id].online}>
                <path d="M-4 -3H-18V3H-4Z" fill="url(#drive-wake)" />
              </Show>
              <rect x="-3" y="-4.2" width="25" height="8.4" rx="1" fill="#061525" stroke={tint(id)} />
              <For each={bands}>
                {(n) => (
                  <rect x={n * 3.4} y="-3.3" height="6.6" width="1.8" fill={tint(id)} opacity={0.88 - n * 0.09} />
                )}
              </For>
            </g>
          )}
        </For>
        <For each={mains}>
          {(id) => (
            <g
              class="as-pick"
              transform={'translate(' + position(id).x + ' ' + position(id).y + ')'}
              onClick={() => props.pick(id)}
            >
              <circle r="7.2" fill="#091b2b" stroke={tint(id)} stroke-width="1.2" />
              <circle r="5.1" fill="#173e54" stroke={tint(id)} stroke-dasharray="2 .6" />
              <circle r="3.3" fill={tint(id)} />
            </g>
          )}
        </For>
        <For each={chips}>
          {(id) => (
            <g
              class="as-pick"
              transform={'translate(' + position(id).x + ' ' + position(id).y + ')'}
              onClick={() => props.pick(id)}
            >
              <rect x="-4" y="-2.5" width="8" height="5" rx=".8" fill="#112d3d" stroke={tint(id)} />
              <path d="M-2.8 0h5.6" stroke={tint(id)} stroke-width="1" />
            </g>
          )}
        </For>
        <g transform={'translate(' + selected().x + ' ' + selected().y + ')'} pointer-events="none">
          <circle r="10.6" fill="#ffb05325" stroke="#ffbf70" stroke-width=".91" />
          <path d="M0 -14v5M0 14v-5M-14 0h5M14 0h-5" stroke="#ffbf70" stroke-width="1.3" />
        </g>
      </g>
      <For each={labels}>
        {([id, name, x, y, u, v]) => (
          <g class="as-pick" onClick={() => props.pick(id)}>
            <path
              d={'M' + (x + 36) + ' ' + y + ' L' + (371 + u * 2.17) + ' ' + (111 - v * 2.17)}
              stroke="#7eaac1"
              stroke-width=".85"
            />
            <rect x={x} y={y - 11} width="74" height="22" fill="#061321" rx="4" stroke={tint(id)} />
            <text x={x + 37} y={y + 4} text-anchor="middle" fill={props.selected === id ? '#ffbf70' : tint(id)}>
              {name}
            </text>
            <title>{manifest[id].name}</title>
          </g>
        )}
      </For>
    </svg>
  );
}
