import { For, Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { ShipStatus } from '~/engine/ship-session';
import { formatDistance } from '~/lib/astro/format';
import { AU_KM } from '~/lib/astro/constants';
import type { Vec3 } from '~/lib/astro/kepler';
import type { Body } from '~/lib/astro/types';
import type { Course } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';

const zero: Vec3 = [0, 0, 0];

// Ecliptic projection. Rotate the departure-to-berth vector toward the right
// and fit all three sampled tracks, keeping the axes at the same scale.
function plot(c: Course) {
  const local = [c.origin, c.target].every((id) => id === 'earth' || id === 'moon');
  const relative = (p: Vec3, i: number) => subtract(p, local ? c.earthPath[i] : zero);
  const route = c.samples.map((p, i) => relative(p.position, i));
  const [dx, dy] = subtract(route.at(-1)!, route[0]);
  const theta = Math.atan2(dy, dx) - 0.24;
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
  const k = Math.min(780 / w, 320 / h);
  const project = (v: Vec3) => {
    const p = rotate(v);
    return { x: 500 + (p.x - x - w / 2) * k, y: 250 + (p.y - y - h / 2) * k };
  };
  const path = (samples: Vec3[]) =>
    samples
      .map((v) => {
        const p = project(v);
        return p.x.toFixed(2) + ',' + p.y.toFixed(2);
      })
      .join(' ');
  return {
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

export function CoursePlot(props: { status: ShipStatus; course: Course; select: (id: string) => void }) {
  const chart = createMemo(() => plot(props.course));
  const base = createMemo(() =>
    chart().local ? props.status.bodies.find((b) => b.body.id === 'earth')!.position : zero,
  );
  const point = (location: Vec3) => chart().project(subtract(location, base()));
  const ship = () => point(props.status.state.position);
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
        if (x < 55 || x > 945 || y < 62 || y > 439) continue;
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
    <div class="sd-plot">
      <svg viewBox="0 0 1000 500" role="img" aria-label="Plotted course and moving orbital rendezvous">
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
              At arrival
            </text>
          </Show>
        </g>
        <circle cx={chart().berth.x} cy={chart().berth.y} r="5" fill="#ffc588" />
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
          <circle r="20" fill="#0b2338" stroke="#78e6ff" stroke-width="2" />
          <path d="M-10 -10L13 0 -10 10 -6 0Z" fill="#8feaff" transform="rotate(-14)" />
        </g>
        <path d="M50 458v8h100v-8" fill="none" stroke="white" />
        <text x="50" y="448" fill="#afc7dc">
          {chart().scale}
        </text>
      </svg>
      <Show when={props.status.planning && !props.status.preview}>
        <For each={markers()} keyed={(m) => m.body.id}>
          {(m) => (
            <Show when={!m().primary}>
              <button
                class="sd-map-hit"
                aria-label={'Select ' + m().body.name}
                style={{ left: m().x / 10 + '%', top: m().y / 5 + '%' }}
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
