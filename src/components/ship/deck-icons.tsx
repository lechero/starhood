import type { JSX } from '@solidjs/web';

// The console's own icons. They share a 24 grid and a 1.7 line with a soft
// fill under it, so a key reads at 18 px and still has some body at 32. The
// shared Glyph set stays a plain line: it is drawn far smaller, inside text.

const soft = { fill: 'currentColor', 'fill-opacity': 0.2, stroke: 'none' } as const;
const solid = { fill: 'currentColor', stroke: 'none' } as const;

const art = {
  /** The flagship as the chart marks her: a dart, with her spine. */
  ship: () => (
    <>
      <path {...soft} d="M12 2.6 20 21l-8-4.3L4 21l8-18.4Z" />
      <path d="M12 2.6 20 21l-8-4.3L4 21l8-18.4Z" />
      <path d="M12 9.4v7.3" />
    </>
  ),
  /** A ship's wheel: eight spokes through the rim. */
  helm: () => (
    <>
      <circle {...soft} cx="12" cy="12" r="6.3" />
      <circle cx="12" cy="12" r="6.3" />
      <circle cx="12" cy="12" r="1.9" />
      <path d="M12 10.1V2m0 20v-8.1M13.9 12H22M2 12h8.1" />
      <path d="m13.35 10.65 5.7-5.7m-8.4 8.4-5.7 5.7m8.4-5.7 5.7 5.7m-8.4-8.4-5.7-5.7" />
    </>
  ),
  /** A gun sight: four arcs, four ticks and the pip. */
  fire: () => (
    <>
      <circle {...soft} cx="12" cy="12" r="7.5" />
      <path d="M13.81 4.72a7.5 7.5 0 0 1 5.47 5.47m0 3.62a7.5 7.5 0 0 1-5.47 5.47m-3.62 0a7.5 7.5 0 0 1-5.47-5.47m0-3.62a7.5 7.5 0 0 1 5.47-5.47" />
      <path d="M12 2v4.6m0 10.8V22M2 12h4.6m10.8 0H22" />
      <circle {...solid} cx="12" cy="12" r="1.7" />
    </>
  ),
  /** A fighter seen from above, nose up. */
  wing: () => (
    <>
      <path {...soft} d="M12 2.5 13.7 9l7.3 6v2l-7-1.4-.4 3.2 2.4 2v1H8v-1l2.4-2-.4-3.2-7 1.4v-2l7.3-6L12 2.5Z" />
      <path d="M12 2.5 13.7 9l7.3 6v2l-7-1.4-.4 3.2 2.4 2v1H8v-1l2.4-2-.4-3.2-7 1.4v-2l7.3-6L12 2.5Z" />
      <path d="M12 7.4v3.4" />
    </>
  ),
  /** A stack of credits and the way they are going. */
  trade: () => (
    <>
      <path {...soft} d="M2.8 7.3a6 2.6 0 0 1 12 0v9.4a6 2.6 0 0 1-12 0Z" />
      <ellipse cx="8.8" cy="7.3" rx="6" ry="2.6" />
      <path d="M2.8 7.3v9.4a6 2.6 0 0 0 12 0V7.3" />
      <path d="M2.8 12a6 2.6 0 0 0 12 0" />
      <path d="M19.4 20.5V9.4m-3 3 3-3 3 3" />
    </>
  ),
  /** The bridge windows over the watch stations. */
  bridge: () => (
    <>
      <path {...soft} d="M3 10.5C7 6.2 17 6.2 21 10.5L19.2 15H4.8Z" />
      <path d="M3 10.5C7 6.2 17 6.2 21 10.5L19.2 15H4.8Z" />
      <path d="M9 7.6 9.6 15M15 7.6 14.4 15" />
      <path d="M4.5 18.4c5 1.4 10 1.4 15 0" />
      <path d="M8 21.3h.01m3.99.4h.01m3.99-.4h.01" stroke-width="2.1" />
    </>
  ),
  /** A plot: two range rings, the sweep and one contact. */
  radar: () => (
    <>
      <path {...soft} fill-opacity=".34" d="M12 12V3a9 9 0 0 1 7.79 4.5Z" />
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" stroke-opacity=".7" />
      <path d="m12 12 7.79-4.5" />
      <circle {...solid} cx="12" cy="12" r="1.2" />
      <circle {...solid} cx="7.3" cy="15.4" r="1.3" />
    </>
  ),
  /** Three ships in a vee. */
  fleet: () => (
    <>
      <path
        {...soft}
        d="m12 2.5 4.4 10-4.4-2.3-4.4 2.3 4.4-10ZM5.2 12.6l3.2 7.4-3.2-1.7L2 20l3.2-7.4Zm13.6 0L22 20l-3.2-1.7-3.2 1.7 3.2-7.4Z"
      />
      <path d="m12 2.5 4.4 10-4.4-2.3-4.4 2.3 4.4-10Z" />
      <path d="M5.2 12.6 8.4 20l-3.2-1.7L2 20l3.2-7.4Zm13.6 0L22 20l-3.2-1.7-3.2 1.7 3.2-7.4Z" />
    </>
  ),
  /** A course: from where she lies, round, to where she is bound. */
  course: () => (
    <>
      <circle cx="5" cy="18.6" r="2.4" />
      <path d="M7.4 18.4c9.6-.2 1.4-12.6 9-13" />
      <circle {...soft} fill-opacity=".3" cx="19" cy="5.4" r="2.6" />
      <circle cx="19" cy="5.4" r="2.6" />
      <circle {...solid} cx="19" cy="5.4" r=".7" />
    </>
  ),
  /** The boards: four of them, one in hand. */
  boards: () => (
    <>
      <rect {...soft} fill-opacity=".34" x="3.2" y="3.2" width="7.4" height="7.4" rx="2" />
      <rect x="3.2" y="3.2" width="7.4" height="7.4" rx="2" />
      <rect x="13.4" y="3.2" width="7.4" height="7.4" rx="2" />
      <rect x="3.2" y="13.4" width="7.4" height="7.4" rx="2" />
      <rect x="13.4" y="13.4" width="7.4" height="7.4" rx="2" />
    </>
  ),
  /** The chart's layers, the top one lit. */
  layers: () => (
    <>
      <path {...soft} fill-opacity=".3" d="m12 2.8 9 4.8-9 4.8-9-4.8 9-4.8Z" />
      <path d="m12 2.8 9 4.8-9 4.8-9-4.8 9-4.8Z" />
      <path d="m3 12 9 4.8 9-4.8M3 16.4l9 4.8 9-4.8" />
    </>
  ),
  /** Her armour: a plate. */
  hull: () => (
    <>
      <path
        {...soft}
        fill-opacity=".3"
        d="M12 2.8 19.5 5.6v5.9c0 4.6-3 8.3-7.5 9.9-4.5-1.6-7.5-5.3-7.5-9.9V5.6L12 2.8Z"
      />
      <path d="M12 2.8 19.5 5.6v5.9c0 4.6-3 8.3-7.5 9.9-4.5-1.6-7.5-5.3-7.5-9.9V5.6L12 2.8Z" />
    </>
  ),
  /** Her tanks: a drop. */
  fuel: () => (
    <>
      <path
        {...soft}
        fill-opacity=".3"
        d="M12 2.8c3.4 4.3 6.2 7.7 6.2 11.3a6.2 6.2 0 0 1-12.4 0c0-3.6 2.8-7 6.2-11.3Z"
      />
      <path d="M12 2.8c3.4 4.3 6.2 7.7 6.2 11.3a6.2 6.2 0 0 1-12.4 0c0-3.6 2.8-7 6.2-11.3Z" />
    </>
  ),
  /** What she is flown at: a mark with its rings. */
  aim: () => (
    <>
      <circle {...soft} cx="12" cy="12" r="8.8" />
      <circle cx="12" cy="12" r="8.8" />
      <circle cx="12" cy="12" r="4.6" stroke-opacity=".7" />
      <circle {...solid} cx="12" cy="12" r="1.5" />
    </>
  ),
  /** An orbit seen from above: the whole ring. */
  above: () => (
    <>
      <circle {...soft} fill-opacity=".14" cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="8.4" />
      <circle {...solid} cx="12" cy="12" r="1.9" />
    </>
  ),
  /** The same orbit from an angle. */
  tilted: () => (
    <>
      <ellipse {...soft} fill-opacity=".14" cx="12" cy="12" rx="9.2" ry="4.9" />
      <ellipse cx="12" cy="12" rx="9.2" ry="4.9" />
      <circle {...solid} cx="12" cy="12" r="1.9" />
    </>
  ),
  /** And along its plane, where it is a line. */
  edge: () => (
    <>
      <path d="M2.8 12h18.4" />
      <circle {...solid} cx="12" cy="12" r="2.4" />
    </>
  ),
  /** A sheet of the chart, squared, with her mark on it. */
  chart: () => (
    <>
      <path {...soft} d="M5 3.4h14A1.6 1.6 0 0 1 20.6 5v14a1.6 1.6 0 0 1-1.6 1.6H5A1.6 1.6 0 0 1 3.4 19V5A1.6 1.6 0 0 1 5 3.4Z" />
      <path d="M5 3.4h14A1.6 1.6 0 0 1 20.6 5v14a1.6 1.6 0 0 1-1.6 1.6H5A1.6 1.6 0 0 1 3.4 19V5A1.6 1.6 0 0 1 5 3.4Z" />
      <path d="M12 3.4v4.8m0 7.6v4.8M3.4 12h4.8m7.6 0h4.8" />
      <circle {...solid} cx="12" cy="12" r="2.1" />
    </>
  ),
  /** A rule with its marks: what distances are told in. */
  ruler: () => (
    <>
      <path {...soft} d="m15.6 2.9 5.5 5.5L8.4 21.1l-5.5-5.5L15.6 2.9Z" />
      <path d="m15.6 2.9 5.5 5.5L8.4 21.1l-5.5-5.5L15.6 2.9Z" />
      <path d="m12.4 6.1 2.3 2.3M9.2 9.3l3.2 3.2M6 12.5l2.3 2.3" />
    </>
  ),
  /** An eye on something: a look from one place towards another. */
  look: () => (
    <>
      <path {...soft} fill-opacity=".14" d="M2.6 12C5 7.9 8.2 5.8 12 5.8s7 2.1 9.4 6.2c-2.4 4.1-5.6 6.2-9.4 6.2S5 16.1 2.6 12Z" />
      <path d="M2.6 12C5 7.9 8.2 5.8 12 5.8s7 2.1 9.4 6.2c-2.4 4.1-5.6 6.2-9.4 6.2S5 16.1 2.6 12Z" />
      <circle {...solid} cx="12" cy="12" r="2.7" />
    </>
  ),
  /** An eye that turns any way: up, down and to both sides. */
  gaze: () => (
    <>
      <path {...soft} fill-opacity=".16" d="M5.4 12c1.8-2.8 4-4.2 6.6-4.2s4.8 1.4 6.6 4.2c-1.8 2.8-4 4.2-6.6 4.2S7.2 14.8 5.4 12Z" />
      <path d="M5.4 12c1.8-2.8 4-4.2 6.6-4.2s4.8 1.4 6.6 4.2c-1.8 2.8-4 4.2-6.6 4.2S7.2 14.8 5.4 12Z" />
      <circle {...solid} cx="12" cy="12" r="1.9" />
      <path d="M9.7 4.2 12 2l2.3 2.2M9.7 19.8 12 22l2.3-2.2M3.4 9.7 1.4 12l2 2.3M20.6 9.7l2 2.3-2 2.3" />
    </>
  ),
  /** A slingshot: in past a world and out again. */
  swing: () => (
    <>
      <circle {...soft} cx="13" cy="12" r="3.4" />
      <circle cx="13" cy="12" r="3.4" />
      <path d="M3 19.5c9 1 16.5-2.5 16.5-7.5S14 4.5 8.5 5.5" />
      <path d="M10.9 3.1 8.5 5.5l3.1 1.4" />
    </>
  ),
  /** Orders taken in hand: the flag at the staff. */
  command: () => (
    <>
      <path {...soft} fill-opacity=".3" d="M6 4.4c4.2-1.9 6.6 1.9 12 0v8.4c-5.4 1.9-7.8-1.9-12 0Z" />
      <path d="M6 21V4.4c4.2-1.9 6.6 1.9 12 0v8.4c-5.4 1.9-7.8-1.9-12 0" />
    </>
  ),
  close: () => <path d="M6.5 6.5 17.5 17.5m0-11-11 11" stroke-width="2" />,
} satisfies Record<string, () => JSX.Element>;

export type DeckIconName = keyof typeof art;

/** The mark at the head of a panel: the icon of the key that opened it, in that key's ink. */
export function PanelMark(props: { ink?: string; label?: string; children: JSX.Element }) {
  return (
    <i
      class="am-mark"
      style={{ '--ink': props.ink }}
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      title={props.label}
      aria-hidden={props.label ? undefined : 'true'}
    >
      {props.children}
    </i>
  );
}

/** The chart as it lies now: flat under the eye, or tipped back into the distance. */
export function AngleIcon(props: { above: boolean; size?: number }) {
  return (
    <span class="dk-angle" data-above={props.above}>
      <DeckIcon name="chart" size={props.size} />
    </span>
  );
}

export function DeckIcon(props: { name: DeckIconName; size?: number }) {
  return (
    <svg
      class="dk"
      data-icon={props.name}
      width={props.size ?? 22}
      height={props.size ?? 22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {art[props.name]()}
    </svg>
  );
}
