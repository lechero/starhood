import { For, Match, Show, Switch, createMemo, createSignal } from 'solid-js';
import { hulls } from '~/engine/black-ship/hulls';
import { figures } from '../figures';
import { shapeOf } from './from-above';
import { BattleMap } from './BattleMap';

// The pictures of the technology pages. Each answers the question of its page
// with something to push or to press. All of them stand still at first.

const outlineOf = (hull: keyof typeof hulls) =>
  shapeOf(
    hulls[hull]?.spec.outline ?? [
      [60, 0, 0],
      [60, 0, 0],
    ],
  );
const noir = outlineOf('tbs-noir-navio');
const round = (n: number, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits });

/** Warm her up, and the scan stops sliding off. */
function Stealth() {
  const [heat, warm] = createSignal(0.08);
  const seen = createMemo(() => Math.max(0, Math.min(1, (heat() - 0.3) / 0.5)));
  const words = createMemo(() =>
    heat() < 0.3
      ? 'Cold. The scan slides off, and she looks like empty sky.'
      : heat() < 0.6
        ? 'Warm. A patch of sky is a little too bright, and somebody might wonder.'
        : heat() < 0.85
          ? 'Hot guns, hot engines. Everybody can see that something is there.'
          : 'Hot. The skin no longer helps. Every missile finds her.',
  );
  return (
    <div class="en-idea">
      <svg viewBox="0 0 1000 420" role="img" aria-label={'A scan meets a black ship. ' + words()}>
        <defs>
          <radialGradient id="en-heat">
            <stop offset="0" stop-color="#ff8a4a" stop-opacity=".75" />
            <stop offset="1" stop-color="#ff8a4a" stop-opacity="0" />
          </radialGradient>
        </defs>
        <For each={[60, 120, 180, 240]}>
          {(r) => (
            <path class="en-wave" d={`M${90 + r} ${210 - r * 0.62}Q${90 + r * 1.35} 210 ${90 + r} ${210 + r * 0.62}`} />
          )}
        </For>
        {/* What comes back to the scanner, and what goes elsewhere. */}
        <g class="en-wave" style={{ opacity: seen() }}>
          <path d="M430 170Q330 210 430 250M380 185Q320 210 380 235" stroke="#ffd799" />
        </g>
        <g class="en-wave" style={{ opacity: 1 - seen() }}>
          <path d="M470 120Q620 60 860 40M470 300Q620 360 860 384" />
        </g>
        <ellipse cx="600" cy="210" rx="250" ry="140" fill="url(#en-heat)" style={{ opacity: heat() }} />
        <path
          d={noir.path}
          transform="translate(420 210) scale(.38)"
          fill={`color-mix(in srgb, #ff9d5c ${round(heat() * 80)}%, #1b2030)`}
          stroke="#6a6f9a"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
          style={{ opacity: 0.12 + 0.88 * Math.max(seen(), heat() * 0.6) }}
        />
        <circle cx="62" cy="210" r="16" fill="#83e5ff" />
        <text x="62" y="252" text-anchor="middle">
          Scanner
        </text>
      </svg>
      <label class="en-play">
        Cold{' '}
        <input
          aria-label="Heat of the ship"
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={heat()}
          onInput={(e) => warm(e.currentTarget.valueAsNumber)}
        />{' '}
        Hot
      </label>
      <p role="status">{words()}</p>
    </div>
  );
}

/** Kilometers a second, worked out from the clock of the scene at Wood Shaft. */
const beamSpeed = 50_000;
/** How long each needs to move out of the way. Our own estimate, and the book agrees on the order. */
const targets = [
  { name: 'Fighter', hull: 'tbs-drazzan-fighter', needs: 0.4 },
  { name: 'Destroyer', hull: 'tbs-drazzan-destroyer', needs: 1.6 },
  { name: 'Cruiser', hull: 'tbs-drazzan-cruiser', needs: 5 },
  { name: 'Station', hull: 'tbs-wood-shaft', needs: Infinity },
] as const;
function Beam() {
  const [far, move] = createSignal(150);
  const [target, aim] = createSignal<(typeof targets)[number]>(targets[2]);
  const takes = createMemo(() => (far() * 1000) / beamSpeed);
  const hit = createMemo(() => target().needs > takes());
  const x = createMemo(() => 330 + (far() / 300) * 560);
  const shape = createMemo(() => outlineOf(target().hull));
  return (
    <div class="en-idea">
      <svg
        viewBox="0 0 1000 300"
        role="img"
        aria-label={`${target().name} at ${round(far())} thousand kilometers. The beam ${hit() ? 'hits' : 'misses'}.`}
      >
        <path d={noir.path} transform="translate(30 150) scale(.2)" fill="#565a86" />
        <path class="en-beam" d={`M232 150H${hit() ? x() : 990}`} />
        <g class="en-slide" style={{ transform: `translate(${x()}px, ${hit() ? 150 : 82}px)` }}>
          <path d={shape().path} transform="scale(-.09 .09) translate(-500 0)" fill={hit() ? '#ff9179' : '#8a7354'} />
        </g>
        <Show when={hit()}>
          <circle cx={x()} cy="150" r="34" fill="#9fdcff" fill-opacity=".45" />
        </Show>
        <path class="en-measure" d={`M232 240H${x()}M232 232V248M${x()} 232V248`} />
        <text x={(232 + x()) / 2} y="272" text-anchor="middle">
          {round(far())},000 km
        </text>
      </svg>
      <label class="en-play">
        Near{' '}
        <input
          aria-label="Distance in thousand kilometers"
          type="range"
          min="10"
          max="300"
          step="5"
          value={far()}
          onInput={(e) => move(e.currentTarget.valueAsNumber)}
        />{' '}
        Far
      </label>
      <div class="en-views" role="group" aria-label="Target">
        <For each={targets}>
          {(t) => (
            <button aria-pressed={target() === t ? 'true' : 'false'} onClick={() => aim(t)}>
              {t.name}
            </button>
          )}
        </For>
      </div>
      <p role="status">
        The beam needs {round(takes(), 1)} seconds.{' '}
        {target().needs === Infinity
          ? 'A station cannot move. It hits.'
          : `A ${target().name.toLowerCase()} needs about ${target().needs} to get out of the way. It ${hit() ? 'hits' : 'misses'}.`}
      </p>
      <p class="en-note">The speed is worked out from the story. The seconds to dodge are our own estimate.</p>
    </div>
  );
}

type Side = { layers: readonly number[]; hull: number };
/** What is left of a blow when a layer breaks does not reach the next one. */
function strike(side: Side, blow: number): Side {
  const at = side.layers.findIndex((left) => left > 0);
  if (at < 0) return { ...side, hull: side.hull + blow };
  const layers = side.layers.map((left, i) => (i === at ? Math.max(0, left - blow) : left));
  const over = blow - side.layers[at];
  // One plain shield lets the rest through to the hull. A layer below it stops the rest.
  return { layers, hull: side.hull + (at === layers.length - 1 && over > 0 ? over : 0) };
}
const fresh = { plain: { layers: [100], hull: 0 }, twin: { layers: [50, 50], hull: 0 } } satisfies Record<string, Side>;
function Shields() {
  const [sides, set] = createSignal<{ plain: Side; twin: Side }>(fresh);
  const [last, say] = createSignal('Both ships start with the same 100 points. Hit them.');
  const fire = (blow: number, times: number, what: string) => {
    let { plain, twin } = sides();
    for (let i = 0; i < times; i++) [plain, twin] = [strike(plain, blow), strike(twin, blow)];
    set({ plain, twin });
    say(`${what} Damage to the hull: ${plain.hull} behind one shield, ${twin.hull} behind two layers.`);
  };
  const rows = [
    ['plain', 'One shield'],
    ['twin', 'Two layers'],
  ] as const;
  return (
    <div class="en-idea">
      <div class="en-shields">
        <For each={rows}>
          {([id, name]) => (
            <div>
              <b>{name}</b>
              <For each={sides()[id].layers} keyed={false}>
                {(left, i) => (
                  <span
                    role="meter"
                    aria-label={`${name}, layer ${i + 1}`}
                    aria-valuemin="0"
                    aria-valuemax={100 / fresh[id].layers.length}
                    aria-valuenow={left()}
                    style={{
                      '--full': (left() * fresh[id].layers.length) / 100,
                      'flex-grow': 100 / fresh[id].layers.length,
                    }}
                  >
                    {left()}
                  </span>
                )}
              </For>
              <small>Hull damage {sides()[id].hull}</small>
            </div>
          )}
        </For>
      </div>
      <div class="en-views" role="group" aria-label="Weapons">
        <button onClick={() => fire(4, 10, 'Ten small missiles.')}>Ten missiles</button>
        <button onClick={() => fire(120, 1, 'One slug of a rail gun.')}>One rail gun slug</button>
        <button
          onClick={() => {
            set(fresh);
            say('Both shields are full again.');
          }}
        >
          Start again
        </button>
      </div>
      <p role="status">{last()}</p>
    </div>
  );
}

const pilots = [
  {
    name: 'Noble with an implant',
    joined: true,
    by: 'The implant joins a noble to the ship. Nobody else may have one.',
  },
  {
    name: 'Commoner, no implant',
    joined: false,
    by: 'Without an implant there are only screens and people who shout.',
  },
  {
    name: 'Anybody in the chair',
    joined: true,
    by: 'The chair does the joining itself. It does not ask who sits down.',
  },
] as const;
const nerves = [
  { name: 'Cameras', x: 0.93, y: 0 },
  { name: 'Guns', x: 0.62, y: -40 },
  { name: 'Reactor', x: 0.3, y: 34 },
  { name: 'Engines', x: 0.05, y: 0 },
] as const;
function Chair() {
  const [pilot, seat] = createSignal<(typeof pilots)[number]>(pilots[0]);
  return (
    <div class="en-idea">
      <svg viewBox="0 -40 1000 420" role="img" aria-label={pilot().name + '. ' + pilot().by}>
        <path
          d={noir.path}
          transform="translate(170 110) scale(.66)"
          fill="#1d2433"
          stroke="#6a6f9a"
          vector-effect="non-scaling-stroke"
        />
        <For each={nerves}>
          {(n) => (
            <>
              <path
                class="en-nerve"
                data-on={pilot().joined}
                d={`M500 268C500 200 ${170 + 660 * n.x} 220 ${170 + 660 * n.x} ${110 + n.y}`}
              />
              <circle cx={170 + 660 * n.x} cy={110 + n.y} r="8" fill={pilot().joined ? '#77e9c2' : '#55677a'} />
              <text x={170 + 660 * n.x} y={n.y < 0 ? 44 : 78 + n.y} text-anchor="middle">
                {n.name}
              </text>
            </>
          )}
        </For>
        <g transform="translate(500 372) scale(1.04)">
          <path d={figures['tbs-human']!.path} fill={pilot().joined ? '#77e9c2' : '#8ba0b3'} />
        </g>
      </svg>
      <div class="en-views" role="group" aria-label="Who commands">
        <For each={pilots}>
          {(p) => (
            <button aria-pressed={pilot() === p ? 'true' : 'false'} onClick={() => seat(p)}>
              {p.name}
            </button>
          )}
        </For>
      </div>
      <p role="status">{pilot().by}</p>
    </div>
  );
}

const implants = [
  {
    name: 'Delaxis',
    y: -66,
    x: 0,
    does: 'Along the spine. Dulls pain, speeds up reactions, helps a tired body to recover.',
  },
  {
    name: 'Onoro',
    y: -94,
    x: 0,
    does: 'At the back of the head. Receives orders and cannot answer. Works within 100 km of a relay.',
  },
  {
    name: 'Kinor',
    y: -74,
    x: 3,
    does: 'Near the heart. Breaks and mends the bones in tiny steps, so that they bear a hard turn.',
  },
] as const;
function Implants() {
  const [chosen, choose] = createSignal<(typeof implants)[number]>(implants[0]);
  return (
    <div class="en-idea">
      <svg viewBox="-70 -108 140 112" role="img" aria-label={`${chosen().name}. ${chosen().does}`}>
        <path d={figures['tbs-human']!.path} fill="#33485c" />
        <Show when={chosen().name === 'Delaxis'}>
          <path d="M0-84V-50" stroke="#ff9fb2" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 3.4" />
        </Show>
        <For each={implants}>
          {(i) => (
            <circle
              cx={i.x}
              cy={i.y}
              r={chosen() === i ? 3.4 : 1.8}
              fill={chosen() === i ? '#ff9fb2' : '#a1b6cd'}
              stroke="#050d19"
              stroke-width=".6"
            />
          )}
        </For>
      </svg>
      <div class="en-views" role="group" aria-label="Implants">
        <For each={implants}>
          {(i) => (
            <button aria-pressed={chosen() === i ? 'true' : 'false'} onClick={() => choose(i)}>
              {i.name}
            </button>
          )}
        </For>
      </div>
      <p role="status">{chosen().does}</p>
    </div>
  );
}

/** Where the well is flat enough, on a line from 0 at the star to 1. */
const shore = 0.62;
const depth = (at: number) => 40 + 190 / (1 + 26 * at * at);
function Jumps() {
  const [at, fly] = createSignal(0.25);
  const [gone, jump] = createSignal(false);
  const free = createMemo(() => at() >= shore);
  const x = (part: number) => 90 + 820 * part;
  const line = [...Array(83)].map((_, i) => `${x(i / 82).toFixed(0)} ${depth(i / 82).toFixed(1)}`).join('L');
  const words = createMemo(() =>
    gone()
      ? 'She is gone. The mark that she leaves stays, and no skin can hide it.'
      : free()
        ? 'Gravity is weak out here. She can jump.'
        : 'Too deep in the gravity of the star. She has to fly on.',
  );
  return (
    <div class="en-idea">
      <svg viewBox="0 0 1000 330" role="img" aria-label={'A star, a gravity well and a ship. ' + words()}>
        <rect x={x(shore)} y="14" width={x(1) - x(shore)} height="250" fill="#c3b2ff" fill-opacity=".09" />
        <text x={(x(shore) + x(1)) / 2} y="300" text-anchor="middle">
          Here a ship can jump
        </text>
        <path class="en-well" d={'M' + line} />
        <circle cx="90" cy="250" r="34" fill="#ffcf8a" />
        <Show
          when={!gone()}
          fallback={
            <g class="en-mark">
              <circle cx={x(at())} cy={depth(at()) - 16} r="10" />
              <circle cx={x(at())} cy={depth(at()) - 16} r="22" />
              <circle cx={x(at())} cy={depth(at()) - 16} r="36" />
            </g>
          }
        >
          <path
            d={noir.path}
            transform={`translate(${x(at()) - 34} ${depth(at()) - 18}) scale(.068)`}
            fill={free() ? '#c3b2ff' : '#8ba0b3'}
          />
        </Show>
      </svg>
      <label class="en-play">
        Star{' '}
        <input
          aria-label="Distance from the star"
          type="range"
          min="0.12"
          max="0.96"
          step="0.01"
          value={at()}
          onInput={(e) => {
            jump(false);
            fly(e.currentTarget.valueAsNumber);
          }}
        />{' '}
        Open space
      </label>
      <div class="en-views">
        <button disabled={!free() || gone()} onClick={() => jump(true)}>
          Jump
        </button>
      </div>
      <p role="status">{words()}</p>
    </div>
  );
}

export function Idea(props: { id: string; open: (id: string) => void }) {
  return (
    <Switch>
      <Match when={props.id === 'stealth'}>
        <Stealth />
      </Match>
      <Match when={props.id === 'pulse-beam'}>
        <Beam />
      </Match>
      <Match when={props.id === 'shields'}>
        <Shields />
      </Match>
      <Match when={props.id === 'mines'}>
        <BattleMap id="ambush" forces={false} open={props.open} />
      </Match>
      <Match when={props.id === 'chair'}>
        <Chair />
      </Match>
      <Match when={props.id === 'implants'}>
        <Implants />
      </Match>
      <Match when={props.id === 'jumps'}>
        <Jumps />
      </Match>
    </Switch>
  );
}
