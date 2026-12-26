import { For, Show, createSignal } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { SwingAsk, SwingCard } from '~/engine/helm-swing';
import { helmDistance } from '~/engine/helm-words';
import type { PassSketch } from '~/lib/flight/slingshot';
import './swing-planner.css';

// How near a pass may be asked for, and how far. The slider runs evenly in
// the logarithm, since a thousand km counts for more close in.
const NEAREST = 250;
const FARTHEST = 60_000;
const place = (km: number) => Math.log(km / NEAREST) / Math.log(FARTHEST / NEAREST);
const kmAt = (at: number) => {
  const km = NEAREST * (FARTHEST / NEAREST) ** at;
  const round = km < 1000 ? 50 : km < 10_000 ? 250 : 1000;
  return Math.round(km / round) * round;
};
const sides = [
  { side: 'behind', name: 'Behind', does: 'gains speed', title: 'Pass behind it, where it drags her along' },
  { side: 'ahead', name: 'Ahead of', does: 'loses speed', title: 'Pass ahead of it, where it holds her back' },
] as const;

/**
 * The pass close up. On the chart it is a speck beside the way there. That
 * world moves to the right, so what is left of it is behind it.
 */
function PassView(props: { of: PassSketch; name: string }) {
  const at = ([x, y]: readonly [number, number]) =>
    ((x / props.of.reach) * 26).toFixed(1) + ' ' + ((-y / props.of.reach) * 26).toFixed(1);
  const disc = () => Math.max(2, (props.of.radius / props.of.reach) * 26);
  return (
    <svg class="hs-close" viewBox="-40 -26 80 52" role="img" aria-label={'The pass of ' + props.name + ' close up'}>
      <path class="hs-way" d={'M' + (disc() + 3) + ' 0h9m-3.5 -3l3.5 3l-3.5 3'} />
      <circle class="hs-disc" r={disc()} />
      <path class="hs-path" d={'M' + props.of.points.map(at).join('L')} />
      <circle class="hs-low" r="2.2" transform={'translate(' + at(props.of.low) + ')'} />
    </svg>
  );
}

/**
 * The slingshot on the helm's card. First it is asked for: which world, on
 * which side, how near, and if the captain likes, when she leaves and how
 * long she burns. Taken up, it folds to the one line that matters next: the
 * time to the burn, the time to the cut, and how far she is off the plan.
 */
export function SwingPlanner(props: {
  card: SwingCard;
  /** Still being planned. Otherwise it is being flown. */
  planning: boolean;
  set: (ask: Partial<SwingAsk> & { best?: boolean }) => void;
  fly: (on: boolean) => void;
  drop: () => void;
  show: (what: 'course' | 'orbit') => void;
}) {
  // A slider follows the finger at once. The plan catches up a moment after.
  const [held, setHeld] = createSignal<{ of: 'pass' | 'leave' | 'burn'; at: number }>();
  const at = (of: 'pass' | 'leave' | 'burn', known: number) => (held()?.of === of ? held()!.at : known);
  const pass = () => at('pass', place(props.card.altitude));
  const slide = (of: 'pass' | 'leave' | 'burn', ask: (at: number) => Partial<SwingAsk>) => ({
    onInput: (event: InputEvent & { currentTarget: HTMLInputElement }) => {
      const value = event.currentTarget.valueAsNumber;
      setHeld({ of, at: value });
      props.set(ask(value));
    },
    onChange: () => setHeld(undefined),
    onBlur: () => setHeld(undefined),
  });
  const name = () => (props.card.worldName === 'Moon' ? 'the Moon' : props.card.worldName);
  return (
    <div class="hs" data-phase={props.card.phase} data-seeking={props.card.seeking}>
      <div class="hs-head">
        <b>Slingshot</b>
        <div class="hs-show" role="group" aria-label="Show on the chart">
          <button title="Take the chart out to the whole of the planned course" onClick={() => props.show('course')}>Course</button>
          <button title="Back to the orbit she is on" onClick={() => props.show('orbit')}>Orbit</button>
        </div>
        <button class="hs-drop" aria-label="Put the slingshot by" title="Put the slingshot by" onClick={() => props.drop()}>
          <Glyph name="close" size={13} />
        </button>
      </div>
      <Show
        when={props.planning}
        fallback={
          <Show when={props.card.flight}>
            {(flight) => (
              <div class="hs-flight" data-tone={flight().tone} role="status" aria-live="polite">
                <strong>{flight().head}</strong>
                <Show when={flight().what}><span>{flight().what}</span></Show>
                <Show when={flight().part !== undefined}>
                  <i class="hs-bar" aria-hidden="true"><i style={{ width: flight().part! * 100 + '%' }} /></i>
                </Show>
                <Show when={flight().off}><small data-tone={flight().offTone}>{flight().off}</small></Show>
                <button class="hs-adjust" onClick={() => props.fly(false)}>
                  {props.card.phase === 'past' ? 'Plan another' : 'Adjust'}
                </button>
              </div>
            )}
          </Show>
        }
      >
        <Show when={props.card.worlds.length > 1}>
          <label class="hs-world">
            <span>Past</span>
            <select aria-label="World to swing past" value={props.card.world} onChange={(event) => props.set({ world: event.currentTarget.value })}>
              <For each={props.card.worlds} keyed={false}>
                {(world) => <option value={world().id}>{world().name}</option>}
              </For>
            </select>
          </label>
        </Show>
        <div class="hs-sides" role="group" aria-label={'Which side of ' + name()}>
          <For each={sides}>
            {(item) => (
              <button
                aria-pressed={props.card.side === item.side ? 'true' : 'false'}
                title={item.title}
                onClick={() => props.set({ side: item.side })}
              >
                {item.name + ' ' + name()}
                <small>{item.does}</small>
              </button>
            )}
          </For>
        </div>
        <label class="hs-slide">
          <span>Pass at</span>
          <b>{helmDistance(held()?.of === 'pass' ? kmAt(pass()) : props.card.altitude)}</b>
          <input
            type="range" min="0" max="1" step="0.005"
            aria-label="Pass distance"
            aria-valuetext={helmDistance(props.card.altitude)}
            value={pass()}
            {...slide('pass', (value) => ({ altitude: kmAt(value) }))}
          />
        </label>
        <Show when={props.card.leave}>
          {(leave) => (
            <label class="hs-slide" title="Which time round her orbit she leaves on. The Moon moves on between them">
              <span>Leave</span>
              <b>{leave().text}</b>
              <input
                type="range" min="0" max={leave().laps - 1} step="1"
                aria-label="When she leaves"
                aria-valuetext={leave().text}
                value={at('leave', leave().lap)}
                {...slide('leave', (lap) => ({ lap }))}
              />
            </label>
          )}
        </Show>
        <Show when={props.card.burn}>
          {(burn) => (
            <label class="hs-slide" title="A longer burn gets there sooner and is bent less">
              <span>Burn</span>
              <b>{burn().text}</b>
              <input
                type="range" min="0" max="1" step="0.01"
                aria-label="How long she burns"
                aria-valuetext={burn().text}
                value={at('burn', burn().haste)}
                {...slide('burn', (haste) => ({ haste }))}
              />
            </label>
          )}
        </Show>
        <Show
          when={props.card.pass}
          fallback={<p class="hs-pass" role="status">{props.card.seeking ? 'Looking for the burn, up to half a month ahead…' : props.card.note}</p>}
        >
          {(gives) => (
            <p class="hs-pass" data-tone={gives().tone} role="status">
              <b>{gives().text}</b>
              <small>{gives().detail}</small>
              <Show when={props.card.note}><em>{props.card.note}</em></Show>
              <Show when={gives().close}>{(close) => <PassView of={close()} name={name()} />}</Show>
            </p>
          )}
        </Show>
        <div class="hs-go">
          <button class="hh-go" disabled={!props.card.go || props.card.seeking} onClick={() => props.fly(true)}>
            <Glyph name="rocket" size={16} />
            <span>
              {props.card.seeking ? 'Working it out…' : 'Fly this slingshot'}
              <small>{props.card.go}</small>
            </span>
          </button>
          <Show when={props.card.leave}>
            <button class="hs-best" title="Let the helm choose when she leaves and how long she burns" onClick={() => props.set({ best: true })}>Best</button>
          </Show>
        </div>
      </Show>
    </div>
  );
}
