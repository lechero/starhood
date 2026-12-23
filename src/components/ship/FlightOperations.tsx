import { For, Show, createMemo, onSettled } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import {
  training,
  weapons,
  drillReport,
  weaponCameras,
  patterns,
  drillStage,
  drillDuration,
  exerciseTitle,
  launchAt,
  type Exercise,
} from '~/engine/aurora/exercise';
import { lanes, roundState } from '~/engine/aurora/ordnance-flight';
import { shieldDuration, shieldReadout, shieldRun, defenseCameras, type ShieldRun } from '~/engine/aurora/shield-run';
import { strikes, type Strike } from '~/lib/flight/aurora/grid';
import { battery } from '~/engine/aurora/systems';
import type { Distribution, Reading } from '~/lib/flight/aurora/grid';
import { wingName } from '~/engine/capitals';
import { OrbitInput } from '~/engine/camera';
import type { Shot } from '~/engine/aurora/flight-camera';
import { lengthM, parking } from '~/engine/aurora/airframes';
import { flightRates, timeCompression } from '~/engine/aurora/flight-physics';
import {
  duration,
  flightStage,
  deckLoad,
  leadPose,
  type Craft,
  type Flights,
  type Flight,
} from '~/engine/aurora/sortie';

const shots: Shot[] = ['Track', 'Chase', 'Deck', 'Wide'];
const groups: Craft[] = ['eagles', 'petrels'];

function CircuitLoad(props: { row: Reading }) {
  return (
    <small class="fo-grid">
      {Math.floor(props.row.health)}% health · {props.row.power} / {props.row.need} PU
    </small>
  );
}
type CameraProps = {
  grid: Distribution;
  mount: (input?: OrbitInput) => void;
  wake: () => void;
  exit: () => void;
  speed: number;
  setSpeed: (rate: number) => void;
};
function useCamera(props: CameraProps, surface: () => HTMLDivElement, toggle: () => void) {
  let orbit: OrbitInput | undefined;
  function reset() {
    orbit?.setAngles(0, Math.PI / 2);
    orbit?.setDistance(1);
    props.wake();
  }

  onSettled(() => {
    orbit = new OrbitInput(surface(), props.wake);
    orbit.minDistance = 0.53;
    orbit.maxDistance = 3.2;
    reset();
    props.mount(orbit);
    surface().focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.exit();
      else if (e.code === 'Space' && e.target === surface() && !e.repeat) {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Home' && e.target === surface()) reset();
    };
    window.addEventListener('keydown', key);
    return () => {
      props.mount(undefined);
      orbit?.dispose();
      window.removeEventListener('keydown', key);
    };
  });

  return reset;
}
function Timeline(props: {
  flight?: boolean;
  time: number;
  seconds: number;
  running: boolean;
  speed: number;
  setSpeed: (r: number) => void;
  toggle: () => void;
  seek: (t: number) => void;
  label: string;
}) {
  const finished = () => props.time >= props.seconds;
  return (
    <>
      {' '}
      <button
        class="fo-play"
        aria-label={finished() ? 'Replay' : props.running ? 'Pause animation' : 'Play animation'}
        onClick={() => props.toggle()}
      >
        {finished() ? <Glyph name="reset" /> : props.running ? <PauseIcon /> : <PlayIcon />}
      </button>
      <div class="fo-scrub">
        <input
          type="range"
          min="0"
          max={props.seconds}
          step=".01"
          aria-label={props.label}
          value={props.time}
          style={{ '--progress': (100 * props.time) / props.seconds + '%' }}
          onInput={(e) => props.seek(e.currentTarget.valueAsNumber)}
        />
        <time>
          {props.time.toFixed(1)} / {props.seconds} s
        </time>
      </div>
      <div class="fo-select fo-rate" role="group" aria-label="Playback speed">
        <For each={props.flight ? flightRates : [0.25, 0.5, 1]}>
          {(rate) => (
            <button aria-pressed={rate === props.speed ? 'true' : 'false'} onClick={() => props.setSpeed(rate)}>
              {props.flight && rate === 1 ? 'Real time' : rate + '×'}
            </button>
          )}
        </For>
      </div>
    </>
  );
}

type FlightProps = CameraProps & {
  craft: Craft;
  refit: boolean;
  shot: Shot;
  flights: Flights;
  departing?: string;
  changingDock: boolean;
  dockNow: () => void;
  setShot: (shot: Shot) => void;
  select: (craft: Craft) => void;
  dispatch: () => void;
  change: (flight: Flight) => void;
};

export function FlightOperations(props: FlightProps) {
  let surface!: HTMLDivElement;
  const cancel = () => (props.changingDock ? 'Cancel docking' : 'Cancel departure');
  const flight = () => props.flights[props.craft];
  const seconds = () => duration[props.craft];
  const finished = () => flight().time >= seconds();
  const running = () => !finished() && !flight().paused;
  const load = createMemo(() => deckLoad(props.flights));
  const wing = () => parking(props.grid.wing);
  const stage = createMemo(() => flightStage(props.craft, flight()));
  const pose = createMemo(() => leadPose(props.craft, flight(), props.grid.wing));
  const length = () => lengthM[props.craft === 'eagles' ? props.grid.wing : 'petrel'];
  const title = () => (props.craft === 'eagles' ? wingName[props.grid.wing] + ' 01' : 'Petrel 01');
  const reset = useCamera(props, () => surface, toggle);
  function toggle() {
    if (props.departing) return;
    const f = flight();
    props.change({ ...f, time: finished() ? 0 : f.time, paused: running() });
  }
  return (
    <section class="fo" aria-label="Flight operations">
      <div
        class="fo-orbit"
        ref={(el) => (surface = el)}
        tabindex="0"
        aria-label="Flight camera. Drag to orbit, scroll to zoom, space to pause, Escape to return."
      />
      <header>
        <div class="fo-title">
          <Glyph name="ship" size={22} />
          <div>
            <small>UES Aurora · B deck</small>
            <h2>Flight operations</h2>
          </div>
        </div>
        <div class="fo-select" role="group" aria-label="Track squadron">
          <For each={groups}>
            {(c) => (
              <button
                aria-pressed={props.craft === c ? 'true' : 'false'}
                onClick={() => {
                  props.select(c);
                  reset();
                }}
              >
                <Glyph name={c === 'eagles' ? 'ship' : 'rocket'} />
                {c === 'eagles' ? wingName[props.grid.wing] + ' wing' : 'Petrel shuttles'}
              </button>
            )}
          </For>
        </div>
        <button
          class="fo-exit"
          onClick={() => props.exit()}
          aria-label={props.departing ? cancel() : props.refit ? 'Return to hangar' : 'Return to ship'}
        >
          <Glyph name="close" />
          <span>{props.departing ? cancel() : props.refit ? 'Return to hangar' : 'Exit to ship'}</span>
        </button>
      </header>
      <div class="fo-desk">
        <div class="fo-instruments">
          <div class="fo-status">
            <small>
              <i data-active={running()} />
              {title()} · {length()} m · {flight().outbound ? 'Launch' : 'Recovery'}
            </small>
            <strong aria-live="polite">{stage()}</strong>
            <div class="fo-tally fo-motion" aria-label="Motion relative to Aurora">
              <span>{pose().speed.toFixed(1)} m/s</span>
              <span>{pose().load.toFixed(2)} g</span>
              <span>{props.speed === 1 ? 'Real time' : props.speed + '× flight time'}</span>
            </div>
            <CircuitLoad row={props.grid.rows[props.craft]} />
          </div>
          <div class="fo-select" role="group" aria-label="Camera">
            <For each={shots}>
              {(shot) => (
                <button
                  aria-pressed={props.shot === shot ? 'true' : 'false'}
                  onClick={() => {
                    props.setShot(shot);
                    reset();
                  }}
                >
                  {shot}
                </button>
              )}
            </For>
            <button title="Reset camera" aria-label="Reset camera" onClick={reset}>
              <Glyph name="focus" />
            </button>
          </div>
        </div>
        <Show
          when={props.departing}
          fallback={
            <div class="fo-bar">
              <Timeline
                flight
                label="Flight animation time"
                time={flight().time * timeCompression}
                seconds={seconds() * timeCompression}
                running={running()}
                speed={props.speed}
                setSpeed={props.setSpeed}
                toggle={toggle}
                seek={(time) => props.change({ ...flight(), time: time / timeCompression, paused: true })}
              />{' '}
              <button
                class="fo-order"
                disabled={!finished()}
                onClick={() => {
                  props.dispatch();
                  reset();
                }}
              >
                <Glyph name="rocket" size={16} />
                {finished()
                  ? (flight().outbound ? 'Land ' : 'Launch ') + (props.craft === 'eagles' ? 'fighters' : 'shuttles')
                  : flight().outbound
                    ? 'Launching'
                    : 'Recovering'}
              </button>
            </div>
          }
        >
          <div class="fo-bar fo-boarding">
            <div role="status">
              <small>
                {props.changingDock ? 'Docking hold' : 'Departure hold'} · {props.departing}
              </small>
              <b>
                {wing().parked.length + load().eagles}/{wing().stands.length} fighters · {load().petrels}/2 Petrels
              </b>
              <p>Aurora {props.changingDock ? 'changes berths' : 'departs'} when all craft are secured.</p>
              <button
                aria-pressed={props.speed === 1 ? 'true' : 'false'}
                onClick={() => props.setSpeed(props.speed === 1 ? timeCompression : 1)}
              >
                {props.speed === 1 ? 'Real time · 1×' : 'Use real time'}
              </button>
            </div>
            <button onClick={() => props.exit()}>{cancel()}</button>
            <button class="fo-order" onClick={() => props.dockNow()}>
              {props.changingDock ? 'Dock now' : 'Dock now & depart'}
            </button>
          </div>
        </Show>
      </div>
    </section>
  );
}

export function WeaponsDrill(
  props: CameraProps & { play: Exercise; change: (play: Exercise) => void; docked: boolean },
) {
  let surface!: HTMLDivElement;
  const reset = useCamera(props, () => surface, toggle);
  const report = createMemo(() => drillReport(props.play, props.docked));
  const lead = createMemo(() => {
    const { weapon, time } = props.play;
    if (weapon !== 'Missiles' && weapon !== 'Torpedoes') return;
    const lane = lanes[weapon][0];
    const age = time - launchAt(0, weapon === 'Missiles');
    return { ...roundState(lane, age), spec: lane.spec };
  });
  const finished = () => props.play.time >= drillDuration;
  const running = () => !finished() && !props.play.paused;
  function toggle() {
    props.change({ ...props.play, time: finished() ? 0 : props.play.time, paused: running() });
  }
  return (
    <section class="fo fo-drill" aria-label="Weapons drill">
      <div
        class="fo-orbit"
        ref={(el) => (surface = el)}
        tabindex="0"
        aria-label="Weapons camera. Drag to orbit, scroll to zoom, space to pause, Escape to return."
      />
      <header>
        <div class="fo-title">
          <Glyph name="radar" size={22} />
          <div>
            <small>UES Aurora · Simulation</small>
            <h2>Weapons drill</h2>
          </div>
        </div>
        <div class="fo-select" role="group" aria-label="Battery">
          <For each={weapons}>
            {(w) => (
              <button
                aria-pressed={props.play.weapon === w ? 'true' : 'false'}
                onClick={() => {
                  reset();
                  props.change({
                    ...training(w, matchMedia('(prefers-reduced-motion: reduce)').matches),
                    camera: props.play.camera,
                    pattern: props.play.pattern,
                  });
                }}
              >
                {w}
              </button>
            )}
          </For>
        </div>
        <button class="fo-exit" onClick={() => props.exit()} aria-label="Return to ship">
          <Glyph name="close" />
          <span>Exit to ship</span>
        </button>
      </header>
      <div class="fo-select fo-pattern" role="group" aria-label="Firing pattern">
        <For each={patterns}>
          {(pattern) => (
            <button
              aria-pressed={props.play.pattern === pattern ? 'true' : 'false'}
              onClick={() => props.change({ ...props.play, pattern })}
            >
              {pattern}
            </button>
          )}
        </For>
      </div>
      <div class="fo-desk">
        <div class="fo-instruments">
          <div class="fo-status">
            <small>
              <i data-active={running()} />
              {exerciseTitle[props.play.weapon]} ·{' '}
              {props.play.weapon === 'Missiles' ? '12 cells' : props.docked ? 'Starboard' : 'Both sides'}
            </small>
            <strong aria-live="polite">{drillStage(props.play)}</strong>
            <Show when={lead()}>
              {(shot) => (
                <div class="fo-tally fo-motion" aria-label="Lead round relative to Aurora">
                  <span>{shot().spec.length} × {shot().spec.span} m</span>
                  <span>{shot().speed.toFixed(0)} m/s</span>
                  <span>{shot().load.toFixed(0)} g</span>
                  <span>Δv {shot().deltaV.toFixed(0)} m/s</span>
                </div>
              )}
            </Show>
            <div class="fo-tally">
              <span>{report().fired} fired</span>
              <span>
                {report().hits} / {report().total} targets hit
              </span>
              <i>
                <b style={{ width: (100 * report().hits) / report().total + '%' }} />
              </i>
            </div>
            <CircuitLoad row={props.grid.rows[battery[props.play.weapon]]} />
          </div>
          <div class="fo-select" role="group" aria-label="Camera">
            <For each={weaponCameras}>
              {(shot) => (
                <button
                  aria-pressed={props.play.camera === shot ? 'true' : 'false'}
                  onClick={() => {
                    reset();
                    props.change({ ...props.play, camera: shot });
                  }}
                >
                  {shot}
                </button>
              )}
            </For>
            <button aria-label="Reset camera" onClick={reset}>
              <Glyph name="focus" />
            </button>
          </div>
        </div>
        <div class="fo-bar">
          <Timeline
            label="Weapons animation time"
            time={props.play.time}
            seconds={drillDuration}
            running={running()}
            speed={props.speed}
            setSpeed={props.setSpeed}
            toggle={toggle}
            seek={(time) => props.change({ ...props.play, time, paused: true })}
          />
          <button class="fo-order" onClick={() => props.change({ ...props.play, time: 0, paused: false })}>
            <Glyph name="radar" size={16} />
            Fire again
          </button>
        </div>
      </div>
    </section>
  );
}

export function ShieldDrill(props: CameraProps & { play: ShieldRun; change: (p: ShieldRun) => void }) {
  let surface!: HTMLDivElement;
  const reset = useCamera(props, () => surface, toggle);
  const report = createMemo(() => shieldReadout(props.play));
  const finished = () => props.play.time >= shieldDuration;
  const running = () => !finished() && !props.play.paused;
  const reserve = () => Math.floor(report().field);
  const percent = (n: number) => Math.round(n) + '%';
  function toggle() {
    props.change({ ...props.play, time: finished() ? 0 : props.play.time, paused: running() });
  }
  function simulate(kind: Strike) {
    const { before, camera, bypass, weakened } = props.play;
    props.change(
      shieldRun(before, kind, {
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        camera,
        bypass,
        weakened,
      }),
    );
  }
  function compare(change: { bypass: boolean } | { weakened: boolean }) {
    const { before, kind, time, paused, camera, bypass, weakened } = props.play;
    const next = shieldRun(before, kind, { camera, bypass, weakened, ...change });
    props.change({ ...next, paused, time });
  }
  return (
    <section class="fo fo-shield" aria-label={props.play.review ? 'Impact review' : 'Shield drill'}>
      <div
        class="fo-orbit"
        ref={(el) => (surface = el)}
        tabindex={0}
        aria-label="Shield camera. Drag to orbit, scroll to zoom, space to pause, Escape to return."
      />
      <header>
        <div class="fo-title">
          <Glyph name="shield" size={22} />
          <div>
            <small>UES Aurora · {props.play.review ? 'Recorded damage' : 'Simulation'}</small>
            <h2>{props.play.review ? 'Impact review' : 'Shield drill'}</h2>
          </div>
        </div>
        <Show when={!props.play.review} fallback={<div class="fo-recap">Damage recorded · {props.play.kind}</div>}>
          <div class="fo-select" role="group" aria-label="Incoming fire">
            <For each={strikes}>
              {(kind) => (
                <button
                  aria-pressed={props.play.kind === kind ? 'true' : 'false'}
                  onClick={() => {
                    reset();
                    simulate(kind);
                  }}
                >
                  {kind}
                </button>
              )}
            </For>
          </div>
        </Show>
        <button
          class="fo-exit"
          onClick={() => props.exit()}
          aria-label={props.play.review ? 'Return to systems' : 'Return to ship'}
        >
          <Glyph name="close" />
          <span>{props.play.review ? 'Damage control' : 'Exit to ship'}</span>
        </button>
      </header>
      <div class="fo-defenses">
        <div>
          <Glyph name="shield" size={17} />
          <strong>
            {props.play.bypass ? 'Bypassed' : props.play.before.rows.shield.online ? 'Shields' : 'Offline'}
          </strong>
          <b>{reserve()}%</b>
          <i>
            <em style={{ width: percent(report().field) }} />
          </i>
        </div>
        <div>
          <Glyph name="ship" size={17} />
          <strong>Hull</strong>
          <b>{percent(report().hull)}</b>
          <i>
            <em style={{ width: percent(report().hull) }} />
          </i>
        </div>
      </div>
      <Show when={!props.play.review && !props.play.bypass && props.play.before.shield > 25}>
        <button
          class="fo-charge"
          aria-pressed={props.play.weakened ? 'true' : 'false'}
          onClick={() => compare({ weakened: !props.play.weakened })}
        >
          {props.play.weakened ? 'Use ship charge' : 'Test at 25%'}
        </button>
      </Show>
      <div class="fo-desk">
        <div class="fo-instruments">
          <div class="fo-status">
            <small>
              <i data-active={running()} />
              {props.play.review ? 'Damage replay' : 'Simulation'} ·{' '}
              {props.play.kind === 'Rail strike' ? 'Midships' : props.play.kind === 'Plasma hit' ? 'Bow' : 'Aft'}
            </small>
            <strong aria-live="polite">{report().stage}</strong>
            <div class="fo-tally">
              <Show when={props.play.kind === 'Missile salvo'}>
                <span>{report().stopped} blocked</span>
              </Show>
              <span>{Math.round(report().absorbed)} absorbed</span>
              <span>Hull −{Math.round(report().loss)} HP</span>
            </div>
            <small class="fo-grid">
              Generator at start · {percent(props.play.before.rows.shield.health)} health ·{' '}
              {props.play.before.rows.shield.power} PU
            </small>
          </div>
          <div class="fo-select" role="group" aria-label="Camera">
            <For each={defenseCameras}>
              {(camera) => (
                <button
                  aria-pressed={props.play.camera === camera ? 'true' : 'false'}
                  onClick={() => {
                    reset();
                    props.change({ ...props.play, camera });
                  }}
                >
                  {camera}
                </button>
              )}
            </For>
            <button aria-label="Reset camera" onClick={reset}>
              <Glyph name="focus" />
            </button>
          </div>
        </div>
        <div class="fo-bar">
          <Timeline
            label="Shield animation time"
            time={props.play.time}
            seconds={shieldDuration}
            running={running()}
            speed={props.speed}
            setSpeed={props.setSpeed}
            toggle={toggle}
            seek={(time) => props.change({ ...props.play, time, paused: true })}
          />
          <Show
            when={!props.play.review && props.play.before.shield > 0}
            fallback={
              <button class="fo-order" onClick={() => props.exit()}>
                {props.play.review ? 'Damage control' : 'Exit drill'}
              </button>
            }
          >
            <button class="fo-order" onClick={() => compare({ bypass: !props.play.bypass })}>
              {props.play.bypass ? 'Restore field' : 'Bypass field'}
            </button>
          </Show>
        </div>
      </div>
    </section>
  );
}
