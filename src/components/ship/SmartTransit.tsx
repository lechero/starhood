import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { OrbitInput } from '~/engine/camera';
import { drawCourse } from '~/engine/course-ink';
import { defaultAssist, type AssistSettings } from '~/engine/ship-assist';
import { courseFrame, courseTracks, transitBearing, transitEye } from '~/engine/ship-course';
import type { ShipSession } from '~/engine/ship-session';
import { speedReading } from '~/engine/ship-speed';
import { scopeContext } from '~/engine/ship-tactical';
import { playhead } from '~/lib/flight/playback';
import { beltSite } from '~/lib/flight/ship-belt';
import type { CourseOverlay } from './CoursePlot';
import { duration, TimeScale } from './FlightTime';
import { SlingshotPanel } from './TransferPanel';

export function SmartTransit(props: {
  scope: () => HTMLCanvasElement;
  mount: (overlay?: CourseOverlay) => void;
  wake: () => void;
  status: ReturnType<ShipSession['snapshot']>;
  range: string;
  phase: string;
  preview: boolean;
  toggle: () => void;
  seek: (value: number) => void;
  setRate: (rate: number) => void;
  exit: () => void;
}) {
  const [detail, setDetail] = createSignal<'orbits' | 'assist'>();
  const [assist, setAssist] = createSignal(defaultAssist);
  const [orbits, setOrbits] = createSignal(true);
  const [following, setFollowing] = createSignal(false);
  const course = () => props.status.course!;
  const name = (id: string) => props.status.bodies.find((b) => b.body.id === id)?.body.name ?? id;
  const progress = createMemo(() => playhead(course(), props.status.state.elapsed));
  const speed = createMemo(() => speedReading(props.status.destination!.speed));
  const playing = () => (props.preview ? props.status.previewPlaying : !props.status.paused);
  const finished = () => !props.preview && props.status.phase === 'arrived';
  let input: OrbitInput;
  let generation = 0;
  function fit() {
    generation = input.rotationGeneration;
    setFollowing(false);
    input.zoomTo(1);
  }
  function follow() {
    if (following()) return fit();
    setFollowing(true);
    input.zoomTo(0.48);
  }
  function adjust(patch: Partial<AssistSettings>) {
    setAssist((previous) => ({ ...previous, ...patch }));
  }
  function closeDetail() {
    setDetail(undefined);
    props.scope().focus({ preventScroll: true });
  }
  createEffect(
    () => [detail(), assist(), orbits()],
    () => props.wake(),
  );
  onSettled(() => {
    const canvas = props.scope();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const origin = course().origin;
    if (!beltSite(origin)) adjust({ body: origin });
    else if (!beltSite(course().target)) adjust({ body: course().target });
    input = new OrbitInput(canvas, props.wake);
    input.minPolar = 0;
    input.minDistance = 0.12;
    input.maxDistance = 3;
    input.zoomFrequency = 16;
    input.setDistance(1);
    const resize = new ResizeObserver(props.wake);
    resize.observe(canvas);
    let path: ReturnType<typeof courseTracks> | undefined;
    let chart: ReturnType<typeof courseFrame> | undefined;
    function inspect(event: MouseEvent) {
      if (!chart) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const hit = (p: { x: number; y: number; r: number }) => Math.hypot(x - p.x, y - p.y) <= Math.max(20, p.r);
      if (hit(chart.ship)) return follow();
      const world = chart.planets.find(hit);
      if (detail() === 'assist') {
        if (world && !beltSite(world.site.body.id)) adjust({ body: world.site.body.id });
      } else if (world?.primary || hit(chart.station)) setDetail('orbits');
    }
    canvas.addEventListener('click', inspect);
    let opening = 0;
    let width = 0,
      height = 0,
      bearing = 0;
    // The flight deck owns the clock and the WebGL scene. Return a single
    // projection for the 3D models and the track ink on every flight tick.
    const render: CourseOverlay = (s, dt) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h || !s.course || !s.destination) return;
      if (path?.course !== s.course) {
        path = courseTracks(s.course);
        width = 0;
      }
      if (w !== width || h !== height) {
        width = w;
        height = h;
        bearing = transitBearing(path, w, h);
      }
      opening = reduced.matches ? 1 : Math.min(1, opening + dt / 1.2);
      const eye = transitEye(bearing, playhead(s.course, s.state.elapsed), opening, reduced.matches);
      const auto = generation === input.rotationGeneration;
      if (auto) input.setAngles(eye.azimuth, eye.polar);
      const moving = input.update(reduced.matches ? 10 : dt);
      const frame = courseFrame(
        s,
        path,
        w,
        h,
        {
          azimuth: input.azimuth,
          polar: input.polar,
          distance: input.distance * (auto && !following() ? eye.distance : 1),
        },
        following() ? 'Aurora' : 'Route',
      );
      const ctx = scopeContext(canvas, Math.min(2, window.devicePixelRatio));
      canvas.style.opacity = '1';
      chart = frame;
      drawCourse(ctx, frame, s, orbits(), true, true, {
        transit: true,
        assist: detail() === 'assist' ? assist() : undefined,
      });
      return { frame, moving: moving || opening < 1 };
    };
    props.mount(render);
    canvas.focus({ preventScroll: true });
    return () => {
      props.mount();
      canvas.removeEventListener('click', inspect);
      resize.disconnect();
      input.dispose();
    };
  });

  return (
    <section class="st-hud" aria-label="Smart transit">
      <header class="st-heading">
        <button aria-label="Exit transit" onClick={() => props.exit()}>
          <Glyph name="left" size={21} />
        </button>
        <div>
          <small>Transit · {props.preview ? 'Preview' : 'Live'}</small>
          <h2>
            {props.status.departure ? name(course().origin) : 'Open space'} <span>→</span> {name(course().target)}
          </h2>
        </div>
        <nav aria-label="Transit data">
          <button
            aria-expanded={detail() === 'orbits' ? 'true' : 'false'}
            onClick={() => setDetail(detail() === 'orbits' ? undefined : 'orbits')}
          >
            <Glyph name="orbit" size={19} /> Orbits
          </button>
          <button
            aria-expanded={detail() === 'assist' ? 'true' : 'false'}
            onClick={() => setDetail(detail() === 'assist' ? undefined : 'assist')}
          >
            <Glyph name="evade" size={19} /> Slingshot
          </button>
        </nav>
      </header>

      <div class="st-camera" role="group" aria-label="Transit camera">
        <button aria-label="Zoom in" onClick={() => input.zoomBy(0.75)}>
          <Glyph name="plus" size={18} />
        </button>
        <button aria-label="Zoom out" onClick={() => input.zoomBy(1 / 0.75)}>
          <Glyph name="minus" size={18} />
        </button>
        <button
          aria-label="Follow Aurora"
          title="Follow Aurora"
          aria-pressed={following() ? 'true' : 'false'}
          onClick={follow}
        >
          <Glyph name="ship" size={18} />
        </button>
        <button aria-label="Fit route" title="Fit route" onClick={fit}>
          <Glyph name="expand" size={18} />
        </button>
      </div>

      <Show when={detail() === 'orbits'}>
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
            <input type="checkbox" checked={orbits()} onChange={(e) => setOrbits(e.currentTarget.checked)} />
            Show orbital paths
          </label>
        </section>
      </Show>
      <Show when={detail() === 'assist'}>
        <SlingshotPanel status={props.status} settings={assist()} adjust={adjust} close={closeDetail} />
      </Show>

      <footer class="st-flight">
        <div class="st-readings">
          <strong>{props.phase}</strong>
          <span>
            <small>To go</small>
            {props.range}
          </span>
          <span>
            <small>Relative speed</small>
            {speed().value} {speed().unit}
          </span>
          <span>
            <small>Remaining</small>
            {duration(course().arrival - props.status.state.elapsed)}
          </span>
        </div>
        <div class="st-playback" data-held={!props.preview && props.status.paused && !finished()}>
          <button
            class="st-hold"
            disabled={finished()}
            aria-label={playing() ? 'Pause transit' : progress() >= 1 ? 'Replay transit' : 'Play transit'}
            onClick={() => props.toggle()}
          >
            <Show when={playing()} fallback={progress() >= 1 ? <Glyph name="reset" /> : <PlayIcon />}>
              <PauseIcon />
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
