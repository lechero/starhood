import { For } from 'solid-js';

// The name of the game, in pieces, so that it can put itself together: the
// same artwork as /void-mogul.svg and /void-mogul-type.svg.

const VOID = [
  [0, 'M0 0H18L37 44L56 0H73L40 66H33Z'],
  [80, 'M14 0H54L68 14V50L54 64H14L0 50V14ZM23 11L16 18V46L23 53H45L52 46V18L45 11Z'],
  [155, 'M0 0H16V64H0Z'],
  [178, 'M0 0H45L65 19V45L45 64H0ZM16 11V53H37L49 41V23L37 11Z'],
] as const;
const MOGUL = [
  [0, 'M0 64V0H15L41 40L67 0H82V64H66V25L42 61H40L16 25V64Z'],
  [89, 'M14 0H54L68 14V50L54 64H14L0 50V14ZM23 11L16 18V46L23 53H45L52 46V18L45 11Z'],
  [164, 'M14 0H64L55 11H23L16 18V46L23 53H50V38H33L40 27H66V64H14L0 50V14Z'],
  [237, 'M0 0H16V45L24 53H42L50 45V0H66V50L52 64H14L0 50Z'],
  [310, 'M0 0H16V53H58L50 64H0Z'],
] as const;

function Letters(props: { of: readonly (readonly [number, string])[]; from: number }) {
  return (
    <For each={props.of}>
      {([x, d], i) => (
        <g transform={`translate(${x})`}>
          <path class="vm-letter" style={{ '--n': `${props.from + i()}` }} d={d} />
        </g>
      )}
    </For>
  );
}

/** The star with its two worlds. Each has a twin on top of the star, seen while it passes in front. */
export function Star(props: { id: string }) {
  return (
    <svg class="vm-star" viewBox="-42 -9 244 172" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={props.id}>
          <stop offset="0" stop-color="#FFF6E0" />
          <stop offset=".25" stop-color="#FFBE5C" stop-opacity=".55" />
          <stop offset="1" stop-color="#FFBE5C" stop-opacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(80 77) rotate(-22)">
        <ellipse class="vm-ring" pathLength="1" rx="121" ry="55" stroke="#FFBE5C" stroke-width="1.65" opacity="0.92" />
        <ellipse
          class="vm-ring vm-inner"
          pathLength="1"
          rx="108"
          ry="47"
          stroke="#F5E9CE"
          stroke-width="1"
          opacity="0.6"
        />
        <circle class="vm-world" r="4.7" fill="#FFBE5C" />
        <circle class="vm-world vm-inner" r="3.8" fill="#F5E9CE" />
      </g>
      <circle class="vm-flash" cx="80" cy="77" r="84" fill={`url(#${props.id})`} />
      <path class="vm-shard vm-top" fill="#F5E9CE" d="M80 0 102 63 93 75 80 43 67 75 58 63Z" />
      <path class="vm-shard vm-left" fill="#FFBE5C" d="M4 72 39 61 33 82Z" />
      <path class="vm-shard vm-right" fill="#FFBE5C" d="M156 72 121 61 127 82Z" />
      <path class="vm-shard vm-low" fill="#FFBE5C" d="M50 97 52 92 80 130 108 92 110 97 80 150Z" />
      <path
        class="vm-shard vm-mid"
        fill="#F5E9CE"
        d="M27 124 46 56 80 101 114 56 133 124 119 115 110 82 80 121 50 82 41 115Z"
      />
      <g transform="translate(80 77) rotate(-22)">
        <circle class="vm-world vm-near" r="4.7" fill="#FFBE5C" />
        <circle class="vm-world vm-inner vm-near" r="3.8" fill="#F5E9CE" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <h1>
      <svg viewBox="0 0 534 60" role="img" aria-label="Void Mogul">
        <g fill="#EFF5FC" fill-rule="evenodd" transform="translate(0 1) scale(0.86420 0.875)">
          <Letters of={VOID} from={0} />
        </g>
        <g fill="#8BE4FF" fill-rule="evenodd" transform="translate(229 1) scale(0.82880 0.875)">
          <Letters of={MOGUL} from={4} />
        </g>
      </svg>
      <span class="vm-sheen" aria-hidden="true" />
    </h1>
  );
}
