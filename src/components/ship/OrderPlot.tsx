import { Show, createMemo } from 'solid-js';
import type { Plan } from '~/lib/vessel/orders';
import { fix, lapsOf, legAt, type Transfer } from '~/lib/vessel/track';

// A plan seen from above the pole: the orbit she holds, the half ellipse
// between the two burns and the orbit beyond. A plan along one orbit shows
// the phasing ellipse she laps instead. The first burn sits at three
// o'clock, so the picture holds still while she flies it.
export function OrderPlot(props: {
  plan: Pick<Plan, 'legs' | 'depart' | 'arrive'>;
  now: number;
  // Seconds per turn of the station ring, and the host's radius in ring radii.
  ring: number;
  host: number;
  name: string;
  // Writes an orbit radius the way the column does, as a height in km.
  height: (radius: number) => string;
  // The vessel she is to meet, where it is now.
  target?: { name: string; radius: number; angle: number };
}) {
  const zero = () => fix(props.plan.legs[1], props.plan.depart, props.ring).angle;
  const from = () => fix(props.plan.legs[0], props.plan.depart, props.ring).radius;
  const to = () => fix(props.plan.legs.at(-1)!, props.plan.arrive, props.ring).radius;
  const laps = () => lapsOf(props.plan.legs, props.ring);
  // The far point of a phasing ellipse.
  const far = () => (props.plan.legs[1] as Transfer).r2;
  const reach = () => 1.12 * Math.max(from(), to(), laps() ? far() : 0, props.target?.radius ?? 0);
  const place = (radius: number, angle: number) =>
    [radius * Math.cos(angle - zero()), -radius * Math.sin(angle - zero())] as const;
  const at = (time: number) => {
    const point = fix(legAt(props.plan.legs, time), time, props.ring);
    return place(point.radius, point.angle);
  };
  const arc = createMemo(() => {
    const { depart, arrive } = props.plan;
    // Every lap retraces the first.
    const span = (arrive - depart) / (laps() || 1);
    const steps = laps() ? 72 : 40;
    return Array.from({ length: steps + 1 }, (_, i) =>
      at(depart + (span * i) / steps)
        .map((n) => n.toFixed(4))
        .join(','),
    ).join(' ');
  });
  const dot = () => reach() * 0.04;
  const there = () => props.target && place(props.target.radius, props.target.angle);
  return (
    <figure class="vc-plan">
      <svg
        viewBox={[-reach(), -reach(), 2 * reach(), 2 * reach()].join(' ')}
        role="img"
        aria-label={
          props.name +
          (laps()
            ? ' stays on the orbit at ' +
              props.height(from()) +
              ' and flies ' +
              laps() +
              (laps() === 1 ? ' lap' : ' laps') +
              ' of an ellipse that ' +
              (far() < from() ? 'dips to ' : 'swings out to ') +
              props.height(far())
            : (to() > from() ? ' climbs from ' : ' descends from ') +
              props.height(from()) +
              ' to ' +
              props.height(to()) +
              ' over half a turn') +
          (props.target ? ' to meet ' + props.target.name : '')
        }
      >
        <circle class="vc-plan-host" r={props.host} />
        <circle class="vc-plan-from" r={from()} />
        <circle class="vc-plan-to" r={to()} />
        <polyline class="vc-plan-arc" points={arc()} />
        <circle class="vc-plan-burn" cx={at(props.plan.depart)[0]} cy={at(props.plan.depart)[1]} r={dot() * 0.75} />
        <circle class="vc-plan-burn" cx={at(props.plan.arrive)[0]} cy={at(props.plan.arrive)[1]} r={dot() * 0.75} />
        <Show when={there()}>
          {(point) => <circle class="vc-plan-target" cx={point()[0]} cy={point()[1]} r={dot() * 1.5} />}
        </Show>
        <circle class="vc-plan-ship" cx={at(props.now)[0]} cy={at(props.now)[1]} r={dot() * 1.15} />
      </svg>
      <figcaption>
        <span data-key="ship">{props.name}</span>
        <Show when={props.target}>{(target) => <span data-key="target">{target().name}</span>}</Show>
        <span data-key="from">Now {props.height(from())}</span>
        <span data-key="to">
          {laps() ? (far() < from() ? 'Dips to ' : 'Out to ') + props.height(far()) : 'After ' + props.height(to())}
        </span>
        <span data-key="burn">Burn points</span>
      </figcaption>
    </figure>
  );
}
