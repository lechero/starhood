import { createMemo, For, Show } from 'solid-js';
import { driveOffsets } from '~/engine/aurora/shell';
import { Glyph } from '~/components/ui/icons';
import { flightDynamics } from '~/engine/ship-dynamics';
import { gasDemand, outlets } from '~/engine/ship-effects';
import { referenceFrame, referenceName, speedBodiesOf, speedReading } from '~/engine/ship-speed';
import type { DeckStatus } from '~/engine/ship-ports';
import { Propagator } from '~/lib/flight/propagator';
import { farWorld } from '~/lib/flight/far-worlds';
import { lagrangePoint, voyageSol } from '~/lib/flight/lagrange';
import { flightSystem } from '~/lib/flight/ship-belt';
import { livingSol } from '~/lib/world/system';
import { norm } from '~/lib/flight/navigation';

const signed = (a: number) => (Math.abs(a) < 0.005 ? '0.00' : (a > 0 ? '+' : '−') + Math.abs(a).toFixed(2));
function speed(value: number) {
  const n = speedReading(value);
  return n.value + ' ' + n.unit;
}

// Schematic view from above. Cold gas packs share exactly the nozzle
// mixer used by the 3D exhaust, including vertical and roll couples.
function Thrusters(props: { status: DeckStatus }) {
  const motion = () => props.status.motion;
  return (
    <svg
      class="fd-engine"
      viewBox="-169 -78 322 156"
      role="img"
      aria-label="Main engine and reaction control exhaust, bow to the right"
    >
      <path
        d="M-112 -34L-78 -48 -42 -43 64 -33 104 -20 120 0 104 20 64 33 -42 43 -78 48 -112 34Z"
        stroke="#aeb2b9"
        stroke-width="3"
        fill="#393c44"
      />
      <path d="M-104 -26L-38 -32 70 -19 106 0 70 19 -38 32 -104 26Z" fill="#24272d" />
      <path d="M-43 0H63M42 -13L64 0 42 13" fill="none" stroke="#f5f4f1" stroke-width="4" />
      <For each={driveOffsets}>
        {(y) => (
          <g transform={'translate(-112 ' + -y * 1.6 + ')'}>
            <path d="M0 -7L-12 -6V6L0 7Z" fill={motion().drive ? '#fff5cf' : '#787b81'} />
            <path d="M-12 -6L-52 0 -12 6Z" fill="#ffb965" opacity={motion().drive} />
          </g>
        )}
      </For>
      <For each={outlets}>
        {(n) => {
          const demand = () => gasDemand(motion(), n);
          const x = n.position[0];
          const y = -n.position[1];
          return (
            <g transform={'translate(' + x + ' ' + y + ')'}>
              <circle r="4" fill={demand() > 0.003 ? '#fff' : '#80848b'} />
              <Show when={demand() > 0.003}>
                <g opacity={Math.min(1, 0.55 + demand())}>
                  <Show
                    when={n.vertical}
                    fallback={
                      <path
                        d="M0 0L-6 -29 6 -29Z"
                        fill="#7cf5ce"
                        transform={'rotate(' + (n.axial ? n.side * 90 : n.side > 0 ? 0 : 180) + ')'}
                      />
                    }
                  >
                    <circle r="9" stroke-width="3" stroke="#7cf5ce" fill="none" />
                    <path
                      d={n.side > 0 ? 'M-1 0H1' : 'M-4 -4L4 4M-4 4L4 -4'}
                      stroke="#7cf5ce"
                      stroke-width="3"
                      stroke-linecap="round"
                    />
                  </Show>
                </g>
              </Show>
            </g>
          );
        }}
      </For>
    </svg>
  );
}

export function FlightDynamics(props: {
  status: DeckStatus;
  epoch: number;
  frame: string;
  automatic: boolean;
  select: (id: string) => void;
}) {
  // A balance point and a far port are only in the system of the game that sails to them.
  const charted = createMemo(() =>
    [props.frame, props.status.reference, props.status.local?.port.id].some((id) => lagrangePoint(id) || farWorld(id)) ? voyageSol : livingSol);
  const gravity = createMemo(() => new Propagator(charted(), props.epoch));
  const system = createMemo(() => (props.status.course ? flightSystem(props.status.course) : charted()));
  const field = createMemo(() => (system() === charted() ? gravity() : new Propagator(system(), props.epoch)));
  const d = createMemo(() => flightDynamics(props.status, props.frame, gravity(), field()));
  const name = (key: string) => referenceName(props.status, key);
  const phase = () => props.status.preview || props.status.phase;
  const drive = () => props.status.motion.drive;
  const aim = () => phase() === 'flipping';
  const thrust = () => norm(d().thrust) * 1000;
  const radial = () => d().relative.radial;
  return (
    <aside class="sd-dynamics" aria-label="Flight dynamics">
      <div class="fd-reference">
        <label>
          Relative to
          <span>
            {name(props.frame)} <Glyph name="down" size={13} />
          </span>
          <select
            aria-label="Dynamics reference"
            value={props.automatic ? 'auto' : props.frame}
            onChange={(e) => props.select(e.currentTarget.value)}
          >
            <option value="auto">Auto · {name(referenceFrame(props.status))}</option>
            <Show when={props.status.departure}>
              <option value="departure">{name('departure')}</option>
            </Show>
            <Show when={props.status.destination}>
              <option value="station">{name('station')}</option>
            </Show>
            <For each={speedBodiesOf(props.status)}>{(b) => <option value={b.id}>{b.name}</option>}</For>
          </select>
        </label>
        <strong class="fd-v">{speed(d().relative.speed)}</strong>
      </div>
      <div class="fd-drive">
        <Thrusters status={props.status} />
        <div>
          <span class="fd-t">
            {drive() ? (phase() === 'braking' ? 'Counterburn' : 'Main drive') : 'Drive off'}{' '}
            <b>{drive() ? props.status.burn.toFixed(2) + ' G' : ''}</b>
          </span>
          <span class="fd-rcs">
            RCS <b>{d().rcs}</b>
          </span>
        </div>
      </div>
      <div class="fd-motion">
        <div class="fd-v">
          <span>Velocity</span>
          <b>{speed(d().relative.speed)}</b>
        </div>
        <div>
          <span>Bow vs track</span>
          <b>{d().angle === null ? '—' : Math.round(d().angle!) + '°'}</b>
        </div>
        <div class="fd-t">
          <span>{aim() ? 'Brake aim' : 'Thrust'}</span>
          <b>{aim() ? 'Dashed' : thrust().toFixed(2) + ' m/s²'}</b>
        </div>
        <div>
          <span>{Math.abs(radial()) < 0.000005 ? 'Range steady' : radial() < 0 ? 'Closing' : 'Opening'}</span>
          <b>{speed(radial())}</b>
        </div>
        <div class="fd-more">
          <span>Sideways</span>
          <b>{speed(d().relative.transverse)}</b>
        </div>
        <div class="fd-more">
          <span>Speed vs Sun</span>
          <b>{speed(props.status.speed)}</b>
        </div>
      </div>
      <div
        class="fd-accel"
        title="Change in relative speed per second. Positive means gaining speed. Includes gravity and the acceleration of the selected reference."
      >
        <div class="fd-sum">
          <span>Speed change</span>
          <b>{signed(d().rate)} m/s²</b>
        </div>
        <div class="fd-gauge">
          <i
            style={{
              width: Math.min(50, Math.abs(d().rate) * 5) + '%',
              left: d().rate >= 0 ? '50%' : Math.max(0, 50 - Math.abs(d().rate) * 5) + '%',
            }}
          />
        </div>
        <div class="fd-more">
          <span>Thrust along track</span>
          <b>{d().engine === null ? '—' : signed(d().engine!) + ' m/s²'}</b>
        </div>
        <div class="fd-more">
          <span>Gravity − frame</span>
          <b>{d().engine === null ? '—' : signed(d().rate - d().engine!) + ' m/s²'}</b>
        </div>
      </div>
    </aside>
  );
}
