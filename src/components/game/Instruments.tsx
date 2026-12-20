import { For, Show } from 'solid-js';
import { ports, type Patrol } from '~/lib/game/patrol';
import { planetMap } from '~/lib/astro/planet-map';
import type { Layout, Overlay } from '~/lib/game/layout';

export function Insignia() {
  return (
    <svg viewBox="0 0 48 40" width="44" height="38" aria-hidden="true" fill="currentColor">
      <path d="M24 1 36 35 24 27 12 35ZM24 12l-4 13 4-3 4 3Z" fill-rule="evenodd" />
      <path d="m0 12 15 7-2 5-9-6zm48 0-15 7 2 5 9-6zM5 22l7 4-2 5zm38 0-7 4 2 5z" />
      <path d="m24 30 3 2-3 7-3-7Z" />
    </svg>
  );
}

export function Credit() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="m12 2 9 5v10l-9 5-9-5V7Z" />
      <path d="m16 10-4-2-3.5 2v4l3.5 2 4-2" />
    </svg>
  );
}

export function Globe(props: { id: string }) {
  return <i class="gm-globe" style={{ 'background-image': 'url(' + planetMap(props.id, true) + ')' }} />;
}

export function Radar(props: { game: Patrol; open: () => void }) {
  return (
    <button class="gm-radar" aria-label="Open tactical radar" onClick={() => props.open()}>
      <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="80" cy="80" r="72" stroke-opacity=".48" />
        <circle cx="80" cy="80" r="68" stroke-dasharray="1 3.27" stroke-width="3" stroke-opacity=".6" />
        <circle cx="80" cy="80" r="49" stroke-opacity=".32" />
        <circle cx="80" cy="80" r="25" stroke-opacity=".38" />
        <path d="M80 9v142M9 80h142" stroke-opacity=".35" stroke-dasharray="2 3" />
        <path d="M80 2v12m0 132v12M2 80h12m132 0h12" stroke-width="2" />
        <path d="m80 71 6 16-6-3-6 3Z" fill="currentColor" />
        <path d="M29 56l5-4 4 5-5 4zm29 62 4-4 4 4-4 4Z" fill="currentColor" stroke="none" />
        <Show when={props.game.progress < 1}>
          <path d="m111 32 5 5-5 5-5-5Z" stroke="#ffca70" stroke-width="2" />
        </Show>
        <For each={props.game.contacts} keyed={false}>
          {(c) => (
            <Show when={c().health}>
              <circle cx={c().x * 1.6} cy={c().y * 1.6} r="3" fill="#ff695d" stroke="none" />
            </Show>
          )}
        </For>
      </svg>
    </button>
  );
}

const meters = {
  Hull: 'M12 2 3 6v6l9 10 9-10V6ZM3 6l9 5 9-5m-9 5v11',
  Shields: 'M12 2 3 5v6c0 5 5 9 9 11 4-2 9-6 9-11V5Z',
  Fuel: 'M4 21V3h10v18M2 21h14M4 10h10m0 3h2c4 0 0 6 4 6 1 0 1-1 1-2V8l-4-4m1 1v4h3',
};
export function Meter(props: { name: keyof typeof meters; value: number; color: string }) {
  return (
    <div class="gm-meter" style={{ '--meter': props.color }}>
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="1.8"
        aria-hidden="true"
      >
        <path d={meters[props.name]} />
      </svg>
      {props.name}
      <i>
        <b style={{ width: props.value + '%' }} />
      </i>
      <span>{props.value}%</span>
    </div>
  );
}

type ChartProps = { game: Patrol; box: Layout; overlay?: Overlay; fallback: boolean };
export function Navigation(props: ChartProps & { select: (id: number) => void }) {
  const points = () => props.overlay?.map ?? props.box.map;
  const from = () => points()[props.game.save.home];
  const to = () => points()[props.game.target];
  const x = () => props.overlay?.ship.x ?? from().x + (to().x - from().x) * props.game.progress;
  const y = () => props.overlay?.ship.y ?? from().y + (to().y - from().y) * props.game.progress;
  const ring = () => (props.overlay?.ship.r ?? 3) * 1.48;
  return (
    <section
      class="gm-chart gm-navigation"
      aria-label="Delivery routes"
      style={{ opacity: props.overlay?.navigation ?? 1 }}
    >
      <svg width="100%" height="100%" fill="none" aria-hidden="true">
        <defs>
          <mask id="gm-lane-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={props.box.w} height={props.box.h}>
            <rect width="100%" height="100%" fill="white" />
            <For each={points()} keyed={false}>
              {(point) => <circle cx={point().x} cy={point().y} r={point().r + 6} fill="black" />}
            </For>
            <circle cx={x()} cy={y()} r={ring()} fill="black" />
          </mask>
        </defs>
        <g mask="url(#gm-lane-mask)">
          <For each={points()} keyed={false}>
            {(point) => (
              <>
                <circle cx={point().x} cy={point().y} r={point().r * 1.6} stroke="#8ac4fa38" />
                <line
                  x1={from().x}
                  y1={from().y}
                  x2={point().x}
                  y2={point().y}
                  stroke="#98cbed40"
                  stroke-dasharray="3 7"
                />
              </>
            )}
          </For>
          <line x1={x()} y1={y()} x2={to().x} y2={to().y} stroke="#ffc96b" stroke-dasharray="5 6" stroke-width="2" />
          <line x1={from().x} y1={from().y} x2={x()} y2={y()} stroke="var(--cyan)" stroke-width="2" />
        </g>
        <circle cx={x()} cy={y()} r={ring()} stroke="var(--cyan)" stroke-dasharray="3 4" />
      </svg>
      <For each={ports}>
        {(port, i) => (
          <button
            class="gm-node"
            disabled={props.game.phase !== 'ready' || props.game.save.home === i()}
            aria-label={props.game.save.home === i() ? 'Origin ' + port.name : 'Select ' + port.name}
            aria-pressed={props.game.target === i() ? 'true' : 'false'}
            data-home={props.game.save.home === i()}
            style={{
              left: points()[i()].x + 'px',
              top: points()[i()].y + 'px',
              '--d': points()[i()].r * 2 + 'px',
            }}
            onClick={() => props.select(i())}
          >
            <Show when={props.fallback}>
              <Globe id={port.id} />
            </Show>
            <span>
              {port.name}
              <small>{props.game.save.home === i() ? 'Origin' : '+' + port.reward + ' CR'}</small>
            </span>
          </button>
        )}
      </For>
    </section>
  );
}
