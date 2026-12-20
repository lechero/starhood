import { For, Show } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { ports, position, priority, type Patrol } from '~/lib/game/patrol';
import { planetMap } from '~/lib/astro/planet-map';
import type { Layout } from '~/lib/game/layout';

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
          {(c, i) => (
            <Show when={c().health}>
              <circle
                cx={position(i, props.game.contacts.length).x * 1.6}
                cy={position(i, props.game.contacts.length).y * 1.6}
                r="3"
                fill="#ff695d"
                stroke="none"
              />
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

type ChartProps = { game: Patrol; box: Layout; fallback: boolean };
export function Navigation(props: ChartProps & { select: (id: number) => void }) {
  const from = () => props.box.map[props.game.save.home];
  const to = () => props.box.map[props.game.target];
  const x = () => from().x + (to().x - from().x) * props.game.progress;
  const y = () => from().y + (to().y - from().y) * props.game.progress;
  return (
    <section class="gm-chart gm-navigation" aria-label="Delivery routes">
      <svg width="100%" height="100%" fill="none" aria-hidden="true">
        <For each={props.box.map}>
          {(point) => (
            <>
              <circle cx={point.x} cy={point.y} r={point.r * 1.6} stroke="#8ac4fa38" />
              <line x1={from().x} y1={from().y} x2={point.x} y2={point.y} stroke="#98cbed40" stroke-dasharray="3 7" />
            </>
          )}
        </For>
        <line x1={x()} y1={y()} x2={to().x} y2={to().y} stroke="#ffc96b" stroke-dasharray="5 6" stroke-width="2" />
        <line x1={from().x} y1={from().y} x2={x()} y2={y()} stroke="var(--cyan)" stroke-width="2" />
        <circle cx={x()} cy={y()} r="5" fill="var(--cyan)" />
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
              left: props.box.map[i()].x + 'px',
              top: props.box.map[i()].y + 'px',
              '--d': props.box.map[i()].r * 2 + 'px',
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

export function Tactical(props: ChartProps & { shoot: (id: number) => void }) {
  const count = () => props.game.contacts.length;
  const at = (i: number) => position(i, count());
  const shot = () => props.game.shot;
  const hit = () => props.game.hit;
  return (
    <section
      class="gm-chart gm-tactical"
      aria-label="Defense perimeter"
      style={{ width: props.box.size + 'px', top: props.box.y + 'px' }}
    >
      <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width=".18" aria-hidden="true">
        <circle cx="50" cy="50" r="49" stroke-dasharray=".22 1.063" stroke-width="1.3" />
        <circle cx="50" cy="50" r="47" />
        <circle cx="50" cy="50" r="32" />
        <circle cx="50" cy="50" r="16" stroke-dasharray="1 1" />
        <path d="M50 0v34m0 32v34M0 50h34m32 0h34" />
        <Show when={shot() && shot()!.age < 0.4}>
          <line
            x1="50"
            y1="50"
            x2={at(shot()!.id).x}
            y2={at(shot()!.id).y}
            stroke="#a9ffff"
            stroke-width=".8"
            opacity={1 - shot()!.age * 2.5}
          />
        </Show>
        <Show when={hit() && hit()!.age < 0.45}>
          <line x1={at(hit()!.id).x} y1={at(hit()!.id).y} x2="50" y2="50" stroke="#ff7461" stroke-width=".6" />
          <circle cx="50" cy="50" r="14" fill="#5ed5ff33" stroke="#91eaff" stroke-width=".8" />
        </Show>
      </svg>
      <Show when={props.fallback}>
        <div class="gm-standby">
          <Insignia />
        </div>
      </Show>
      <For each={props.game.contacts} keyed={false}>
        {(c, i) => (
          <div class="gm-lock" style={{ left: at(i).x + '%', top: at(i).y + '%' }}>
            <Show when={c().health}>
              <button
                aria-label={'Fire at raider ' + (i + 1)}
                data-priority={priority(props.game)?.id === i}
                onClick={() => props.shoot(i)}
              >
                <Show when={props.fallback}>
                  <Glyph name="ship" />
                </Show>
                <span>
                  {c().health > 1 ? '◆◆' : '◆'} {c().firesIn.toFixed(1)} s
                </span>
              </button>
            </Show>
            <Show when={shot()?.id === i && shot()!.age < 0.6}>
              <i class="gm-impact" />
            </Show>
          </div>
        )}
      </For>
    </section>
  );
}
