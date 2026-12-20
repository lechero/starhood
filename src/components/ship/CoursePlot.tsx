import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { orbitalPort } from '~/engine/ship-ports';
import type { DeckStatus } from '~/engine/ship-ports';
import { thrustCue, motionAt, velocityAngles } from '~/engine/ship-speed';
import { formatDistance } from '~/lib/astro/format';
import { AU_KM } from '~/lib/astro/constants';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Body } from '~/lib/astro/types';
import { earthFrame, type Course } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';

const zero: Vec3 = [0, 0, 0];

// Fit all three tracks at one scale. Turn the flight toward the long axis
// of the chart while keeping labels upright and readable on small screens.
function plot(c: Course, viewport: { width: number; height: number }) {
  const unit = Math.max(0.58, Math.min(1.05, Math.min(viewport.width, viewport.height) / 510));
  const width = viewport.width / unit,
    height = viewport.height / unit;
  const usableX = Math.max(1, width - 190),
    usableY = Math.max(1, height - 190);
  const angle = Math.atan2(usableY, usableX);
  const local = earthFrame(c);
  const relative = (p: Vec3, i: number) => subtract(p, local ? c.earthPath[i] : zero);
  const route = c.samples.map((p, i) => relative(p.position, i));
  const [dx, dy] = subtract(route.at(-1)!, route[0]);
  const theta = Math.atan2(dy, dx) - angle;
  const cos = Math.cos(theta),
    sin = Math.sin(theta);
  const rotate = ([x, y]: Vec3) => ({ x: x * cos + y * sin, y: x * sin - y * cos });
  const a = c.originPath.map(relative);
  const b = c.targetPath.map(relative);
  const points = [...route, ...a, ...b].map(rotate);
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  const w = Math.max(...xs) - x,
    h = Math.max(...ys) - y;
  const k = Math.min(usableX / w, usableY / h);
  const project = (v: Vec3) => {
    const p = rotate(v);
    return { x: width / 2 + (p.x - x - w / 2) * k, y: height / 2 + (p.y - y - h / 2) * k };
  };
  const path = (samples: Vec3[]) =>
    samples
      .map((v) => {
        const p = project(v);
        return p.x.toFixed(2) + ',' + p.y.toFixed(2);
      })
      .join(' ');
  return {
    width,
    height,
    // The chart rotates the flight then inverts Y for SVG coordinates.
    heading: (yaw: number) => ((theta - yaw) * 180) / Math.PI,
    local,
    project,
    route: path(route),
    origin: path(a),
    target: path(b),
    berth: project(route.at(-1)!),
    future: project(b.at(-1)!),
    scale: formatDistance(100 / k / AU_KM),
  };
}

export function CoursePlot(props: { status: DeckStatus; course: Course; select: (id: string) => void }) {
  let plotEl!: HTMLDivElement;
  const [viewport, setViewport] = createSignal({ width: 1000, height: 500 });
  onSettled(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setViewport({ width, height });
    });
    observer.observe(plotEl);
    return () => observer.disconnect();
  });
  const chart = createMemo(() => plot(props.course, viewport()));
  const base = createMemo(() =>
    chart().local ? props.status.bodies.find((b) => b.body.id === 'earth')!.position : zero,
  );
  const point = (location: Vec3) => chart().project(subtract(location, base()));
  const ship = () => point(props.status.state.position);
  const velocity = createMemo(() => velocityAngles(motionAt(props.status, chart().local ? 'earth' : 'sun').velocity));
  const thrust = createMemo(() => thrustCue(props.status));
  const target = () => props.status.bodies.find(({ body }) => body.id === props.course.target)!.body;
  const atTarget = () => {
    const p = point(props.status.bodies.find((item) => item.body.id === props.course.target)!.position);
    const end = chart().future;
    return Math.abs(p.x - end.x) < 120 && Math.abs(p.y - end.y) < 64;
  };
  const markers = createMemo(() => {
    const result: { body: Body; x: number; y: number; primary: boolean }[] = [];
    // Earth and the Moon can be less than a pixel apart on an interplanetary
    // trip. The endpoint labels take priority over other selectable bodies.
    for (const primary of [true, false]) {
      for (const { body, position } of props.status.bodies) {
        if (primary !== (body.id === props.course.origin || body.id === props.course.target)) continue;
        const { x, y } = point(position);
        if (x < 55 || x > chart().width - 55 || y < 62 || y > chart().height - 62) continue;
        if (!primary) {
          const option = props.status.options[body.id];
          if (!option || !('course' in option) || props.status.preview) continue;
          if ([...result, chart().future].some((p) => Math.abs(x - p.x) < 150 && Math.abs(y - p.y) < 90)) continue;
        }
        result.push({ body, x, y, primary });
      }
    }
    return result;
  });

  return (
    <div class="sd-plot" ref={(el) => (plotEl = el)}>
      <svg
        viewBox={`0 0 ${chart().width} ${chart().height}`}
        role="img"
        aria-label="Plotted course and moving orbital rendezvous"
      >
        <defs>
          <radialGradient id="sd-light" cx="30%" cy="24%" r="80%">
            <stop stop-color="white" stop-opacity=".55" />
            <stop offset=".45" stop-color="#122137" stop-opacity="0" />
            <stop offset="1" stop-color="#050913" stop-opacity=".85" />
          </radialGradient>
          <filter id="sd-halo" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <g fill="none" stroke-width="2" stroke-linecap="round">
          <g stroke-dasharray="4 7">
            <polyline points={chart().origin} stroke="#98acc9" />
            <polyline points={chart().target} stroke="#ffc588" />
          </g>
          <polyline points={chart().route} stroke="#47bfff" stroke-width="9" opacity=".55" filter="url(#sd-halo)" />
          <polyline points={chart().route} stroke="#84eaff" stroke-width="3" />
        </g>
        <g transform={`translate(${chart().future.x} ${chart().future.y})`}>
          <circle r="22" fill={target().color} fill-opacity=".26" stroke="#ffd19e" stroke-dasharray="4 5" />
          <Show when={!atTarget()}>
            <text y="-39" text-anchor="middle" fill="#ffd19e">
              {orbitalPort(props.course.target, props.course.slot).name}
            </text>
          </Show>
        </g>
        <g transform={`translate(${chart().berth.x} ${chart().berth.y})`}>
          <path d="M-12 -4h5v8h-5z M7 -4h5v8H7z M-7 0H7" fill="#ffc588" stroke="#ffc588" />
          <circle r="5" stroke="#ffcf96" stroke-width="2" fill="#0b2338" />
        </g>
        <For each={markers()} keyed={(m) => m.body.id}>
          {(m) => (
            <g transform={`translate(${m().x} ${m().y})`}>
              <circle r={m().primary ? 19 : 9} fill={m().body.color} />
              <circle r={m().primary ? 19 : 9} fill="url(#sd-light)" />
              <text y="-38" text-anchor="middle" fill="white">
                {m().body.name}
              </text>
            </g>
          )}
        </For>
        <g transform={`translate(${ship().x} ${ship().y})`}>
          <Show when={velocity().track !== null}>
            <g transform={`rotate(${chart().heading(velocity().track!)}) scale(${Math.cos(velocity().elevation!)} 1)`}>
              <path d="M0 0H82M73 -6L82 0 73 6" fill="none" stroke="#76edff" stroke-width="3" />
            </g>
          </Show>
          <Show when={thrust().track !== null}>
            <g
              transform={`rotate(${chart().heading(thrust().track!)}) scale(${Math.cos(thrust().elevation!)} 1)`}
              fill="none"
              stroke="#ffb25d"
              stroke-width="3"
            >
              <path d="M0 0H57" stroke-dasharray={thrust().aim ? '5 5' : 'none'} />
              <path d="M49 -6L57 0 49 6" />
            </g>
          </Show>
          <circle r="20" fill="#0b2338" stroke="#78e6ff" stroke-width="2" />
          <path
            d="M-10 -10L13 0 -10 10 -6 0Z"
            fill="#eef8ff"
            transform={`rotate(${chart().heading(props.status.heading)}) scale(${Math.cos(props.status.motion.pitch)} 1)`}
          />
        </g>
        <g transform={`translate(36 ${chart().height - 35})`}>
          <path d="M0 0v8h100v-8" fill="none" stroke="white" />
          <text y="-10" fill="#afc7dc">
            {chart().scale}
          </text>
        </g>
      </svg>
      <Show when={props.status.planning && !props.status.preview}>
        <For each={markers()} keyed={(m) => m.body.id}>
          {(m) => (
            <Show when={!m().primary}>
              <button
                class="sd-map-hit"
                aria-label={'Select ' + m().body.name}
                style={{ left: (100 * m().x) / chart().width + '%', top: (100 * m().y) / chart().height + '%' }}
                onClick={() => props.select(m().body.id)}
              />
            </Show>
          )}
        </For>
      </Show>
      <span class="sd-frame-key">
        <Glyph name="orbit" /> {chart().local ? 'Earth' : 'Sun'} frame
      </span>
    </div>
  );
}
