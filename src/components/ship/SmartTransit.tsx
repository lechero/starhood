import { For, Show, createMemo } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import type { AssistSettings } from '~/engine/ship-assist';
import type { TransitFocus, TransitShot } from '~/engine/ship-course';
import { bearing } from '~/engine/ship-navigation';
import { fleetKey } from '~/engine/capitals';
import { formationInSight } from '~/engine/task-force';
import type { ShipSession } from '~/engine/ship-session';
import { speedReading } from '~/engine/ship-speed';
import { flightVector } from '~/engine/ship-transfer';
import { dockingCue, flipProgress, flipShot, turnProfile } from '~/engine/ship-transit';
import { earthFrame } from '~/lib/flight/navigation';
import { playhead } from '~/lib/flight/playback';
import { duration, TimeScale } from './FlightTime';
import { SlingshotPanel } from './TransferPanel';

const shots = [
  ['Route', 'route'], ['Aurora', 'ship'], ['Fleet', 'fleet'], ['Arrival', 'station'],
] as const;
type Detail = 'orbits' | 'assist';

export function SmartTransit(props: {
  shot: TransitShot;
  camera: (focus: TransitFocus, selected?: string) => void;
  zoom: (direction: 'in' | 'out') => void;
  detail?: Detail;
  showDetail: (value?: Detail) => void;
  assist: AssistSettings;
  adjust: (change: Partial<AssistSettings>) => void;
  orbits: boolean;
  setOrbits: (value: boolean) => void;
  status: ReturnType<ShipSession['snapshot']>;
  range: string;
  phase: string;
  preview: boolean;
  toggle: () => void;
  seek: (value: number) => void;
  setRate: (rate: number) => void;
  exit: () => void;
}) {
  const course = () => props.status.course!;
  const name = (id: string) => props.status.bodies.find((b) => b.body.id === id)?.body.name ?? id;
  const progress = createMemo(() => playhead(course(), props.status.state.elapsed));
  const speed = createMemo(() => speedReading(props.status.destination!.speed));
  const playing = () => (props.preview ? props.status.previewPlaying : !props.status.paused);
  const finished = () => !props.preview && props.status.phase === 'arrived';
  const frame = () => earthFrame(course()) ? 'earth' : 'sun';
  const velocity = createMemo(() => flightVector(props.status, frame()));
  const fleet = createMemo(() => formationInSight(props.status.force, props.status.state.elapsed));
  const turning = () => (props.status.preview || props.status.phase) === 'flipping';
  const turn = () => Math.round(flipShot(course()).angle * turnProfile(flipProgress(course(), props.status.state.elapsed)).fraction);
  const cues = createMemo(() => {
    const c = course();
    return [
      { label: 'Depart', at: playhead(c, c.departure), camera: 'Aurora' },
      { label: 'Coast', at: playhead(c, c.cutoff), camera: 'Route' },
      { label: 'Flip', at: playhead(c, c.flip), camera: 'Aurora' },
      { label: 'Brake', at: playhead(c, c.brake), camera: 'Aurora' },
      { label: 'Dock', at: dockingCue(c), camera: 'Aurora' },
    ] as const;
  });
  const active = createMemo(() => {
    const at = progress();
    return cues().findLastIndex((stage) => stage.at <= at + 1e-8);
  });
  function closeDetail() {
    props.showDetail();
  }
  return (
    <section class="st-hud" aria-label="Transit">
      <header class="st-heading">
        <button aria-label="Exit transit" onClick={() => props.exit()}>
          <Glyph name="left" size={21} />
        </button>
        <div>
          <small data-live={!props.preview}>Transit · {props.preview ? 'Preview' : 'Live'}</small>
          <h2>
            {props.status.departure ? name(course().origin) : 'Open space'} <span>→</span> {name(course().target)}
          </h2>
        </div>
        <div class="st-shots" role="group" aria-label="Transit camera">
          <For each={shots}>
            {([focus, icon]) => (
              <Show when={focus !== 'Fleet' || fleet().length || props.shot.focus === 'Fleet'}>
                <button aria-pressed={props.shot.focus === focus ? 'true' : 'false'}
                  onClick={() => props.camera(focus)}>
                  <Glyph name={icon} size={17} />{focus}
                  <Show when={focus === 'Fleet'}><b>{fleet().length}</b></Show>
                </button>
              </Show>
            )}
          </For>
        </div>
        <nav aria-label="Transit data">
          <button
            aria-expanded={props.detail === 'orbits' ? 'true' : 'false'}
            onClick={() => props.showDetail(props.detail === 'orbits' ? undefined : 'orbits')}
          >
            <Glyph name="orbit" size={19} /> Orbits
          </button>
          <button
            aria-expanded={props.detail === 'assist' ? 'true' : 'false'}
            onClick={() => props.showDetail(props.detail === 'assist' ? undefined : 'assist')}
          >
            <Glyph name="evade" size={19} /> Slingshot
          </button>
        </nav>
      </header>

      <div class="st-camera" role="group" aria-label="Adjust view">
        <button aria-label="Zoom in" onClick={() => props.zoom('in')}><Glyph name="plus" size={18} /></button>
        <button aria-label="Zoom out" onClick={() => props.zoom('out')}><Glyph name="minus" size={18} /></button>
        <button aria-label="Reset camera" title="Reset camera"
          onClick={() => props.camera(props.shot.focus, props.shot.selected)}>
          <Glyph name="expand" size={18} />
        </button>
      </div>
      <div class="st-direction">
        <span>{name(frame())} frame</span>
        <b>Track {velocity().track === null ? '—' : bearing(velocity().track!)}</b>
        <b>Bow {bearing(props.status.motion.heading)}</b>
      </div>
      <Show when={props.shot.focus === 'Fleet'}>
        <div class="st-formation" role="group" aria-label="Highlight ship">
          <For each={fleet().map(({ ship }) => ship)}>
            {(ship) => (
              <button aria-pressed={props.shot.selected === fleetKey(ship) ? 'true' : 'false'}
                onClick={() => props.camera('Fleet', props.shot.selected === fleetKey(ship) ? undefined : fleetKey(ship))}>
                {ship.name}
              </button>
            )}
          </For>
        </div>
      </Show>

      <Show when={props.detail === 'orbits'}>
        <section class="st-orbits" aria-label="Station orbits">
          <header>
            <h3>Station orbits</h3>
            <button aria-label="Close orbit data" onClick={closeDetail}>
              <Glyph name="close" />
            </button>
          </header>
          <For each={['origin', 'target'] as const}>
            {(end) => {
              const orbit = createMemo(() => props.status.orbitFor(course()[end]));
              return (
                <div>
                  <small>
                    {end === 'origin' ? 'Departure' : 'Arrival'} · {name(course()[end])}
                  </small>
                  <h4>
                    {end === 'origin'
                      ? (props.status.departure?.port.name ?? 'Open space')
                      : props.status.destination?.port.name}
                  </h4>
                  <dl>
                    <dt>Altitude</dt>
                    <dd>{Math.round(orbit().radius - orbit().host.radiusKm).toLocaleString('en-US')} km</dd>
                    <dt>Period</dt>
                    <dd>{duration(orbit().period)}</dd>
                    <dt>Speed</dt>
                    <dd>{orbit().speed.toFixed(2)} km/s</dd>
                  </dl>
                </div>
              );
            }}
          </For>
          <label>
            <input type="checkbox" checked={props.orbits} onChange={(e) => props.setOrbits(e.currentTarget.checked)} />
            Show orbital paths
          </label>
        </section>
      </Show>
      <Show when={props.detail === 'assist'}>
        <SlingshotPanel status={props.status} settings={props.assist} adjust={props.adjust} close={closeDetail} />
      </Show>

      <footer class="st-flight">
        <div class="st-readings">
          <strong>{props.phase}{turning() ? ' · ' + turn() + '°' : ''}</strong>
          <span>
            <small>To go</small>
            {props.range}
          </span>
          <span>
            <small>Vs station</small>
            {speed().value} {speed().unit}
          </span>
          <span>
            <small>Remaining</small>
            {duration(Math.max(0, course().arrival - props.status.state.elapsed))}
          </span>
        </div>
        <div class="st-events" role="group" aria-label="Flight phases">
          <For each={cues()} keyed={(stage) => stage.label}>
            {(stage, i) => (
              <button aria-current={i() === active() ? 'step' : undefined}
                data-past={i() < active()}
                title={props.preview ? 'Preview ' + stage().label : 'View ' + stage().camera}
                onClick={() => {
                  if (props.preview) props.seek(stage().at);
                  if (!props.preview || props.shot.focus !== 'Fleet') props.camera(stage().camera);
                }}>
                {stage().label}
              </button>
            )}
          </For>
        </div>
        <div class="st-playback" data-held={!props.preview && props.status.paused && !finished()}>
          <button
            class="st-hold"
            aria-label={finished() ? 'Return to Admiral' : playing() ? 'Pause transit' : progress() >= 1 ? 'Replay transit' : 'Play transit'}
            title={finished() ? 'Return to Admiral' : undefined}
            onClick={() => finished() ? props.exit() : props.toggle()}
          >
            <Show when={!finished()} fallback={<Glyph name="left" />}>
              <Show when={playing()} fallback={progress() >= 1 ? <Glyph name="reset" /> : <PlayIcon />}>
                <PauseIcon />
              </Show>
            </Show>
          </button>
          <input
            type="range"
            aria-label="Transit progress"
            min="0"
            max="1"
            step="0.001"
            disabled={!props.preview}
            value={progress()}
            style={{ '--traveled': progress() * 100 + '%' }}
            onInput={(e) => props.seek(e.currentTarget.valueAsNumber)}
          />
          <TimeScale
            preview={props.preview}
            value={props.preview ? props.status.previewRate : props.status.rate}
            running={props.status.effectiveRate}
            change={props.setRate}
          />
        </div>
      </footer>
    </section>
  );
}
