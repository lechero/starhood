import { For, createMemo, onSettled } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { OrbitInput } from '~/engine/camera';
import type { Shot } from '~/engine/aurora/flight-camera';
import { duration, flightStage, type Craft, type Flights, type Flight } from '~/engine/aurora/sortie';

const shots: Shot[] = ['Track', 'Deck', 'Wide'];
const craftNames = { eagles: 'Eagle wing', petrels: 'Petrel shuttles' };
const groups: Craft[] = ['eagles', 'petrels'];

type FlightProps = {
  craft: Craft;
  shot: Shot;
  flights: Flights;
  speed: number;
  setSpeed: (rate: number) => void;
  setShot: (shot: Shot) => void;
  select: (craft: Craft) => void;
  dispatch: () => void;
  change: (flight: Flight) => void;
  mount: (input?: OrbitInput) => void;
  wake: () => void;
  exit: () => void;
};

export function FlightOperations(props: FlightProps) {
  let surface!: HTMLDivElement;
  let orbit: OrbitInput | undefined;
  const flight = () => props.flights[props.craft];
  const seconds = () => duration[props.craft];
  const finished = () => flight().time >= seconds();
  const running = () => !finished() && !flight().paused;
  const stage = createMemo(() => flightStage(props.craft, flight()));
  const title = () => (props.craft === 'eagles' ? 'Eagle 01' : 'Petrel 01');
  function reset() {
    orbit?.setAngles(0, Math.PI / 2);
    orbit?.setDistance(1);
    props.wake();
  }
  function toggle() {
    const f = flight();
    props.change({ ...f, time: finished() ? 0 : f.time, paused: running() });
  }
  onSettled(() => {
    orbit = new OrbitInput(surface, props.wake);
    orbit.minDistance = 0.53;
    orbit.maxDistance = 3.2;
    reset();
    props.mount(orbit);
    surface.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.exit();
      else if (e.code === 'Space' && e.target === surface && !e.repeat) {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Home' && e.target === surface) reset();
    };
    window.addEventListener('keydown', key);
    return () => {
      props.mount(undefined);
      orbit?.dispose();
      window.removeEventListener('keydown', key);
    };
  });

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
                {craftNames[c]}
              </button>
            )}
          </For>
        </div>
        <button class="fo-exit" onClick={() => props.exit()} aria-label="Return to ship">
          <Glyph name="close" />
          <span>Exit to ship</span>
        </button>
      </header>
      <div class="fo-desk">
        <div class="fo-instruments">
          <div class="fo-status">
            <small>
              <i data-active={running()} />
              {title()} · {flight().outbound ? 'Launch' : 'Recovery'}
            </small>
            <strong aria-live="polite">{stage()}</strong>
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
        <div class="fo-bar">
          <button
            class="fo-play"
            aria-label={finished() ? 'Replay' : running() ? 'Pause animation' : 'Play animation'}
            onClick={toggle}
          >
            {finished() ? <Glyph name="reset" /> : running() ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div class="fo-scrub">
            <input
              type="range"
              min="0"
              max={seconds()}
              step=".01"
              aria-label="Flight animation time"
              value={flight().time}
              style={{ '--progress': (100 * flight().time) / seconds() + '%' }}
              onInput={(e) => props.change({ ...flight(), time: e.currentTarget.valueAsNumber, paused: true })}
            />
            <time>
              {flight().time.toFixed(1)} / {seconds()} s
            </time>
          </div>
          <div class="fo-select fo-rate" role="group" aria-label="Playback speed">
            <For each={[0.25, 0.5, 1]}>
              {(rate) => (
                <button aria-pressed={rate === props.speed ? 'true' : 'false'} onClick={() => props.setSpeed(rate)}>
                  {rate}×
                </button>
              )}
            </For>
          </div>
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
      </div>
    </section>
  );
}
