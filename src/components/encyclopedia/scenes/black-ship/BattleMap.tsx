import { For, Show, createMemo, createSignal } from 'solid-js';
import { battles, type Shot, type Step, type Unit } from '~/data/black-ship/battles';
import { blackShipSize } from '~/engine/black-ship-fleet';
import { hulls } from '~/engine/black-ship/hulls';
import { shapeOf } from '../from-above';
import { ShipRows, type Row } from '../ShipRows';

const tones = { loyal: '#83e5ff', foe: '#ff9179', neutral: '#ffd799' } as const;
const spec = (unit: Unit) => (unit.hull ? hulls[unit.hull]?.spec : undefined);
/** A marker grows with the ship, but far slower than she does. */
const long = (unit: Unit) => (unit.hull ? 20 + 24 * Math.log10(blackShipSize(unit.hull).metres / 8) : 30);
const spot = (step: Step, id: string) => step.at[id];

function Marker(props: { unit: Unit; index: number; step: Step }) {
  const shape = createMemo(() => {
    const outline = spec(props.unit)?.outline;
    return outline && shapeOf(outline);
  });
  const at = createMemo(() => spot(props.step, props.unit.id));
  const lost = createMemo(() => !!props.step.lost?.includes(props.unit.id));
  return (
    <Show when={at()}>
      {(p) => (
        <g
          class={['en-marker', { 'en-lost': lost() }]}
          style={{ transform: `translate(${p()[0]}px,${p()[1]}px)`, color: tones[props.unit.side] }}
        >
          <g class="en-turn" style={{ transform: `rotate(${p()[2] ?? 0}deg)` }}>
            <Show when={shape()} fallback={<path d="M-13 0 0-9 13 0 0 9Z" />}>
              {(s) => (
                <path
                  d={s().path}
                  transform={`scale(${long(props.unit) / 1000}) translate(-500 0)`}
                  vector-effect="non-scaling-stroke"
                />
              )}
            </Show>
          </g>
          <Show when={lost()}>
            <path class="en-cross" d="M-12-12 12 12M12-12-12 12" />
          </Show>
          <g transform="translate(0 -30)">
            <circle class="en-badge" r="13" />
            <text class="en-number" text-anchor="middle" y="5">
              {props.index + 1}
            </text>
          </g>
          <text class="en-name" text-anchor="middle" y="38">
            {props.unit.label}
          </text>
        </g>
      )}
    </Show>
  );
}

function Fire(props: { shot: Shot; step: Step }) {
  const line = createMemo(() => {
    const [from, to] = props.shot.map((id) => spot(props.step, id));
    return from && to ? { from, to } : undefined;
  });
  return (
    <Show when={line()}>
      {(l) => (
        <g class="en-fire" data-by={props.shot[2]}>
          <path d={`M${l().from[0]} ${l().from[1]}L${l().to[0]} ${l().to[1]}`} />
          <circle cx={l().to[0]} cy={l().to[1]} r={props.shot[2] === 'mine' ? 44 : 9} />
        </g>
      )}
    </Show>
  );
}

/** A battle in steps, forward and back. Nothing moves until the reader asks. */
export function BattleMap(props: { id: string; forces: boolean; open: (id: string) => void }) {
  const battle = createMemo(() => battles.find((b) => b.id === props.id)!);
  const [index, go] = createSignal(0);
  const step = createMemo(() => battle().steps[Math.min(index(), battle().steps.length - 1)]);
  const last = () => index() >= battle().steps.length - 1;
  const forces = createMemo(() =>
    battle()
      .units.flatMap((unit): Row[] => {
        const outline = spec(unit)?.outline;
        if (!unit.hull || !outline) return [];
        const { name, metres } = blackShipSize(unit.hull);
        const many = unit.count && unit.count > 1 ? unit.count + ' of them' : unit.count ? 'One' : 'Many';
        return [{ id: unit.hull, name, note: many, metres, ...shapeOf(outline) }];
      })
      .sort((a, b) => a.metres - b.metres),
  );
  return (
    <div class="en-battle">
      <svg viewBox="-20 -20 1040 600" role="img" aria-label={`Map of step ${index() + 1}. ${step().text}`}>
        <For each={step().shots ?? []}>{(shot) => <Fire shot={shot} step={step()} />}</For>
        <For each={battle().units}>{(unit, i) => <Marker unit={unit} index={i()} step={step()} />}</For>
      </svg>
      <ol class="en-key" aria-label="On the map">
        <For each={battle().units}>
          {(unit, i) => (
            <li style={{ color: tones[unit.side] }} hidden={!spot(step(), unit.id)}>
              <b>{i() + 1}</b> {unit.label}
            </li>
          )}
        </For>
      </ol>
      <div class="en-steps">
        <button disabled={index() === 0} onClick={() => go(index() - 1)}>
          Back
        </button>
        <span aria-hidden="true">
          {index() + 1} of {battle().steps.length}
        </span>
        <button disabled={last()} onClick={() => go(index() + 1)}>
          Next
        </button>
      </div>
      <p class="en-told" role="status">
        {step().text}
      </p>
      <p class="en-note">Order and direction, not distance. {battle().note}</p>
      <Show when={props.forces}>
        <h2>The ships on one scale</h2>
        <ShipRows rows={forces()} scaled open={props.open} />
      </Show>
    </div>
  );
}
