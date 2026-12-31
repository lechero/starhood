import type { OrbitTrack } from '~/engine/orbit-track';
const km = (n: number) => Math.round(n).toLocaleString('en-US') + ' km';
const period = (s: number) =>
  s >= 86400 ? (s / 86400).toFixed(2) + ' d' : s >= 3600 ? (s / 3600).toFixed(2) + ' h' : Math.round(s / 60) + ' min';
export function OrbitPlot(props: { track: OrbitTrack }) {
  const orbit = () => props.track;
  return (
    <div
      class="orbit-plot"
      role="img"
      aria-label={orbit().name + ' orbit · ' + period(orbit().period)}
      title={
        'Coasting orbit · Periapsis ' +
        km(orbit().peri) +
        ' · Apoapsis ' +
        km(orbit().apo) +
        ' · ' +
        orbit().speed.toFixed(2) +
        ' km/s'
      }
    >
      <OrbitDiagram track={orbit()} />
      <div>
        <b>{orbit().name} orbit</b>
        <span>
          {km(orbit().altitude)} · {period(orbit().period)}
        </span>
      </div>
    </div>
  );
}

export function OrbitDiagram(props: { track: OrbitTrack }) {
  const orbit = () => props.track;
  return (
    <svg viewBox="-32 -32 64 64" aria-hidden="true">
      <circle r={orbit().radius.toFixed(1)} fill="#214565" stroke="#688daa" />
      <polyline fill="none" stroke="#bfa3ff" stroke-width="1.7" points={orbit().trace} />
      <polyline fill="none" stroke="#fff" stroke-width="2.6" points={orbit().ahead} />
      <circle cx={orbit().x.toFixed(1)} cy={orbit().y.toFixed(1)} r="4" fill="#ecddff" stroke="#5d3d9b" />
    </svg>
  );
}
