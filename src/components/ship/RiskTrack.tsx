import { Show, createMemo } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { legWatch, musterLine } from '~/engine/admiral-operations';
import { harbour } from '~/engine/harbour';
import type { ShipSession } from '~/engine/ship-session';
import { AU_KM } from '~/lib/astro/constants';
import { duration } from '~/lib/astro/format';
import { standings, zones, type Watch } from '~/lib/vessel/security';

const color = [zones.core.ink, zones.frontier.ink, zones.reaches.ink, zones.deep.ink];
const local = (watch: Watch) => (watch.standing ? standings[watch.standing].name : zones[watch.zone].watch);

/** The risk where she is, the worst of it on her course, and what waits for
 * her at the end. */
export function RiskTrack(props: {
  status: ReturnType<ShipSession['snapshot']>;
  watch: Watch;
  // Draws the course on the chart.
  route?: () => void;
}) {
  const ahead = createMemo(() => {
    const s = props.status;
    const course = s.course && s.course.arrival > s.state.elapsed ? s.course : undefined;
    if (!course || course.passage) return;
    const name = s.bodies.find((b) => b.body.id === course.target)?.body.name ?? course.target;
    const muster = harbour(s).muster(course.target);
    const flight = legWatch(course, s.state.elapsed, Math.hypot(...s.state.position) / AU_KM, { name, muster });
    return (
      flight && {
        ...flight,
        name,
        muster,
        time: duration(course.arrival - Math.max(course.departure, s.state.elapsed)),
      }
    );
  });
  const host = () => props.status.orbit?.host;
  return (
    <section class="tb-track" aria-label="Risk on her course">
      <ol>
        <li style={{ '--risk': color[props.watch.threat] }}>
          <b>
            {props.status.preview ? 'Preview' : 'Here'} · {host()?.name ?? props.watch.title}
          </b>
          <span>{local(props.watch)}</span>
          <small>{host() ? musterLine(harbour(props.status).muster(host()!.id)) : zones[props.watch.zone].note}</small>
        </li>
        <Show when={ahead()}>
          {(route) => (
            <>
              <li style={{ '--risk': zones[route().peak].ink }}>
                <b>Peak risk en route</b>
                <span>{zones[route().peak].watch}</span>
                <small>
                  {zones[route().peak].name} · {route().time}{' '}
                  {props.status.planning && !props.status.preview ? 'flight' : 'left'}
                </small>
              </li>
              <li style={{ '--risk': color[route().arrival.threat] }}>
                <b>Arrival · {route().name}</b>
                <span>{local(route().arrival)}</span>
                <small>{musterLine(route().muster)}</small>
              </li>
            </>
          )}
        </Show>
      </ol>
      <Show when={ahead() && props.route}>
        <button onClick={() => props.route?.()}>
          <Glyph name="route" size={14} /> View route
        </button>
      </Show>
    </section>
  );
}
