import { Repeat, Show, createMemo } from 'solid-js';
import { bearing } from '~/engine/ship-navigation';
import { motionAt, velocityAngles, isPort, thrustCue } from '~/engine/ship-speed';
import type { DeckStatus } from '~/engine/ship-ports';
import { TAU } from '~/lib/astro/constants';

export function VelocityCompass(props: { status: DeckStatus; reference: string }) {
  const s = () => props.status;
  const motion = createMemo(() => motionAt(s(), props.reference));
  const angles = createMemo(() => velocityAngles(motion().velocity));
  const matched = () => isPort(props.reference) && motion().range < 1e-5 && motion().speed < 1e-6 && !!s().orbit;
  const track = () => angles().track;
  const elevation = () => angles().elevation;
  const bow = () => s().heading;
  const thrust = createMemo(() => thrustCue(s()));
  const tip = () => 78 * Math.cos(s().motion.pitch);

  const degrees = (rad: number) => 90 - (rad * 360) / TAU;
  // The stationary frame has no bearing. Show the shared orbit in the
  // host's frame instead. Slot 0 and slot 2 form a circular orbit basis.
  const orbit = () => s().orbit!;
  const local = () => s().local!;
  const slot = (i: number, axis: number) => (orbit().slots[i][axis] * (axis === 0 ? 73 : -73)) / orbit().radius;
  const ring = () =>
    local().port.slot === null ? 'scale(73)' : `matrix(${slot(0, 0)} ${slot(0, 1)} ${slot(2, 0)} ${slot(2, 1)} 0 0)`;
  const berth = (axis: number) => (-local().towardBody[axis] * (axis === 0 ? 73 : -73)) / orbit().radius;
  const tangent = () => motionAt(s(), orbit().host.id).velocity;
  const tangentYaw = () => Math.atan2(tangent()[1], tangent()[0]);
  return (
    <div class="sp-compass" data-matched={matched()}>
      <div class="sp-dial">
        <svg
          viewBox="-121 -121 242 242"
          role="img"
          aria-label={
            matched()
              ? 'Aurora and station moving together around ' + orbit().host.name
              : 'Velocity in cyan, bow in white and thrust in amber, projected onto the ecliptic'
          }
        >
          <circle r="95" fill="#051322" stroke="#203e59" />
          <circle r="73" fill="none" stroke="#1b374f" stroke-dasharray="2 4" />
          <circle r="48" fill="#0b2031" fill-opacity=".52" stroke="#1b374f" />
          <path d="M-94 0H94M0 -94V94" stroke="#28485e" stroke-dasharray="4 4" />
          <Repeat count={72}>
            {(i) => (
              <path
                d={i % 9 === 0 ? 'M0 -84V-99' : 'M0 -92V-96'}
                transform={`rotate(${i * 5})`}
                stroke={i % 9 === 0 ? '#99c1d9' : '#386381'}
              />
            )}
          </Repeat>
          <g text-anchor="middle" fill="#96b9d1" font-size="10">
            <text y="-105">000°</text>
            <text x="109" y="4">
              90°
            </text>
            <text y="115">180°</text>
            <text x="-109" y="4">
              270°
            </text>
          </g>
          <Show
            when={matched()}
            fallback={
              <>
                <Show when={tip() > 4}>
                  <g transform={`rotate(${degrees(bow())})`}>
                    <path d={'M0 0V' + -tip()} stroke="#eef8ff" stroke-width="1.5" stroke-dasharray="3 4" />
                    <path d="M-6 0L0 -10 6 0Z" transform={`translate(0 ${-tip()})`} fill="#eef8ff" />
                    <path d="M0 -15L9 10 0 6 -9 10Z" fill="#0d2940" stroke="#eef8ff" stroke-width="1.7" />
                  </g>
                </Show>
                <Show when={thrust().track !== null}>
                  <g
                    transform={`rotate(${degrees(thrust().track!)}) scale(1 ${Math.cos(thrust().elevation!)})`}
                    fill="none"
                    stroke="#ffb25d"
                    stroke-width="3"
                  >
                    <path d="M0 -18V-60" stroke-dasharray={thrust().aim ? '4 4' : 'none'} />
                    <path d="M-6 -54L0 -62 6 -54" />
                  </g>
                </Show>
                <Show when={track() !== null}>
                  <g transform={`rotate(${degrees(track()!)})`}>
                    <path d={`M0 0V${-80 * Math.cos(elevation()!)}`} stroke="#77ebff" stroke-width="2.6" />
                    <path
                      d="M-6 7L0 -6 6 7 0 4Z"
                      transform={`translate(0 ${-80 * Math.cos(elevation()!)})`}
                      fill="#77ebff"
                    />
                  </g>
                </Show>
                <circle r="3" fill="#e1fbff" />
              </>
            }
          >
            <circle
              r="1"
              transform={ring()}
              stroke="#64eac8"
              stroke-opacity=".75"
              vector-effect="non-scaling-stroke"
              stroke-width="1.4"
              fill="none"
            />
            <line x2={berth(0)} y2={berth(1)} stroke="#7cf4d7" opacity=".8" stroke-dasharray="3 4" />
            <g transform={`translate(${berth(0)} ${berth(1)}) rotate(${degrees(tangentYaw())})`}>
              <path d="M0 -6V-39M-5 -33L0 -40 5 -33" fill="none" stroke="#7cf4d7" stroke-width="2.5" />
              <circle r="11" fill="#67ffce33" />
              <circle r="5" fill="#7cf4d7" stroke="#e1fff6" />
            </g>
          </Show>
        </svg>
        <Show when={matched()}>
          <i class="sd-planet" data-id={orbit().host.id} />
        </Show>
      </div>
      <Show
        when={matched()}
        fallback={
          <div class="sp-angles">
            <span>
              Track <b>{track() === null ? '—' : bearing(track()!)}</b>
            </span>
            <span>
              Elev <b>{elevation() === null ? '—' : Math.round((elevation()! * 360) / TAU) + '°'}</b>
            </span>
            <span>
              Bow <b>{bearing(bow())}</b>
            </span>
          </div>
        }
      >
        <div class="sp-orbit-text">
          <span>Shared orbit · {orbit().host.name}</span>
          <b>{orbit().speed.toFixed(2)} km/s</b>
        </div>
      </Show>
    </div>
  );
}
