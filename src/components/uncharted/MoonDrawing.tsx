import { For, Show, createMemo } from 'solid-js';
import { daylight, giantInks, lumpy, moonBall, moonFace, moonInks, skyOver } from '~/lib/uncharted/moon-look';
import type { MoonSite } from '~/lib/uncharted/moon-sites';
import { smooth } from '~/lib/uncharted/rock-look';
import { roll } from '~/lib/uncharted/types';

/** A moon from outside with a claim of ours on it, as large on the page as a rock is. */
export function MoonFace(props: { site: MoonSite; size?: number; pin?: boolean }) {
  const id = () => 'uc-moon-' + props.site.id.replace('/', '-') + '-' + (props.size ?? 48);
  const face = createMemo(() => moonFace(props.site, 32, 32, 27));
  const ink = () => moonInks[props.site.moon];
  return (
    <svg class="uc-rock uc-moon-face" viewBox="0 0 64 64" width={props.size ?? 48} height={props.size ?? 48} aria-hidden="true">
      <defs>
        <clipPath id={id()}><Show when={lumpy(props.site.moon)} fallback={<circle cx="32" cy="32" r="27" />}><path d={smooth(moonBall(props.site.moon, 32, 32, 27))} /></Show></clipPath>
        <radialGradient id={id() + '-lit'} cx="34%" cy="30%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".5" stop-color="#000" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".72" /></radialGradient>
      </defs>
      <g clip-path={`url(#${id()})`}>
        <rect width="64" height="64" fill={ink().rock} />
        <rect width="64" height="64" fill={ink().edge} fill-opacity=".42" />
        <For each={face().marks}>{(m) => <ellipse cx={m.x} cy={m.y} rx={m.r * m.squeeze} ry={m.r} transform={`rotate(${m.tilt} ${m.x} ${m.y})`} fill={m.ink} fill-opacity={m.alpha} />}</For>
        <rect width="64" height="64" fill={`url(#${id()}-lit)`} />
      </g>
      <Show when={props.pin !== false}>
        <circle cx={face().pin.x} cy={face().pin.y} r="5.4" fill="none" stroke="#0b0c0f" stroke-width="3.4" />
        <circle cx={face().pin.x} cy={face().pin.y} r="5.4" fill="none" stroke="#ffd58a" stroke-width="1.7" />
      </Show>
    </svg>
  );
}

/** The sky over a base that is drawn cut open: its planet at the size and the height it has, and the light of the hour. So many pixels to the degree. */
export function MoonSky(props: { site: MoonSite; jd: number; w: number; ground: number; key?: string }) {
  const sky = createMemo(() => skyOver(props.site, props.jd)), light = createMemo(() => daylight(props.site, props.jd));
  const scale = () => props.ground / 62, hazy = () => props.site.moon === 'titan';
  const x = () => props.w * 0.79, r = () => Math.max(1.6, (sky().wide / 2) * scale()), y = () => props.ground - Math.min(56, sky().at.high) * scale();
  const stars = createMemo(() => Array.from({ length: 30 }, (_, i) => ({ x: roll(props.site.id, 'star', i) * props.w, y: roll(props.site.id, 'high', i) * props.ground, r: 0.4 + roll(props.site.id, 'bright', i) * 0.6 })));
  const ink = () => giantInks[sky().planet], clip = () => 'uc-sky-' + props.site.id.replace('/', '-') + (props.key ?? '');
  // The lit part of a face: half a circle, and an arc that goes one way or the other over the middle.
  const phase = () => { const bend = Math.abs(1 - 2 * sky().lit) * r(), full = sky().lit > 0.5, right = sky().side > 0; return `M${x()} ${y() - r()}A${r()} ${r()} 0 0 ${right ? 1 : 0} ${x()} ${y() + r()}A${bend} ${r()} 0 0 ${full === right ? 1 : 0} ${x()} ${y() - r()}Z`; };
  return (
    <g aria-hidden="true">
      <Show when={hazy()} fallback={<g fill="#dfe6f2"><For each={stars()}>{(s) => <circle cx={s.x} cy={s.y} r={s.r} fill-opacity={light() > 0.5 ? 0.25 : 0.8} />}</For></g>}>
        <rect width={props.w} height={props.ground + 20} fill="#b06a22" fill-opacity={0.2 + 0.4 * light()} />
      </Show>
      <Show when={sky().seen}>
        <defs><clipPath id={clip()}><path d={phase()} /></clipPath></defs>
        <Show when={sky().planet === 'saturn'}><path d={`M${x() - r() * 2.2} ${y()}h${r() * 4.4}`} stroke="#d9c79b" stroke-opacity=".7" stroke-width="1.2" /></Show>
        <circle cx={x()} cy={y()} r={r()} fill={ink()[2]} />
        <g clip-path={`url(#${clip()})`}>
          <circle cx={x()} cy={y()} r={r()} fill={ink()[0]} />
          <For each={r() > 5 ? [-0.55, -0.2, 0.18, 0.5] : []}>{(at) => <rect x={x() - r()} y={y() + at * r()} width={2 * r()} height={r() * 0.15} fill={ink()[1]} fill-opacity=".65" />}</For>
        </g>
      </Show>
      <Show when={!hazy() && light() > 0.5}><rect width={props.w} height={props.ground + 20} fill="#fff" fill-opacity=".035" /></Show>
    </g>
  );
}
