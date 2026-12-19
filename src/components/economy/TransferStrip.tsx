import { createMemo } from 'solid-js';
import { orient } from '~/lib/flight/simulation';
import { Attitude } from '~/lib/flight/attitude';
import { subtract } from '~/lib/flight/propagator';
import { type Course } from '~/lib/flight/navigation';
import { ports, type Port } from '~/lib/economy/delivery';
import { hullSprite } from '~/engine/hull-view';
import { registry, type Merchant } from '~/lib/flight/registry';

type XY = [number, number];
// Rotate the Earth-relative trajectory to put departure on the left. Keep
// its real aspect ratio and use symbols for the two moving berths.
export function TransferStrip(props: { course: Course; time: number; hull: Merchant; load: number }) {
  const attitude = new Attitude(0);
  const map = createMemo(() => {
    const c = props.course;
    const samples = c.samples.map((s, i) => subtract(s.position, c.earthPath[i]));
    const a = samples[0],
      b = samples.at(-1)!;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const u = Math.cos(angle),
      v = Math.sin(angle);
    const coords = samples.map(([x, y]): XY => [(x - a[0]) * u + (y - a[1]) * v, (x - a[0]) * v - (y - a[1]) * u]);
    const xs = coords.map((p) => p[0]),
      ys = coords.map((p) => p[1]);
    const x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      width = Math.max(...xs) - x0,
      height = Math.max(...ys) - y0;
    const scale = Math.min(470 / width, 70 / Math.max(1, height));
    const points = coords.map(([x, y]): XY => [260 + (x - x0 - width / 2) * scale, 55 + (y - y0 - height / 2) * scale]);
    return { points, angle, path: points.map((p) => p.join(',')).join(' ') };
  });
  const position = createMemo(() => {
    const c = props.course,
      t = props.time;
    const i = Math.max(
      1,
      c.samples.findIndex((p) => p.elapsed >= t),
    );
    const f = Math.min(
      1,
      Math.max(0, (t - c.samples[i - 1].elapsed) / (c.samples[i].elapsed - c.samples[i - 1].elapsed)),
    );
    const { points, angle } = map();
    const a = points[i - 1],
      b = points[i];
    orient(attitude, c, t);
    return (
      'translate(' +
      (a[0] + (b[0] - a[0]) * f) +
      ' ' +
      (a[1] + (b[1] - a[1]) * f) +
      ') rotate(' +
      ((angle - attitude.heading) * 180) / Math.PI +
      ')'
    );
  });
  const sprite = createMemo(() =>
    hullSprite({ hull: props.hull, load: props.load }, registry[props.hull].paint).toDataURL(),
  );
  return (
    <div class="transfer-strip">
      <div>
        <span>{ports[props.course.origin as Port].name}</span>
        <span>{ports[props.course.target as Port].name}</span>
      </div>
      <svg viewBox="0 0 520 110" role="img" aria-label="Earth-relative delivery path and ship heading">
        <polyline points={map().path} stroke="#71cbe6" stroke-width="2" fill="none" stroke-dasharray="5 6" />
        <circle
          cx={map().points[0][0]}
          cy={map().points[0][1]}
          r="7"
          stroke="#61ddff"
          fill="#204666"
          stroke-width="2"
        />
        <circle
          cx={map().points.at(-1)![0]}
          cy={map().points.at(-1)![1]}
          r="7"
          stroke="#ffce88"
          fill="#814019"
          stroke-width="2"
        />
        <g transform={position()}>
          <image x="-26" y="-13" width="52" height="26" href={sprite()} />
        </g>
      </svg>
    </div>
  );
}
